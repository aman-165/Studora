export const MAX_DOCUMENT_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export const SUPPORTED_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.doc',
  '.pptx',
  '.ppt',
  '.txt',
  '.md',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
];

function getExtension(fileName = '') {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
}

export function validateAcademicFile(file) {
  if (!file) {
    throw new Error('Please choose a document or paste syllabus text.');
  }

  const ext = getExtension(file.name || '');
  const isImage = Boolean(file.type?.startsWith('image/'));
  const allowedByExt = SUPPORTED_EXTENSIONS.includes(ext);

  if (!allowedByExt && !isImage) {
    throw new Error(
      `Unsupported file format (${ext || file.type || 'unknown'}). Upload PDF, DOCX, PPT/PPTX, TXT, CSV, or an image.`
    );
  }

  if (Number(file.size || 0) <= 0) {
    throw new Error('The selected file appears to be empty.');
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    throw new Error('File exceeds the 15 MB safety limit.');
  }

  return { ext, isImage };
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function extractTextFromPdf(arrayBuffer) {
  const pdfjs = await import('pdfjs-dist');
  if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
    try {
      const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
    } catch {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).href;
    }
  }

  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages || 0;
  const maxPagesToRead = Math.min(pageCount, 40);
  const pageTexts = [];

  for (let pageNum = 1; pageNum <= maxPagesToRead; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageLines = [];
    let currentLine = '';
    let lastY = null;

    for (const item of content.items || []) {
      const str = item.str || '';
      const y = Array.isArray(item.transform) ? item.transform[5] : null;

      if (
        lastY !== null &&
        y !== null &&
        Math.abs(y - lastY) > 3 &&
        currentLine.trim()
      ) {
        pageLines.push(currentLine.trim());
        currentLine = '';
      }

      if (str) {
        const needsSpace =
          currentLine &&
          !currentLine.endsWith(' ') &&
          !str.startsWith(' ');
        currentLine += (needsSpace ? ' ' : '') + str;
      }

      if (y !== null) lastY = y;

      if (item.hasEOL && currentLine.trim()) {
        pageLines.push(currentLine.trim());
        currentLine = '';
      }
    }

    if (currentLine.trim()) {
      pageLines.push(currentLine.trim());
    }

    pageTexts.push(pageLines.join('\n'));
  }

  const combinedText = pageTexts.join('\n').trim();
  const avgCharsPerPage = maxPagesToRead > 0 ? combinedText.length / maxPagesToRead : 0;

  // Detect scanned / image-based PDF and capture first page snapshot for multimodal OCR
  let ocrImageBase64 = '';
  let ocrMimeType = '';
  const needsOcr = avgCharsPerPage < 45 && typeof document !== 'undefined';

  if (needsOcr && pageCount >= 1) {
    try {
      const firstPage = await pdf.getPage(1);
      const viewport = firstPage.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(1400, Math.round(viewport.width));
      canvas.height = Math.round(viewport.height * (canvas.width / viewport.width));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const scaledViewport = firstPage.getViewport({
          scale: (1.5 * canvas.width) / viewport.width,
        });
        await firstPage.render({ canvasContext: ctx, viewport: scaledViewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        ocrImageBase64 = dataUrl.split(',')[1] || '';
        ocrMimeType = 'image/jpeg';
      }
    } catch {
      // OCR rasterization failed; return whatever text was recovered.
    }
  }

  return {
    text: combinedText,
    pageCount,
    extractionMethod: needsOcr ? 'pdf_ocr_required' : 'pdf_text',
    needsOcr,
    ocrImageBase64,
    ocrMimeType,
  };
}

async function extractTextFromDocx(arrayBuffer) {
  const mammothModule = await import('mammoth');
  const mammoth = mammothModule.default || mammothModule;
  const result = await mammoth.extractRawText({ arrayBuffer });
  return {
    text: String(result?.value || '').trim(),
    extractionMethod: 'docx_text',
    needsOcr: false,
    ocrImageBase64: '',
    ocrMimeType: '',
  };
}

async function extractTextFromPptx(arrayBuffer) {
  const JSZipModule = await import('jszip');
  const JSZip = JSZipModule.default || JSZipModule;
  const zip = await JSZip.loadAsync(arrayBuffer);

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  const slideTexts = [];
  for (const path of slideFiles) {
    const xml = await zip.files[path].async('string');
    const runs = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g))
      .map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
      .map((s) => s.trim())
      .filter(Boolean);
    if (runs.length > 0) {
      slideTexts.push(runs.join('\n'));
    }
  }

  return {
    text: slideTexts.join('\n\n').trim(),
    extractionMethod: 'pptx_xml',
    needsOcr: false,
    ocrImageBase64: '',
    ocrMimeType: '',
  };
}

function extractReadableStringsFromLegacyBinary(arrayBuffer) {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const raw = decoder.decode(arrayBuffer);
  const matches = raw.match(/[A-Za-z0-9][A-Za-z0-9 ,.;:()\-_/]{6,}/g) || [];
  return matches.join('\n').trim();
}

/**
 * Extracts text or OCR-ready image payloads locally from academic files.
 */
export async function extractAcademicDocument(file, { signal } = {}) {
  const { ext, isImage } = validateAcademicFile(file);
  if (signal?.aborted) throw new Error('Document extraction was cancelled.');

  if (isImage || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    const buffer = await file.arrayBuffer();
    const mimeType = file.type || `image/${ext.replace('.', '') || 'png'}`;
    return {
      text: '',
      extractionMethod: 'image_ocr',
      needsOcr: true,
      ocrImageBase64: arrayBufferToBase64(buffer),
      ocrMimeType: mimeType,
      warnings: ['Image detected; OCR requires the academic-ai Edge Function provider.'],
    };
  }

  if (['.txt', '.md', '.csv'].includes(ext) || file.type?.startsWith('text/')) {
    const text = (await file.text()).trim();
    return {
      text,
      extractionMethod: 'plain_text',
      needsOcr: false,
      ocrImageBase64: '',
      ocrMimeType: '',
      warnings: [],
    };
  }

  const buffer = await file.arrayBuffer();
  if (signal?.aborted) throw new Error('Document extraction was cancelled.');

  if (ext === '.pdf' || file.type === 'application/pdf') {
    const pdfResult = await extractTextFromPdf(buffer);
    return {
      ...pdfResult,
      warnings: pdfResult.needsOcr
        ? ['Scanned or low-text PDF detected; image snapshot prepared for OCR.']
        : [],
    };
  }

  if (
    ext === '.docx' ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const docxResult = await extractTextFromDocx(buffer);
    return { ...docxResult, warnings: [] };
  }

  if (
    ext === '.pptx' ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    const pptxResult = await extractTextFromPptx(buffer);
    return { ...pptxResult, warnings: [] };
  }

  // Legacy .doc / .ppt fallback
  const recovered = extractReadableStringsFromLegacyBinary(buffer);
  return {
    text: recovered,
    extractionMethod: 'legacy_binary_strings',
    needsOcr: recovered.length < 60,
    ocrImageBase64: '',
    ocrMimeType: '',
    warnings: [
      `Legacy ${ext.toUpperCase()} binary format has limited offline text fidelity. Re-saving as PDF or .docx/.pptx gives best accuracy.`,
    ],
  };
}
