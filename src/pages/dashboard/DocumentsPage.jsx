import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Copy,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import allInOneSetupSql from '../../../supabase/migrations/ALL_IN_ONE_SETUP.sql?raw';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  SkeletonList,
} from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { SUPPORTED_EXTENSIONS } from '@/services/ai/documentExtractionService';
import {
  DOCUMENT_KIND_OPTIONS,
  deleteAcademicDocument,
  fetchDocumentLibrary,
  getDocumentDownloadUrl,
  updateDocumentLibraryMetadata,
  uploadDocumentToLibrary,
} from '@/services/ai/documentLibraryService';
import { downloadTextFile } from '@/utils/exportUtils';

const SUPPORTED_ACADEMIC_ACCEPT = SUPPORTED_EXTENSIONS.join(',');

const KIND_BADGE_MAP = {
  syllabus: 'accent',
  semester_syllabus: 'accent',
  unit_syllabus: 'info',
  exam_paper: 'warning',
  assignment: 'danger',
  notes: 'success',
};

const STATUS_BADGE_MAP = {
  applied: 'success',
  ready: 'accent',
  analyzing: 'warning',
  extracting: 'warning',
  failed: 'danger',
  uploaded: 'default',
};

function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [documents, setDocuments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [schemaReady, setSchemaReady] = useState(true);
  const [schemaDiagnostic, setSchemaDiagnostic] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadPastedText, setUploadPastedText] = useState('');
  const [uploadKind, setUploadKind] = useState('notes');
  const [uploadSubjectId, setUploadSubjectId] = useState('');
  const [uploading, setUploading] = useState(false);

  const [previewDoc, setPreviewDoc] = useState(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadLibrary = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchDocumentLibrary(user.id);
      setSchemaReady(res.schemaReady);
      setSchemaDiagnostic(res.schemaDiagnostic || '');
      setDocuments(res.documents);
      setSubjects(res.subjects);
    } catch (err) {
      setError(err?.message || 'Could not load document library.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (kindFilter !== 'all' && doc.document_kind !== kindFilter) return false;
      if (subjectFilter !== 'all') {
        if (subjectFilter === 'unassigned' && doc.subject_id) return false;
        if (subjectFilter !== 'unassigned' && doc.subject_id !== subjectFilter) return false;
      }
      if (!q) return true;
      return (
        String(doc.file_name || '').toLowerCase().includes(q) ||
        String(doc.extracted_text_preview || '').toLowerCase().includes(q) ||
        String(doc.subject?.name || '').toLowerCase().includes(q) ||
        String(doc.document_kind || '').toLowerCase().includes(q)
      );
    });
  }, [documents, kindFilter, subjectFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      total: documents.length,
      syllabuses: documents.filter((d) =>
        ['syllabus', 'semester_syllabus', 'unit_syllabus'].includes(d.document_kind)
      ).length,
      papers: documents.filter((d) => d.document_kind === 'exam_paper').length,
      notesAndTasks: documents.filter((d) =>
        ['notes', 'assignment'].includes(d.document_kind)
      ).length,
    }),
    [documents]
  );

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFile && !uploadPastedText.trim()) {
      toast.error('Nothing to upload', 'Select a document or paste text first.');
      return;
    }
    setUploading(true);
    try {
      await uploadDocumentToLibrary({
        userId: user.id,
        file: uploadFile,
        pastedText: uploadPastedText,
        title: uploadTitle,
        documentKind: uploadKind,
        subjectId: uploadSubjectId || null,
      });
      toast.success('Document saved', 'Added to your academic document library.');
      setUploadOpen(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadPastedText('');
      loadLibrary();
    } catch (err) {
      toast.error('Upload failed', err?.message || 'Could not process document.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc) => {
    try {
      if (doc.storage_path) {
        const url = await getDocumentDownloadUrl(doc.storage_path);
        if (url) {
          window.open(url, '_blank', 'noopener,noreferrer');
          return;
        }
      }
      const fallbackText =
        doc.extracted_text_preview ||
        (doc.structured_payload ? JSON.stringify(doc.structured_payload, null, 2) : '');
      if (!fallbackText) {
        toast.info('No downloadable file', 'Only metadata was stored for this entry.');
        return;
      }
      downloadTextFile(
        `${String(doc.file_name || 'document').replace(/\s+/g, '_')}.txt`,
        fallbackText,
        'text/plain;charset=utf-8'
      );
      toast.success('Downloaded preview', 'Extracted text downloaded as .txt');
    } catch (err) {
      toast.error('Download failed', err?.message || 'Could not download document.');
    }
  };

  const handleUpdatePreviewMeta = async (field, value) => {
    if (!previewDoc) return;
    setSavingMeta(true);
    try {
      const updated = await updateDocumentLibraryMetadata(previewDoc.id, user.id, {
        [field]: value || null,
      });
      const linkedSubject = updated.subject_id
        ? subjects.find((s) => s.id === updated.subject_id) || null
        : null;
      const merged = { ...previewDoc, ...updated, subject: linkedSubject };
      setPreviewDoc(merged);
      setDocuments((prev) => prev.map((d) => (d.id === merged.id ? merged : d)));
      toast.success('Document updated', 'Subject association and category saved.');
    } catch (err) {
      toast.error('Update failed', err?.message || 'Could not update metadata.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAcademicDocument(deleteTarget, user.id);
      setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      if (previewDoc?.id === deleteTarget.id) setPreviewDoc(null);
      setDeleteTarget(null);
      toast.success('Document removed', 'Deleted from your Document Library.');
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not delete document.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Your study library"
      subtitle="Keep your syllabuses, notes, assignments, and past papers in one easy-to-find place."
      rightActions={
        <Button
          size="sm"
          leftIcon={Plus}
          onClick={() => setUploadOpen(true)}
        >
          Upload Document
        </Button>
      }
    >
      <div className="space-y-5 sm:space-y-6">
        {!schemaReady && (
          <Card className="border-warning/40 bg-warning-soft/30">
            <CardContent className="flex flex-col gap-3 p-4 text-xs text-primary sm:flex-row sm:items-center sm:justify-between sm:text-sm">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <div>
                  <p className="font-semibold">
                    Cloud database migration pending (using local browser storage meanwhile)
                  </p>
                  <p className="mt-0.5 text-text-secondary">
                    Copy the setup SQL, paste it into{' '}
                    <strong>Supabase Dashboard → SQL Editor → Run</strong>, then click{' '}
                    <strong>Recheck Schema</strong> to enable cloud sync &amp; Question Bank saving.
                    {schemaDiagnostic ? (
                      <span className="mt-1 block font-mono text-[11px] text-text-muted">
                        Status: {schemaDiagnostic}
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  leftIcon={Copy}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(allInOneSetupSql);
                      toast.success(
                        'Setup SQL copied',
                        'Paste into Supabase SQL Editor and click Run.'
                      );
                    } catch {
                      toast.error(
                        'Copy failed',
                        'Open supabase/migrations/ALL_IN_ONE_SETUP.sql manually.'
                      );
                    }
                  }}
                >
                  Copy Setup SQL
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  leftIcon={RefreshCw}
                  onClick={loadLibrary}
                >
                  Recheck Schema
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Documents', value: counts.total },
            { label: 'Syllabuses', value: counts.syllabuses },
            { label: 'Past papers', value: counts.papers },
            { label: 'Notes & assignments', value: counts.notesAndTasks },
          ].map((stat) => (
            <Card key={stat.label} className="transition-colors hover:border-border-strong">
              <CardContent className="p-3.5">
                <p className="text-[11px] font-medium text-text-muted">{stat.label}</p>
                <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
                  {stat.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Search & Filter Toolbar */}
        <Card>
          <CardContent className="space-y-3 p-3.5 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1">
                <Input
                  leftIcon={Search}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, subject, or content..."
                />
              </div>

              <div className="sm:w-56">
                <Select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  aria-label="Filter documents by subject"
                  options={[
                    { value: 'all', label: 'Every subject' },
                    { value: 'unassigned', label: 'Not linked to a subject' },
                    ...subjects.map((sub) => ({ value: sub.id, label: sub.name })),
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5" aria-label="Filter by document type">
              <button
                type="button"
                onClick={() => setKindFilter('all')}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  kindFilter === 'all'
                    ? 'bg-accent text-white'
                    : 'bg-bg-subtle text-text-secondary hover:text-primary'
                }`}
              >
                All
              </button>
              {DOCUMENT_KIND_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setKindFilter(opt.value)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    kindFilter === opt.value
                      ? 'bg-accent text-white'
                      : 'bg-bg-subtle text-text-secondary hover:text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-text-secondary">
                Showing <span className="font-semibold text-primary">{filteredDocs.length}</span> of {documents.length} documents
              </p>
              {(searchQuery || kindFilter !== 'all' || subjectFilter !== 'all') && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setSearchQuery('');
                    setKindFilter('all');
                    setSubjectFilter('all');
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Document List */}
        {loading ? (
          <SkeletonList count={4} />
        ) : error ? (
          <ErrorState title="Could not load documents" description={error} onRetry={loadLibrary} />
        ) : filteredDocs.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={documents.length === 0 ? 'Your library is empty' : 'No documents found'}
            description={
              documents.length === 0
                ? 'Add your course materials here so they are easy to find whenever you need to study.'
                : 'Try a different search or clear the filters to see all your documents.'
            }
            action={
              documents.length === 0 ? (
                <Button size="sm" leftIcon={Upload} onClick={() => setUploadOpen(true)}>
                  Add your first document
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {filteredDocs.map((doc) => {
              const kindLabel =
                DOCUMENT_KIND_OPTIONS.find((k) => k.value === doc.document_kind)?.label ||
                doc.document_kind;
              return (
                <Card key={doc.id} className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-sm">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={KIND_BADGE_MAP[doc.document_kind] || 'default'}>
                            {kindLabel}
                          </Badge>
                          <Badge variant={STATUS_BADGE_MAP[doc.status] || 'default'}>
                            {doc.status}
                          </Badge>
                          {doc.extraction_confidence !== null &&
                            doc.extraction_confidence !== undefined && (
                              <Badge variant="default">
                                {Math.round(Number(doc.extraction_confidence) * 100)}% conf
                              </Badge>
                            )}
                        </div>
                        <h3 className="mt-2 truncate text-sm font-semibold text-primary">
                          {doc.file_name}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-text-muted">
                          {doc.subject ? `${doc.subject.name} • ` : 'Unlinked • '}
                          {formatFileSize(doc.file_size_bytes)} •{' '}
                          {new Date(doc.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent"><FileText className="h-5 w-5" /></div>
                    </div>

                    {doc.extracted_text_preview && (
                      <p className="line-clamp-2 rounded-lg border border-border bg-bg px-3 py-2 text-xs text-text-secondary">
                        {doc.extracted_text_preview}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-2.5">
                      <Button
                        size="xs"
                        variant="outline"
                        leftIcon={Eye}
                        onClick={() => setPreviewDoc(doc)}
                      >
                        Inspect
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        leftIcon={Download}
                        onClick={() => handleDownload(doc)}
                      >
                        Download
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        leftIcon={Trash2}
                        aria-label={`Delete ${doc.file_name}`}
                        onClick={() => setDeleteTarget(doc)}
                      >
                        Remove
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      <Modal
        isOpen={uploadOpen}
        onClose={() => !uploading && setUploadOpen(false)}
        title="Add to your library"
        description="Upload a file or paste your notes. Add a subject so you can find it quickly later."
        size="lg"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-primary">
                What kind of document is this?
              </label>
              <select
                value={uploadKind}
                onChange={(e) => setUploadKind(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-primary focus:border-accent focus:outline-none"
              >
                {DOCUMENT_KIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-primary">
                Subject (optional)
              </label>
              <select
                value={uploadSubjectId}
                onChange={(e) => setUploadSubjectId(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-primary focus:border-accent focus:outline-none"
              >
                <option value="">General / No subject</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-dashed border-border-strong bg-bg/60 p-4 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_ACADEMIC_ACCEPT}
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={Upload}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadFile ? `${uploadFile.name} · ${formatFileSize(uploadFile.size)}` : 'Choose a file'}
            </Button>
            <p className="mt-1.5 text-[11px] text-text-muted">
              Supports PDF, DOCX, PPTX, TXT, MD, CSV, and PNG/JPG images.
            </p>
          </div>

          {!uploadFile && (
            <div className="space-y-2.5">
              <Input
                label="Give your pasted notes a title"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g. Week 4 Lecture Notes"
              />
              <div>
                <label className="mb-1 block text-xs font-medium text-primary">
                  Or paste your text
                </label>
                <textarea
                  rows={4}
                  value={uploadPastedText}
                  onChange={(e) => setUploadPastedText(e.target.value)}
                  placeholder="Paste your syllabus, notes, assignment, or other study content here..."
                  className="w-full rounded-lg border border-border bg-surface p-2.5 text-xs text-primary focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setUploadOpen(false)}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm" isLoading={uploading}>
              Add to library
            </Button>
          </div>
        </form>
      </Modal>

      {/* Document Inspector Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.file_name || 'Document Preview'}
        description={`Extracted via ${previewDoc?.extraction_method || 'local_text'} • Uploaded ${
          previewDoc?.created_at ? new Date(previewDoc.created_at).toLocaleString() : ''
        }`}
        size="lg"
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-primary">
                  Linked Subject
                </label>
                <select
                  value={previewDoc.subject_id || ''}
                  disabled={savingMeta}
                  onChange={(e) => handleUpdatePreviewMeta('subject_id', e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-primary focus:border-accent focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-primary">
                  Category
                </label>
                <select
                  value={previewDoc.document_kind || 'notes'}
                  disabled={savingMeta}
                  onChange={(e) => handleUpdatePreviewMeta('document_kind', e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-primary focus:border-accent focus:outline-none"
                >
                  {DOCUMENT_KIND_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-primary">Extracted Text Preview</p>
              <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-bg p-3 text-xs leading-relaxed text-text-secondary">
                {previewDoc.extracted_text_preview || 'No text preview stored for this file.'}
              </pre>
            </div>

            {previewDoc.structured_payload && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  Cached Structured AI Payload
                </p>
                <pre className="max-h-48 overflow-y-auto rounded-xl border border-border bg-bg p-3 font-mono text-[11px] text-text-secondary">
                  {JSON.stringify(previewDoc.structured_payload, null, 2)}
                </pre>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={Download}
                onClick={() => handleDownload(previewDoc)}
              >
                Download
              </Button>
              <Button size="sm" onClick={() => setPreviewDoc(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        isLoading={deleting}
        title="Delete document from library?"
        description={`Removing "${deleteTarget?.file_name}" will delete its stored file and extracted preview. Your subjects and syllabus topics remain intact.`}
        confirmLabel="Delete Document"
      />
    </DashboardLayout>
  );
}
