import { describe, expect, it } from 'vitest';
import { AxiosError, type AxiosResponse } from 'axios';
import { EMPTY_PRODUCT_FORM, describeProductError, fieldErrorsOf, pickChanges, toPayload, validateProductForm } from './formRules';

const VALID = { ...EMPTY_PRODUCT_FORM, name: 'Buds X', group: 'tai_nghe', text: 'Thời gian phát đến 7 giờ. '.repeat(4) };

const axiosError = (status: number, data: unknown = {}) => (
  new AxiosError('Validation error', undefined, undefined, undefined, { status, data } as AxiosResponse)
);

describe('Form sản phẩm đối chiếu', () => {
  it('dọn dữ liệu trước khi gửi: khoảng trắng thừa, tên trùng, link thiếu https', () => {
    expect(toPayload({
      ...VALID, name: '  Buds   X ', sourceUrl: ' samsung.com/vn ', aliases: 'BudsX, buds x,\nBUDSX, ', text: `\n${VALID.text}\n`,
    })).toEqual({
      name: 'Buds X', brand: '', group: 'tai_nghe', sourceUrl: 'https://samsung.com/vn', aliases: ['BudsX', 'buds x'], notToConfuse: [], text: VALID.text.trim(),
    });
  });

  it('chỉ lấy ra những trường thật sự đổi', () => {
    expect(pickChanges({ ...VALID, name: 'Buds X ' }, VALID)).toEqual({});
    expect(pickChanges({ ...VALID, name: 'Buds Y', aliases: 'BY' }, VALID)).toEqual({ name: 'Buds Y', aliases: ['BY'] });
  });

  it('báo lỗi đúng ô', () => {
    expect(validateProductForm(VALID)).toEqual({});
    expect(Object.keys(validateProductForm(EMPTY_PRODUCT_FORM)).sort()).toEqual(['group', 'name', 'text']);
    expect(validateProductForm({ ...VALID, text: 'quá ngắn' }).text).toContain('50');
    expect(validateProductForm({ ...VALID, text: 'a'.repeat(200001) }).text).toContain('1 ký tự');
    expect(validateProductForm({ ...VALID, sourceUrl: 'javascript:alert(1)' }).sourceUrl).toBeTruthy();
    expect(validateProductForm({ ...VALID, aliases: Array.from({ length: 21 }, (_, i) => `ten ${i}`).join(',') }).aliases).toContain('20');
  });

  it('đọc lỗi máy chủ báo theo từng ô, kể cả lỗi trong danh sách tên', () => {
    const error = axiosError(400, { errors: [
      { field: 'aliases.3', message: 'Tên gọi khác: mỗi mục tối đa 120 ký tự' }, { field: 'la', message: 'x' }, { field: 'name', message: 'Trùng tên' },
    ] });
    expect(fieldErrorsOf(error)).toEqual({ aliases: 'Tên gọi khác: mỗi mục tối đa 120 ký tự', name: 'Trùng tên' });
    expect(describeProductError(error)).toBe('Hãy xem lại chỗ được báo đỏ trên form.');
    expect(fieldErrorsOf(new Error('x'))).toEqual({});
  });

  it('lỗi không thuộc ô nào thì hiện câu tiếng Việt, không hiện "Validation error"', () => {
    expect(describeProductError(axiosError(400, { errors: [{ field: '', message: 'Chưa có thay đổi nào để lưu' }] }))).toBe('Chưa có thay đổi nào để lưu');
  });

  it.each([502, 503, 504])('lỗi %i là dịch vụ kiểm chứng đang ngừng', status => {
    expect(describeProductError(axiosError(status))).toContain('tạm ngừng');
  });
});
