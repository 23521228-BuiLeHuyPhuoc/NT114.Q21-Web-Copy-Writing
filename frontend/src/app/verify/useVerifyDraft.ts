import { useEffect, useState } from 'react';

export interface VerifyDraft {
  /** Quảng cáo tự nhập. */
  text: string;
  /** Sản phẩm người dùng tự chọn cho quảng cáo tự nhập; rỗng thì theo tên nhắc trong bài. */
  productId: string;
  /** Bài đã tạo đang mở khi người dùng sang trang thêm sản phẩm, để quay lại đúng bài đó. */
  returnContentId: string;
}

const EMPTY_DRAFT: VerifyDraft = { text: '', productId: '', returnContentId: '' };

function readDraft(key: string): VerifyDraft {
  try {
    return { ...EMPTY_DRAFT, ...JSON.parse(window.sessionStorage.getItem(key) || '{}') };
  } catch {
    return EMPTY_DRAFT;
  }
}

/** Giữ quảng cáo đang nhập khi người dùng rời trang, ví dụ sang trang thêm sản phẩm rồi quay lại. */
export function useVerifyDraft(ownerId: string) {
  const key = `copypro.verify.draft.${ownerId}`;
  const [draft, setDraft] = useState(() => readDraft(key));

  useEffect(() => {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Bộ nhớ trình duyệt bị chặn hoặc đầy: vẫn dùng được trang, chỉ không giữ bản nháp.
    }
  }, [key, draft]);

  const updateDraft = (changes: Partial<VerifyDraft>) => setDraft(current => ({ ...current, ...changes }));

  return [draft, updateDraft] as const;
}
