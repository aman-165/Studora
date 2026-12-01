import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'AI_PROVIDER_NOT_CONFIGURED', context: { status: 501 } },
      }),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        not: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
    })),
  },
}));

import { analyzeSyllabusContent } from '@/services/ai/syllabusAnalysisService';

describe('syllabusAnalysisService', () => {
  it('falls back cleanly to local deterministic parser when Edge AI is unconfigured', async () => {
    const result = await analyzeSyllabusContent({
      userId: 'u1',
      text: `Subject: Computer Networks\nUnit 1: Physical Layer\n- OSI Reference Model | Theory | Medium | 35`,
      useCache: false,
    });

    expect(result.analysisMode).toBe('local_fallback');
    expect(result.subject.name).toBe('Computer Networks');
    expect(result.units).toHaveLength(1);
    expect(result.units[0].topics[0].title).toBe('OSI Reference Model');
  });

  it('throws clear error when scanned image needs OCR but Edge AI is unconfigured', async () => {
    await expect(
      analyzeSyllabusContent({
        userId: 'u1',
        text: '',
        ocrImageBase64: 'ZmFrZQ==',
        ocrMimeType: 'image/png',
        useCache: false,
      })
    ).rejects.toThrow(/requires OCR/i);
  });
});
