import { CircleCheck, CircleHelp, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { SpecLabel, SpecVerificationResult } from '@/services/contentService';

interface LabelMeta {
  text: string;
  /** Nghĩa của nhãn, dùng ở phần giải thích trước khi có kết quả. */
  meaning: string;
  /** Câu thay thế khi bài kiểm từ trước chưa có lý do ngắn. */
  fallbackSummary: string;
  icon: LucideIcon;
  className: string;
  iconClassName: string;
}

// Màu và hình chỉ hỗ trợ; tên nhãn luôn hiển thị bằng chữ.
export const LABEL_META: Record<SpecLabel, LabelMeta> = {
  SAI: {
    text: 'Sai',
    meaning: 'Hãng ghi số khác với quảng cáo.',
    fallbackSummary: 'Hãng ghi số khác với quảng cáo.',
    icon: CircleX,
    className: 'border-destructive/40 bg-destructive/10 text-destructive',
    iconClassName: 'text-destructive',
  },
  LECH: {
    text: 'Lệch điều kiện',
    meaning: 'Số có thật, nhưng chỉ đúng trong điều kiện mà quảng cáo không nói.',
    fallbackSummary: 'Số này chỉ đúng trong điều kiện khác với quảng cáo.',
    icon: TriangleAlert,
    className: 'border-warning/60 bg-warning/20 text-foreground',
    iconClassName: 'text-foreground',
  },
  CHUA_DU: {
    text: 'Chưa đủ thông tin',
    meaning: 'Trang của hãng chưa đủ căn cứ để kết luận.',
    fallbackSummary: 'Chưa đủ căn cứ để kết luận câu này đúng hay sai.',
    icon: CircleHelp,
    className: 'border-border bg-muted text-foreground',
    iconClassName: 'text-muted-foreground',
  },
  DUNG: {
    text: 'Đúng',
    meaning: 'Khớp với trang của hãng.',
    fallbackSummary: 'Khớp với trang của hãng.',
    icon: CircleCheck,
    className: 'border-success/40 bg-success/10 text-success',
    iconClassName: 'text-success',
  },
};

/** Thứ tự hiển thị: việc cần sửa trước, câu đã đúng sau cùng. */
export const LABEL_ORDER: SpecLabel[] = ['SAI', 'LECH', 'CHUA_DU', 'DUNG'];

export const CHECKABLE_SPECS = 'pin, sạc, độ sáng, tần số quét, zoom, kháng nước';

export function toKnownLabel(label: string): SpecLabel {
  return label in LABEL_META ? label as SpecLabel : 'CHUA_DU';
}

/** Xếp theo LABEL_ORDER, trong cùng một nhãn giữ thứ tự xuất hiện trong bài. */
export function sortResults(results: SpecVerificationResult[]) {
  return LABEL_ORDER.flatMap(label => results.filter(item => toKnownLabel(item.label) === label));
}
