const assert = require('assert');
const express = require('express');

const Content = require('../src/models/Content');
const specVerificationService = require('../src/services/specVerificationService');
const contentService = require('../src/services/contentService');
const errorHandler = require('../src/middlewares/error/errorHandler');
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

const realFetch = global.fetch;

// Dựng đúng tuyến POST /api/spec-verifications (kiểm đầu vào, controller, service, bộ xử lý lỗi), chỉ thay bước đăng nhập.
async function withVerificationApi(callback) {
  const authPath = require.resolve('../src/middlewares/auth/authMiddleware');
  const routePath = require.resolve('../src/routes/user/specVerificationRoutes');
  const realAuth = require.cache[authPath];
  const roles = [];
  delete require.cache[routePath];
  require.cache[authPath] = {
    id: authPath,
    filename: authPath,
    loaded: true,
    exports: {
      protect: (role) => {
        roles.push(role);
        return (req, res, next) => {
          req.user = { _id: USER_ID };
          next();
        };
      },
    },
  };

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/spec-verifications', require(routePath));
  app.use(errorHandler);
  delete require.cache[routePath];
  if (realAuth) require.cache[authPath] = realAuth;
  else delete require.cache[authPath];

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const post = async (body) => {
    const response = await realFetch(`http://127.0.0.1:${server.address().port}/api/spec-verifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };

  try {
    assert.deepStrictEqual(roles, ['user'], 'route must require a signed-in user');
    await callback(post);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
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

const LECH_ITEM = {
  tuyen_bo: 'Galaxy Buds3 Pro nghe nhạc 7 giờ',
  thuoc_tinh: 'thoi_luong_pin',
  nhan: 'LECH',
  doan_nguon: [{ ma_doan: 'd38', noi_dung: 'Tắt ANC: đến 7 / 30 giờ' }],
  trich: 'Đến 7 / 30 giờ',
  ly_do: 'Giá trị 7 giờ chỉ đạt khi tắt ANC; tuyên bố được hiểu là bật ANC.',
  giai_thich: {
    ma: 'lech_dieu_kien',
    tom_tat: '7 giờ chỉ đúng khi tắt chống ồn, nhưng quảng cáo không nói rõ.',
    goi_y: 'Thêm “khi tắt chống ồn”.',
    quang_cao: { gia_tri: '7 giờ', dieu_kien: 'không nói rõ' },
    hang: { gia_tri: '7 giờ', dieu_kien: 'khi tắt chống ồn' },
  },
};
const LECH_EXPLANATION = {
  code: 'lech_dieu_kien',
  summary: '7 giờ chỉ đúng khi tắt chống ồn, nhưng quảng cáo không nói rõ.',
  suggestion: 'Thêm “khi tắt chống ồn”.',
  ad: { value: '7 giờ', condition: 'không nói rõ' },
  source: { value: '7 giờ', condition: 'khi tắt chống ồn' },
};

// Văn bản tự nhập: không lưu, không đụng bài nào.
async function runTextVerification() {
  const { verifyText, MAX_TEXT_LENGTH } = specVerificationService;
  const contentCalls = mockContentFindOne(makeContent('<p>không được đọc bài này</p>'));
  const requests = [];
  const answer = ketQua => async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return jsonResponse(200, { phien_ban_he_thong: 'v-test', ket_qua: ketQua, thoi_gian_ms: 5 });
  };

  await withVerificationApi(async (post) => {
    global.fetch = answer([LECH_ITEM, { ...LECH_ITEM, nhan: 'DUNG', giai_thich: null }]);
    const ok = await post({ text: '<p>Galaxy Buds3 Pro nghe nhạc <b>7 giờ</b></p>', productId: ' tn-samsung-buds3pro ' });
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.body.success, true);
    assert.deepStrictEqual(requests, [{
      url: 'http://verifier.test:8000/kiem-chung',
      body: { van_ban: 'galaxy buds3 pro nghe nhạc 7 giờ', ma_mau: 'tn-samsung-buds3pro' },
    }]);
    const { specVerification } = ok.body.data;
    assert.deepStrictEqual(Object.keys(specVerification).sort(), ['productId', 'results', 'verifiedAt', 'verifierVersion']);
    assert.strictEqual(specVerification.productId, 'tn-samsung-buds3pro');
    assert.ok(!Number.isNaN(Date.parse(specVerification.verifiedAt)));
    assert.deepStrictEqual(specVerification.results[0], {
      claim: LECH_ITEM.tuyen_bo,
      attribute: 'thoi_luong_pin',
      label: 'LECH',
      sources: [{ id: 'd38', text: 'Tắt ANC: đến 7 / 30 giờ' }],
      quote: 'Đến 7 / 30 giờ',
      reason: LECH_ITEM.ly_do,
      explanation: LECH_EXPLANATION,
    });
    assert.strictEqual(specVerification.results[1].explanation, null);
    assert.strictEqual(contentCalls.length, 0, 'free text must not read or save any content');
    process.stdout.write('ok text verification returns serialized results without saving\n');

    // Đầu vào sai: báo ngay, không gọi dịch vụ
    requests.length = 0;
    for (const text of ['', '   ', '<p>&nbsp;</p><br>']) {
      const empty = await post({ text, productId: 'x' });
      assert.strictEqual(empty.status, 400);
      assert.strictEqual(empty.body.message, 'Hãy nhập đoạn văn bản cần kiểm chứng');
    }
    const tooLong = await post({ text: 'a'.repeat(MAX_TEXT_LENGTH + 1), productId: 'x' });
    assert.strictEqual(tooLong.status, 400);
    assert.ok(tooLong.body.message.includes('20.001') && tooLong.body.message.includes('20.000'), tooLong.body.message);
    assert.strictEqual((await post({ text: 'a'.repeat(200001), productId: 'x' })).status, 400);
    const missing = await post({});
    assert.strictEqual(missing.status, 400);
    assert.deepStrictEqual(missing.body.errors.map(item => item.field), ['text', 'productId']);
    assert.strictEqual((await post({ text: 'pin 7 giờ', productId: ' ' })).status, 400);
    assert.strictEqual(requests.length, 0, 'invalid input must not reach the verifier');
    process.stdout.write('ok text verification rejects empty and oversized input\n');

    // Đúng 20.000 ký tự chữ vẫn nhận, thẻ HTML không tính
    global.fetch = answer([]);
    const full = await post({ text: `<p>${'a'.repeat(MAX_TEXT_LENGTH)}</p>`, productId: 'x' });
    assert.strictEqual(full.status, 200);
    assert.deepStrictEqual(full.body.data.specVerification.results, []);
    assert.strictEqual(requests[0].body.van_ban.length, MAX_TEXT_LENGTH);
    process.stdout.write('ok text limit counts text, not html tags\n');

    // Sản phẩm không có
    global.fetch = async () => jsonResponse(422, { detail: 'ma_mau không có trong kho tài liệu' });
    const unknown = await post({ text: 'pin 7 giờ', productId: 'khong-co' });
    assert.strictEqual(unknown.status, 422);
    assert.ok(unknown.body.message.includes('chọn lại sản phẩm') && !unknown.body.message.includes('ma_mau'));

    // Dịch vụ tắt
    global.fetch = async () => { throw new TypeError('fetch failed'); };
    assert.strictEqual((await post({ text: 'pin 7 giờ', productId: 'x' })).status, 503);
    process.stdout.write('ok text verification maps unknown product and offline service\n');
  });

  // 422 kèm danh sách là thân gửi sai mẫu: lỗi hệ thống, không đổ cho người dùng chọn sai sản phẩm
  global.fetch = async () => jsonResponse(422, { detail: [{ loc: ['body', 'san_pham'], msg: 'Field required' }] });
  await expectError(verifyText(USER_ID, 'pin 7 giờ', 'x'), 502);

  // Dấu "<" trong chữ thường không làm mất chữ; mã ký tự hỏng không làm sập
  requests.length = 0;
  global.fetch = answer([]);
  await verifyText(USER_ID, 'Sạc <30 phút, pin >10 giờ &#99999999;', 'x');
  assert.strictEqual(requests[0].body.van_ban, 'sạc <30 phút, pin >10 giờ &#99999999;');
  const startedAt = Date.now();
  await verifyText(USER_ID, `pin${'<a'.repeat(9000)}`, 'x');
  await expectError(verifyText(USER_ID, '<a'.repeat(100000), 'x'), 400);
  assert.ok(Date.now() - startedAt < 2000, 'unclosed tags must not make parsing quadratic');
  process.stdout.write('ok plain text with angle brackets kept\n');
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
  assert.strictEqual(serialized.results[0].explanation, null, 'older verifier without giai_thich');
  process.stdout.write('ok verify saves results\n');

  // Lý do ngắn đi xuyên từ dịch vụ, qua lược đồ lưu của bài, ra ngoài
  const explained = makeContent('<p>Galaxy Buds3 Pro nghe nhạc 7 giờ</p>');
  mockContentFindOne(explained);
  global.fetch = async () => jsonResponse(200, { phien_ban_he_thong: 'v-test', ket_qua: [LECH_ITEM] });
  await specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'tn-samsung-buds3pro');
  const stored = new Content({ specVerification: explained.specVerification }).specVerification;
  assert.deepStrictEqual(contentService.serializeSpecVerification(stored).results[0].explanation, LECH_EXPLANATION);
  process.stdout.write('ok explanation passes through storage\n');

  // Không thấy bài (không sở hữu / đã xóa)
  mockContentFindOne(null);
  await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 404);
  process.stdout.write('ok missing content -> 404\n');

  // Lỗi dịch vụ
  mockContentFindOne(makeContent('<p>abc</p>'));
  global.fetch = async () => jsonResponse(500, { detail: 'boom' });
  const serviceError = await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 502);
  assert.ok(serviceError.message.includes('500'));
  global.fetch = async () => jsonResponse(422, { detail: 'ma_mau không có trong kho tài liệu' });
  await expectError(specVerificationService.verifySpecs(USER_ID, CONTENT_ID, 'x'), 422);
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

  await runTextVerification();
}

run()
  .then(() => {
    process.stdout.write('spec verification regression suite passed\n');
  })
  .catch((error) => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
