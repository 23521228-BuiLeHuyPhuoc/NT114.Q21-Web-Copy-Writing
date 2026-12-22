import { isAxiosError } from 'axios';

/** Lỗi kiểm chứng viết cho người bán hàng đọc: chuyện gì xảy ra và làm gì tiếp. */
export function describeVerifyError(error: Error) {
  if (!isAxiosError(error)) return 'Có lỗi khi kiểm chứng. Hãy thử lại.';

  const status = error.response?.status;
  if (status === 504 || error.code === 'ECONNABORTED') return 'Đã chờ quá 3 phút mà chưa có kết quả. Hãy thử lại.';
  if (!status) return 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.';
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
  if (status === 404) return 'Không tìm thấy bài này, có thể bài đã bị xóa. Hãy chọn bài khác.';
  if (status === 409) return 'Bài đã được sửa trong lúc kiểm chứng nên kết quả không còn đúng. Hãy kiểm chứng lại.';
  if (status === 422) return 'Sản phẩm này không còn trong danh sách. Hãy chọn sản phẩm khác.';
  if (status === 502 || status === 503) return 'Dịch vụ kiểm chứng đang tạm ngừng. Hãy thử lại sau ít phút.';
  return error.message || 'Có lỗi khi kiểm chứng. Hãy thử lại.';
}
