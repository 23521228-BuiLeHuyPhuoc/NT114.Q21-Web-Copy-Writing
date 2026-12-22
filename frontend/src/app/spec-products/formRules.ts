import { isAxiosError } from 'axios';
import type { SpecProductDetail, SpecProductPayload } from '@/services/specProductService';

export const NAME_MAX_LENGTH = 120;
export const BRAND_MAX_LENGTH = 60;
export const TEXT_MAX_LENGTH = 200000;
const NAME_MIN_LENGTH = 2;
const TEXT_MIN_LENGTH = 50;
const NAME_LIST_MAX = 20;

/** Giá trị các ô trên form. Hai ô tên nhập liền một dòng, cách nhau bằng dấu phẩy. */
export interface ProductFormValues {
  name: string;
  brand: string;
  group: string;
  sourceUrl: string;
  aliases: string;
  notToConfuse: string;
  text: string;
}

export type ProductFormErrors = Partial<Record<keyof ProductFormValues, string>>;

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  name: '', brand: '', group: '', sourceUrl: '', aliases: '', notToConfuse: '', text: '',
};

export const formatNumber = (value: number) => value.toLocaleString('vi-VN');

export function isWebLink(url: string) {
  return /^https?:\/\/[^\s/]\S*$/i.test(url);
}

export function toFormValues(product: SpecProductDetail): ProductFormValues {
  return {
    name: product.name,
    brand: product.brand,
    group: product.group,
    sourceUrl: product.sourceUrl,
    aliases: product.aliases.join(', '),
    notToConfuse: product.notToConfuse.join(', '),
    text: product.text,
  };
}

const cleanLine = (value: string) => value.replace(/\s+/g, ' ').trim();

function splitNames(value: string) {
  const byKey = new Map<string, string>();
  for (const name of value.split(/[,\n]/).map(cleanLine)) {
    const key = name.toLowerCase();
    if (name && !byKey.has(key)) byKey.set(key, name);
  }
  return [...byKey.values()];
}

// Người dùng hay chép link thiếu phần đầu, ví dụ "samsung.com/vn".
function completeLink(value: string) {
  const link = value.trim();
  return !link || /^[a-z][a-z\d+.-]*:/i.test(link) ? link : `https://${link}`;
}

export function toPayload(values: ProductFormValues): SpecProductPayload {
  return {
    name: cleanLine(values.name),
    brand: cleanLine(values.brand),
    group: values.group,
    sourceUrl: completeLink(values.sourceUrl),
    aliases: splitNames(values.aliases),
    notToConfuse: splitNames(values.notToConfuse),
    text: values.text.trim(),
  };
}

/** Các trường khác với bản đang lưu. Rỗng nghĩa là chưa sửa gì. */
export function pickChanges(values: ProductFormValues, saved: ProductFormValues): Partial<SpecProductPayload> {
  const before = toPayload(saved);
  return Object.fromEntries(
    Object.entries(toPayload(values)).filter(([key, value]) => (
      JSON.stringify(value) !== JSON.stringify(before[key as keyof SpecProductPayload])
    )),
  );
}

/** Hai ô mà bước xem trước cần tới. */
export function validateDocument({ group, text }: Pick<ProductFormValues, 'group' | 'text'>): ProductFormErrors {
  const errors: ProductFormErrors = {};
  const { length } = text.trim();
  if (!group) errors.group = 'Hãy chọn nhóm sản phẩm.';
  if (!length) errors.text = 'Hãy dán nội dung trang thông số của hãng.';
  else if (length < TEXT_MIN_LENGTH) errors.text = `Nội dung quá ngắn, cần ít nhất ${TEXT_MIN_LENGTH} ký tự.`;
  else if (length > TEXT_MAX_LENGTH) {
    errors.text = `Nội dung dài hơn mức cho phép ${formatNumber(length - TEXT_MAX_LENGTH)} ký tự. Hãy bỏ bớt phần không nói về thông số.`;
  }
  return errors;
}

export function validateProductForm(values: ProductFormValues): ProductFormErrors {
  const errors = validateDocument(values);
  const { name, sourceUrl, aliases, notToConfuse } = toPayload(values);

  if (!name) errors.name = 'Hãy nhập tên sản phẩm.';
  else if (name.length < NAME_MIN_LENGTH) errors.name = `Tên sản phẩm cần ít nhất ${NAME_MIN_LENGTH} ký tự.`;
  if (sourceUrl && !isWebLink(sourceUrl)) errors.sourceUrl = 'Link chưa đúng, ví dụ đúng là https://www.samsung.com/vn.';
  if (aliases.length > NAME_LIST_MAX) errors.aliases = `Chỉ ghi được tối đa ${NAME_LIST_MAX} tên.`;
  if (notToConfuse.length > NAME_LIST_MAX) errors.notToConfuse = `Chỉ ghi được tối đa ${NAME_LIST_MAX} tên.`;
  return errors;
}

export function isNotFound(error: unknown) {
  return isAxiosError(error) && error.response?.status === 404;
}

/** Lỗi viết cho người bán hàng đọc: chuyện gì xảy ra và làm gì tiếp. */
export function describeProductError(error: unknown) {
  if (!isAxiosError(error)) return 'Có lỗi xảy ra. Hãy thử lại.';

  const status = error.response?.status;
  if (error.code === 'ECONNABORTED') return 'Máy chủ trả lời quá lâu. Hãy thử lại.';
  if (!status) return 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.';
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
  if (status === 404) return 'Sản phẩm này không còn nữa, có thể bạn đã xóa ở nơi khác.';
  if (status === 413) return 'Nội dung quá dài. Hãy bỏ bớt phần không nói về thông số.';
  if (status >= 502 && status <= 504) return 'Dịch vụ kiểm chứng đang tạm ngừng. Hãy thử lại sau ít phút.';
  if (status >= 500) return 'Máy chủ đang có lỗi. Hãy thử lại sau ít phút.';
  if (Object.keys(fieldErrorsOf(error)).length > 0) return 'Hãy xem lại chỗ được báo đỏ trên form.';
  // Lỗi nhập liệu có message chung bằng tiếng Anh, câu tiếng Việt nằm trong danh sách errors.
  return errorDetailsOf(error)[0]?.message || error.message || 'Có lỗi xảy ra. Hãy thử lại.';
}

function errorDetailsOf(error: unknown): { field?: string; message?: string }[] {
  const details: unknown = isAxiosError(error) ? error.response?.data?.errors : undefined;
  return Array.isArray(details) ? details : [];
}

/** Lỗi máy chủ báo theo từng ô, ví dụ trùng tên. */
export function fieldErrorsOf(error: unknown): ProductFormErrors {
  const errors: ProductFormErrors = {};
  for (const { field, message } of errorDetailsOf(error)) {
    // Lỗi trong danh sách tên có dạng "aliases.3".
    const key = (field ?? '').split('.')[0];
    if (key in EMPTY_PRODUCT_FORM && message) errors[key as keyof ProductFormValues] ??= message;
  }
  return errors;
}

export function describeFileError(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 413) return 'Tệp này quá lớn. Hãy sao chép phần thông số rồi dán vào ô bên trên.';
  if (status === 400 || !isAxiosError(error)) {
    return 'Không đọc được chữ trong tệp này, có thể đây là ảnh chụp. Hãy sao chép chữ trên trang của hãng rồi dán vào ô bên trên.';
  }
  if (status === 401 || !status) return describeProductError(error);
  return 'Chưa đọc được tệp. Hãy thử lại sau ít phút.';
}
