import { api } from '@/lib/axios';
import type { SpecProduct } from '@/services/contentService';

// Máy chủ phải hỏi dịch vụ kiểm chứng để chia tài liệu, tài liệu dài thì lâu hơn 15 giây mặc định.
const DOCUMENT_TIMEOUT_MS = 60000;

export interface SpecProductItem extends SpecProduct {
  /** Sản phẩm có sẵn của hệ thống: chỉ xem, không sửa hay xóa được. */
  builtIn: boolean;
  passageCount: number;
  sourceUrl: string;
  createdAt: string | null;
}

export interface SpecPassage {
  id: string;
  section: string;
  text: string;
  notes: string[];
}

export interface SpecProductDetail extends SpecProductItem {
  aliases: string[];
  notToConfuse: string[];
  text: string;
  passages: SpecPassage[];
}

export interface SpecProductGroup {
  id: string;
  name: string;
}

export interface SpecProductList {
  items: SpecProductItem[];
  groups: SpecProductGroup[];
  /** false khi dịch vụ kiểm chứng đang tắt: lúc đó items chỉ có sản phẩm của người dùng. */
  builtInAvailable: boolean;
}

export interface SpecProductPayload {
  name: string;
  brand: string;
  group: string;
  sourceUrl: string;
  aliases: string[];
  notToConfuse: string[];
  text: string;
}

export interface SpecDocumentPreview {
  passages: SpecPassage[];
  passageCount: number;
  detectedSpecs: { attribute: string; label: string; sample: string }[];
  warnings: string[];
}

export const SPEC_PRODUCT_GROUPS: SpecProductGroup[] = [
  { id: 'dien_thoai', name: 'Điện thoại' },
  { id: 'tai_nghe', name: 'Tai nghe' },
  { id: 'dong_ho', name: 'Đồng hồ' },
];

type ItemResponse = { data?: { item?: SpecProductDetail } };

function unwrapItem(response: { data: ItemResponse }) {
  const item = response.data.data?.item;
  if (!item) throw new Error('Invalid spec product response');
  return item;
}

const pathOf = (id: string) => `/spec-products/${encodeURIComponent(id)}`;

export const specProductService = {
  async list(): Promise<SpecProductList> {
    const response = await api.get<{ data?: Partial<SpecProductList> }>('/spec-products');
    const data = response.data.data;
    return {
      items: data?.items ?? [],
      groups: data?.groups?.length ? data.groups : SPEC_PRODUCT_GROUPS,
      builtInAvailable: data?.builtInAvailable !== false,
    };
  },

  async get(id: string) {
    return unwrapItem(await api.get<ItemResponse>(pathOf(id)));
  },

  /** Đọc thử tài liệu, không lưu gì. */
  async preview(group: string, text: string) {
    const response = await api.post<{ data?: SpecDocumentPreview }>(
      '/spec-products/preview',
      { group, text },
      { timeout: DOCUMENT_TIMEOUT_MS },
    );
    if (!response.data.data) throw new Error('Invalid spec product preview response');
    return response.data.data;
  },

  async create(payload: SpecProductPayload) {
    return unwrapItem(await api.post<ItemResponse>('/spec-products', payload, { timeout: DOCUMENT_TIMEOUT_MS }));
  },

  async update(id: string, changes: Partial<SpecProductPayload>) {
    return unwrapItem(await api.put<ItemResponse>(pathOf(id), changes, { timeout: DOCUMENT_TIMEOUT_MS }));
  },

  async remove(id: string) {
    await api.delete(pathOf(id));
  },
};
