const Content = require('../models/Content');
const createError = require('../utils/createError');

const SPEC_VERIFIER_TIMEOUT_MS = 180000; // P kiểm 10 tuyên bố mất 30–110 giây (Bước 40 KLTN)
const MAX_TEXT_LENGTH = 20000; // bằng giới hạn van_ban của dịch vụ
const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function getVerifierBaseUrl() {
  const url = String(process.env.SPEC_VERIFIER_URL || '').trim().replace(/\/+$/, '');
  if (!url) {
    throw createError(503, 'Dịch vụ kiểm chứng thông số chưa được cấu hình (thiếu SPEC_VERIFIER_URL)');
  }
  return url;
}

// Mã ký tự không hợp lệ (&#99999999;) thì giữ nguyên chữ, thay vì để String.fromCodePoint ném lỗi thành 500.
function decodeCodePoint(match, code) {
  return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
}

// Nội dung bài lưu dạng HTML: bỏ thẻ, giải mã thực thể. Giữ nguyên chữ hoa vì phương pháp được đánh giá trên văn bản gốc.
function htmlToText(html) {
  return String(html || '')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (match, code) => decodeCodePoint(match, Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (match, code) => decodeCodePoint(match, parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Người dùng có thể gõ chữ thường có dấu "<" ("sạc <30 phút, pin >10 giờ"). Đổi dấu "<" không mở đầu một thẻ thành &lt;
// để bước bỏ thẻ không xóa mất đoạn chữ nằm giữa hai dấu.
function escapeLooseAngleBrackets(text) {
  return String(text || '').replace(/<(?!\/?[a-z!][^<>]*>)/gi, '&lt;');
}

async function callVerifier(path, { method = 'GET', body } = {}) {
  const baseUrl = getVerifierBaseUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SPEC_VERIFIER_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw createError(504, 'Dịch vụ kiểm chứng thông số quá thời gian chờ (3 phút), hãy thử lại');
    }
    throw createError(503, 'Không kết nối được dịch vụ kiểm chứng thông số');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const payload = await response.json();
      detail = typeof payload?.detail === 'string' ? payload.detail : '';
    } catch {
      detail = '';
    }
    const error = createError(502, `Dịch vụ kiểm chứng thông số trả lỗi (${response.status})${detail ? `: ${detail}` : ''}`);
    error.verifierStatus = response.status;
    error.verifierDetail = detail;
    throw error;
  }

  try {
    return await response.json();
  } catch {
    throw createError(502, 'Dịch vụ kiểm chứng thông số trả dữ liệu không hợp lệ');
  }
}

async function listProductSamples() {
  const data = await callVerifier('/mau-san-pham');
  if (!Array.isArray(data)) {
    throw createError(502, 'Dịch vụ kiểm chứng thông số trả dữ liệu không hợp lệ');
  }
  return data.map(item => ({
    id: item.ma_mau,
    name: item.ten,
    group: item.nhom,
    brand: item.hang,
  }));
}

function normalizeSide(side) {
  return side ? { value: side.gia_tri || '', condition: side.dieu_kien || '' } : null;
}

// Lý do ngắn cho người dùng; dịch vụ bản cũ không trả trường này thì để null và giao diện dùng `reason`.
function normalizeExplanation(explanation) {
  if (!explanation?.tom_tat) return null;

  return {
    code: explanation.ma || '',
    summary: explanation.tom_tat,
    suggestion: explanation.goi_y || '',
    ad: normalizeSide(explanation.quang_cao),
    source: normalizeSide(explanation.hang),
  };
}

function normalizeResult(item) {
  return {
    claim: item.tuyen_bo || '',
    attribute: item.thuoc_tinh || '',
    label: item.nhan || 'CHUA_DU',
    sources: (item.doan_nguon || []).map(source => ({
      id: source.ma_doan || '',
      text: source.noi_dung || '',
    })),
    quote: item.trich || '',
    reason: item.ly_do || '',
    explanation: normalizeExplanation(item.giai_thich),
  };
}

// Dùng chung cho bài đã lưu và văn bản tự nhập: tra sản phẩm, gọi dịch vụ, đổi kết quả. Không ghi cơ sở dữ liệu.
async function runVerification(userId, text, productId) {
  // require tại chỗ: specProductService cũng dùng tệp này
  const product = await require('./specProductService').toVerifierProduct(userId, productId);

  let data;
  try {
    data = await callVerifier('/kiem-chung', {
      method: 'POST',
      body: { van_ban: text, ...product },
    });
  } catch (error) {
    // Dịch vụ trả 422 kèm một câu khi không có sản phẩm; 422 kèm danh sách là thân gửi sai mẫu, tức lỗi của hệ thống.
    if (error.verifierStatus === 422 && error.verifierDetail) {
      throw createError(422, 'Không tìm thấy sản phẩm này để đối chiếu, hãy chọn lại sản phẩm rồi kiểm lại');
    }
    throw error;
  }
  if (!data || !Array.isArray(data.ket_qua)) {
    throw createError(502, 'Dịch vụ kiểm chứng thông số trả dữ liệu không hợp lệ');
  }

  return {
    productId,
    results: data.ket_qua.map(normalizeResult),
    verifiedAt: new Date(),
    verifierVersion: data.phien_ban_he_thong || '',
  };
}

async function verifySpecs(userId, contentId, productId) {
  const filter = { _id: contentId, userId, isDeleted: { $ne: true } };
  const content = await Content.findOne(filter);
  if (!content) {
    throw createError(404, 'Content not found');
  }

  const { outputText } = content;
  const text = htmlToText(outputText);
  if (!text) {
    throw createError(400, 'Bài không có nội dung để kiểm chứng');
  }

  const specVerification = await runVerification(userId, text, productId);

  // Một lượt kiểm mất 40–90 giây: chỉ lưu khi bài vẫn đúng nội dung vừa kiểm.
  const { matchedCount } = await Content.updateOne({ ...filter, outputText }, { $set: { specVerification } });
  if (!matchedCount) {
    throw createError(409, 'Bài đã được sửa trong lúc kiểm chứng, hãy kiểm chứng lại');
  }

  return specVerification;
}

async function verifyText(userId, rawText, productId) {
  const text = htmlToText(escapeLooseAngleBrackets(rawText));
  if (!text) {
    throw createError(400, 'Hãy nhập đoạn văn bản cần kiểm chứng');
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw createError(
      400,
      `Văn bản dài ${text.length.toLocaleString('vi-VN')} ký tự, tối đa là ${MAX_TEXT_LENGTH.toLocaleString('vi-VN')}. Hãy bỏ bớt hoặc chia thành nhiều phần`,
    );
  }

  return runVerification(userId, text, productId);
}

module.exports = {
  MAX_TEXT_LENGTH,
  SPEC_VERIFIER_TIMEOUT_MS,
  callVerifier,
  htmlToText,
  listProductSamples,
  normalizeResult,
  verifySpecs,
  verifyText,
};
