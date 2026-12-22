import { api } from '@/lib/axios';
import type { SpecVerification } from '@/services/contentService';

export const SPEC_TEXT_MAX_LENGTH = 20000;

export const specVerificationService = {
  /** Kiểm chứng văn bản tự nhập. Kết quả không lưu ở máy chủ. */
  async verifyText(text: string, productId: string) {
    const response = await api.post<{ data?: { specVerification?: SpecVerification } }>(
      '/spec-verifications',
      { text, productId },
      { timeout: 190000 },
    );
    const specVerification = response.data.data?.specVerification;
    if (!specVerification) throw new Error('Invalid spec verification response');
    return specVerification;
  },
};
