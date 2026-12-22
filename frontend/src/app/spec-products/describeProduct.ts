import type { SpecProductGroup, SpecProductItem } from '@/services/specProductService';
import { formatNumber } from './formRules';

/** Ví dụ: "Samsung · Tai nghe · 69 đoạn tài liệu". */
export function describeProduct({ brand, group, passageCount }: SpecProductItem, groups: SpecProductGroup[]) {
  return [brand, groups.find(item => item.id === group)?.name, `${formatNumber(passageCount)} đoạn tài liệu`].filter(Boolean).join(' · ');
}
