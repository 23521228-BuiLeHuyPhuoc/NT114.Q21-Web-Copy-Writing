const assert = require('assert');

const Content = require('../src/models/Content');
const specVerificationService = require('../src/services/specVerificationService');
const contentService = require('../src/services/contentService');
const { verifySpecsSchema } = require('../src/validations/contentValidation');

const USER_ID = '507f1f77bcf86cd799439011';
const CONTENT_ID = '507f1f77bcf86cd799439012';

function makeContent(outputText) {
  return {
    outputText,
    specVerification: null,
    saved: 0,
    async save() {
      this.saved += 1;
    },
  };
}

function mockContentFindOne(content) {
  const calls = [];
  Content.findOne = async (filter) => {
    calls.push(filter);
    return content;
  };
  return calls;
}

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

async function expectError(promise, statusCode) {
  try {
    await promise;
  } catch (error) {
    assert.strictEqual(error.statusCode, statusCode, `expected ${statusCode}, got ${error.statusCode}: ${error.message}`);
    return error;
  }
  assert.fail(`expected error ${statusCode}`);
  return null;
}

async function run() {
  process.env.SPEC_VERIFIER_URL = 'http://verifier.test:8000/';

  // HTML -> chữ thường
  assert.strictEqual(
    specVerificationService.htmlToLowerText('<p>Pin <strong>4000 mAh</strong> &amp; sạc 25W</p><p>Dòng Hai</p>'),
    'pin 4000 mah & sạc 25w\ndòng hai',
  );
  process.stdout.write('ok html converted to lowercase text\n');

  // Gọi thành công, lưu kết quả
  const content = makeContent('<p>Galaxy Buds3 Pro pin 6 giờ</p>');
  const findCalls = mockContentFindOne(content);
  const fetchCalls = [];
  global.fetch = async (url, options) => {
    fetchCalls.push({ url, options });
    return jsonResponse(200, {
      phien_ban_he_thong: 'v-test',
      ket_qua: [{
        tuyen_bo: 'pin 6 giờ',
        thuoc_tinh: 'thoi_luong_pin',
        nhan: 'DUNG',
        doan_nguon: [{ ma_doan: 'd1', noi_dung: 'pin 6 giờ' }],
        trich: '6 giờ',
        ly_do: 'khớp nguồn',
      }],
      thoi_gian_ms: 12,
    });
  };
  const saved = await specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'tn-samsung-buds3pro');
  assert.strictEqual(fetchCalls.length, 1);
  assert.strictEqual(fetchCalls[0].url, 'http://verifier.test:8000/kiem-chung');
  assert.deepStrictEqual(JSON.parse(fetchCalls[0].options.body), {
    van_ban: 'galaxy buds3 pro pin 6 giờ',
    ma_mau: 'tn-samsung-buds3pro',
  });
  assert.ok(fetchCalls[0].options.signal, 'request must carry an abort signal (180s timeout)');
  assert.strictEqual(findCalls[0].userId, USER_ID, 'ownership must be checked');
  assert.strictEqual(saved.results[0].label, 'DUNG');
  assert.strictEqual(saved.verifierVersion, 'v-test');
  assert.strictEqual(content.saved, 1);
  const serialized = contentService.serializeSpecVerification(content.specVerification);
  assert.strictEqual(serialized.results[0].sources[0].text, 'pin 6 giờ');
  assert.strictEqual(contentService.serializeSpecVerification(null), null);
  process.stdout.write('ok verify saves results\n');

  // Không thấy bài (không sở hữu / đã xóa)
  mockContentFindOne(null);
  await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 404);
  process.stdout.write('ok missing content -> 404\n');

  // Lỗi dịch vụ
  mockContentFindOne(makeContent('<p>abc</p>'));
  global.fetch = async () => jsonResponse(500, { detail: 'boom' });
  const serviceError = await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 502);
  assert.ok(serviceError.message.includes('500'));
  global.fetch = async () => jsonResponse(200, { khong_co: 'ket_qua' });
  await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 502);
  global.fetch = async () => { throw new TypeError('fetch failed'); };
  await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 503);
  process.stdout.write('ok service errors mapped\n');

  // Quá thời gian
  global.fetch = async () => {
    const error = new Error('aborted');
    error.name = 'AbortError';
    throw error;
  };
  const timeoutError = await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 504);
  assert.ok(timeoutError.message.includes('quá thời gian'));
  process.stdout.write('ok timeout -> 504\n');

  // Thiếu cấu hình
  delete process.env.SPEC_VERIFIER_URL;
  await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 503);
  process.env.SPEC_VERIFIER_URL = 'http://verifier.test:8000';
  process.stdout.write('ok missing config -> 503\n');

  // Danh sách mẫu
  global.fetch = async () => jsonResponse(200, [{ ma_mau: 'm1', ten: 'Buds', nhom: 'tai nghe', hang: 'Samsung' }]);
  assert.deepStrictEqual(await specVerificationService.listProductSamples(), [
    { id: 'm1', name: 'Buds', group: 'tai nghe', brand: 'Samsung' },
  ]);
  process.stdout.write('ok product samples proxied\n');

  // Lược đồ
  assert.ok(!verifySpecsSchema.validate({ productId: 'tn-samsung-buds3pro' }).error);
  assert.ok(verifySpecsSchema.validate({}).error, 'productId is required');
  process.stdout.write('ok verify-specs schema\n');
}

run()
  .then(() => {
    process.stdout.write('spec verification regression suite passed\n');
  })
  .catch((error) => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
