const Content = require('../models/Content');
const createError = require('../utils/createError');

const SPEC_VERIFIER_TIMEOUT_MS = 180000; // P kiểm 10 tuyên bố mất 30–110 giây (Bước 40 KLTN)
const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function getVerifierBaseUrl() {
  const url = String(process.env.SPEC_VERIFIER_URL || '').trim().replace(/\/+$/, '');
  if (!url) {
    throw createError(503, 'Dịch vụ kiểm chứng thông số chưa được cấu hình (thiếu SPEC_VERIFIER_URL)');
  }
  return url;
}

// Nội dung bài lưu dạng HTML: bỏ thẻ, giải mã thực thể rồi đổi sang chữ thường trước khi gửi dịch vụ.
function htmlToLowerText(html) {
  return String(html || '')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .toLowerCase();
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
    throw createError(502, `Dịch vụ kiểm chứng thông số trả lỗi (${response.status})${detail ? `: ${detail}` : ''}`);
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

async function verifySpecs(userId, contentId, productId) {
  const content = await Content.findOne({ _id: contentId, userId, isDeleted: { $ne: true } });
  if (!content) {
    throw createError(404, 'Content not found');
  }

  const text = htmlToLowerText(content.outputText);
  if (!text) {
    throw createError(400, 'Bài không có nội dung để kiểm chứng');
  }

  // require tại chỗ: specProductService cũng dùng tệp này
  const product = await require('./specProductService').toVerifierProduct(userId, productId);
  const data = await callVerifier('/kiem-chung', {
    method: 'POST',
    body: { van_ban: text, ...product },
  });
  if (!data || !Array.isArray(data.ket_qua)) {
    throw createError(502, 'Dịch vụ kiểm chứng thông số trả dữ liệu không hợp lệ');
  }

  content.specVerification = {
    productId,
    results: data.ket_qua.map(normalizeResult),
    verifiedAt: new Date(),
    verifierVersion: data.phien_ban_he_thong || '',
  };
  await content.save();

  return content.specVerification;
}

module.exports = {
  SPEC_VERIFIER_TIMEOUT_MS,
  callVerifier,
  htmlToLowerText,
  listProductSamples,
  normalizeResult,
  verifySpecs,
};
