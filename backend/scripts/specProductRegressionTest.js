const assert = require('assert');
const express = require('express');
const mongoose = require('mongoose');

const SpecProduct = require('../src/models/SpecProduct');
const errorHandler = require('../src/middlewares/error/errorHandler');
const contentController = require('../src/controllers/user/contentController');
const specProductService = require('../src/services/specProductService');
const specVerificationService = require('../src/services/specVerificationService');

const USER_A = '507f1f77bcf86cd799439011';
const USER_B = '507f1f77bcf86cd799439022';
const CONTENT_ID = '507f1f77bcf86cd799439012';
const SAMPLE_ID = 'tn-samsung-buds3pro';
const VERIFIER = 'http://verifier.test:8000';
const TEXT = 'Pin\nThời gian nghe nhạc: Đến 7 giờ (tắt ANC)*\n\nKháng nước IP57\n\n* Kết quả đo trong phòng thí nghiệm.';
const realFetch = global.fetch;

// --- Kho SpecProduct trong bộ nhớ: thay các hàm gọi MongoDB, dữ liệu vẫn đi qua lược đồ thật ---

const store = new Map();
let clock = Date.UTC(2026, 11, 23);
let duplicateKeyOnSave = false;

function matches(product, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (expected && typeof expected === 'object' && '$ne' in expected) {
      return String(product[key]) !== String(expected.$ne);
    }
    return String(product[key]) === String(expected);
  });
}

// Bắt chước chuỗi .select().sort().lean(): bỏ trường bị loại để lộ ra chỗ nào dùng trường đã không lấy.
function query(value) {
  let result = value;
  const pick = (product, fields) => {
    const names = fields.split(' ');
    const excluded = names.filter(name => name.startsWith('-')).map(name => name.slice(1));
    return Object.fromEntries(Object.entries(product).filter(([key]) => (
      excluded.length ? !excluded.includes(key) : key === '_id' || names.includes(key)
    )));
  };
  const chain = {
    select(fields) {
      if (Array.isArray(result)) result = result.map(product => pick(product, fields));
      else if (result) result = pick(result, fields);
      return chain;
    },
    sort(order) {
      assert.deepStrictEqual(order, { createdAt: -1 });
      result = [...result].sort((a, b) => b.createdAt - a.createdAt);
      return chain;
    },
    lean: async () => structuredClone(result),
  };
  return chain;
}

function save(data) {
  if (duplicateKeyOnSave) throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
  const document = new SpecProduct(data);
  const invalid = document.validateSync();
  if (invalid) throw invalid;
  const product = { ...document.toObject(), _id: String(document._id), userId: String(document.userId) };
  store.set(product._id, product);
  return product;
}

const find = filter => [...store.values()].filter(product => matches(product, filter));
SpecProduct.find = filter => query(find(filter));
SpecProduct.findOne = filter => query(find(filter)[0] || null);
SpecProduct.exists = async filter => (find(filter)[0] ? { _id: find(filter)[0]._id } : null);
SpecProduct.countDocuments = async filter => find(filter).length;
SpecProduct.create = async (data) => {
  clock += 1000;
  return save({ ...data, createdAt: new Date(clock) });
};
SpecProduct.findOneAndUpdate = (filter, update, options) => {
  assert.deepStrictEqual(options, { new: true, runValidators: true });
  const current = find(filter)[0];
  return { lean: async () => (current ? structuredClone(save({ ...current, ...update.$set })) : null) };
};
SpecProduct.deleteOne = async (filter) => {
  const found = find(filter)[0];
  if (found) store.delete(found._id);
  return { deletedCount: found ? 1 : 0 };
};

// --- Dịch vụ kiểm chứng giả, theo bảng "Dịch vụ Python" trong CHUNG.md ---

const SAMPLE = { ma_mau: SAMPLE_ID, ten: 'Galaxy Buds3 Pro', nhom: 'tai_nghe', hang: 'Samsung', url: 'https://example.com/buds3pro', so_doan: 2 };
const SAMPLE_DETAIL = {
  ...SAMPLE,
  bi_danh: ['Buds3 Pro'],
  khong_nham_voi: ['Buds3', 'Buds FE'],
  doan: [
    { ma_doan: `${SAMPLE_ID}#001`, muc: 'Pin', noi_dung: 'Thời gian phát: Đến 7 giờ', chu_thich: ['Khi tắt ANC.'] },
    { ma_doan: `${SAMPLE_ID}#002`, muc: '', noi_dung: 'IP57', chu_thich: [] },
  ],
};
const DEFAULT_PREVIEW = {
  doan: [
    { muc: 'Pin', noi_dung: 'Thời gian nghe nhạc: Đến 7 giờ (tắt ANC)', chu_thich: ['Kết quả đo trong phòng thí nghiệm.'] },
    { muc: '', noi_dung: 'Kháng nước IP57', chu_thich: [] },
  ],
  thong_so: [{ thuoc_tinh: 'thoi_luong_pin', ten: 'Thời lượng pin', vi_du: '7 giờ' }],
  canh_bao: ['Có số chú thích nhưng thiếu nội dung chú thích.'],
};

let requests = [];
let preview = DEFAULT_PREVIEW;
let serviceOn = true;

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => structuredClone(body) };
}

global.fetch = async (url, options) => {
  assert.ok(url.startsWith(VERIFIER), `unexpected request to ${url}`);
  const path = url.slice(VERIFIER.length);
  const body = options.body ? JSON.parse(options.body) : undefined;
  requests.push({ method: options.method, path, body });
  if (!serviceOn) throw new TypeError('fetch failed');

  if (path === '/mau-san-pham') {
    const { ma_mau, ten, nhom, hang } = SAMPLE;
    return jsonResponse(200, [{ ma_mau, ten, nhom, hang }]);
  }
  if (path === '/san-pham') return jsonResponse(200, [SAMPLE]);
  if (path === '/san-pham/xem-truoc' && options.method === 'POST') return jsonResponse(200, preview);
  if (path === `/san-pham/${SAMPLE_ID}`) return jsonResponse(200, SAMPLE_DETAIL);
  if (path === '/kiem-chung') return jsonResponse(200, { phien_ban_he_thong: 'v-test', ket_qua: [], thoi_gian_ms: 1 });
  return jsonResponse(404, { detail: 'ma_mau không có trong kho tài liệu' });
};

function takeRequests() {
  const taken = requests;
  requests = [];
  return taken;
}

// --- Dựng đúng tuyến /api/spec-products, chỉ thay bước đăng nhập ---

async function withApi(callback) {
  const authPath = require.resolve('../src/middlewares/auth/authMiddleware');
  const routePath = require.resolve('../src/routes/user/specProductRoutes');
  const realAuth = require.cache[authPath];
  const roles = [];
  const protect = (role) => {
    roles.push(role);
    return (req, _res, next) => {
      req.user = { _id: req.headers['x-test-user'] };
      next();
    };
  };
  delete require.cache[routePath];
  require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: { protect } };

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/spec-products', require(routePath));
  app.get('/api/contents/spec-products', protect('user'), contentController.listSpecProducts);
  app.use(errorHandler);
  delete require.cache[routePath];
  if (realAuth) require.cache[authPath] = realAuth;
  else delete require.cache[authPath];

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const as = userId => async (method, path, body) => {
    const response = await realFetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-test-user': userId },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };

  try {
    assert.deepStrictEqual(roles, ['user', 'user'], 'route must require a signed-in user');
    await callback(as(USER_A), as(USER_B));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

function product(overrides = {}) {
  return { name: 'Buds Thử', brand: 'Hãng Thử', group: 'tai_nghe', text: TEXT, ...overrides };
}

function expectStatus(response, status, field) {
  assert.strictEqual(response.status, status, `expected ${status}, got ${response.status}: ${JSON.stringify(response.body).slice(0, 300)}`);
  assert.strictEqual(response.body.success, status < 400);
  if (field) assert.deepStrictEqual(response.body.errors.map(error => error.field), [field]);
  return response.body;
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

function reset() {
  store.clear();
  requests = [];
  preview = DEFAULT_PREVIEW;
  serviceOn = true;
  duplicateKeyOnSave = false;
}

const ok = message => process.stdout.write(`ok ${message}\n`);

// --- Các ca kiểm ---

async function testBuiltIn(a) {
  const list = expectStatus(await a('GET', '/spec-products'), 200).data;
  const sampleItem = {
    id: SAMPLE_ID, name: 'Galaxy Buds3 Pro', brand: 'Samsung', group: 'tai_nghe', builtIn: true,
    passageCount: 2, sourceUrl: 'https://example.com/buds3pro', createdAt: null,
  };
  assert.deepStrictEqual(list, {
    items: [sampleItem],
    groups: [{ id: 'dien_thoai', name: 'Điện thoại' }, { id: 'tai_nghe', name: 'Tai nghe' }, { id: 'dong_ho', name: 'Đồng hồ' }],
    builtInAvailable: true,
  });

  const { item } = expectStatus(await a('GET', `/spec-products/${SAMPLE_ID}`), 200).data;
  assert.deepStrictEqual(item, {
    ...sampleItem,
    aliases: ['Buds3 Pro'],
    notToConfuse: ['Buds3', 'Buds FE'],
    text: 'Thời gian phát: Đến 7 giờ\n\nIP57',
    passages: [
      { id: `${SAMPLE_ID}#001`, section: 'Pin', text: 'Thời gian phát: Đến 7 giờ', notes: ['Khi tắt ANC.'] },
      { id: `${SAMPLE_ID}#002`, section: '', text: 'IP57', notes: [] },
    ],
  });
  expectStatus(await a('GET', '/spec-products/tn-khong-co'), 404);

  takeRequests();
  expectStatus(await a('GET', '/spec-products/..%2Fkiem-chung'), 404);
  expectStatus(await a('PUT', `/spec-products/${SAMPLE_ID}`, { name: 'Tên mới' }), 403);
  expectStatus(await a('DELETE', `/spec-products/${SAMPLE_ID}`), 403);
  assert.deepStrictEqual(takeRequests(), [], 'read-only checks must not reach the verifier');
  ok('built-in samples: list, detail, read-only');
}

async function testPreview(a) {
  const { data } = expectStatus(await a('POST', '/spec-products/preview', { group: 'tai_nghe', text: `  ${TEXT}\n` }), 200);
  assert.deepStrictEqual(data, {
    passages: [
      { id: '#001', section: 'Pin', text: 'Thời gian nghe nhạc: Đến 7 giờ (tắt ANC)', notes: ['Kết quả đo trong phòng thí nghiệm.'] },
      { id: '#002', section: '', text: 'Kháng nước IP57', notes: [] },
    ],
    passageCount: 2,
    detectedSpecs: [{ attribute: 'thoi_luong_pin', label: 'Thời lượng pin', sample: '7 giờ' }],
    warnings: ['Có số chú thích nhưng thiếu nội dung chú thích.'],
  });
  assert.deepStrictEqual(takeRequests(), [
    { method: 'POST', path: '/san-pham/xem-truoc', body: { nhom: 'tai_nghe', van_ban: TEXT } },
  ]);
  assert.strictEqual(store.size, 0, 'preview must not save');

  // Không đọc được gì thì xem trước vẫn trả lời kèm cảnh báo, chỉ bước lưu mới chặn
  preview = { doan: [], thong_so: [], canh_bao: ['Không đọc được nội dung nào.'] };
  const empty = expectStatus(await a('POST', '/spec-products/preview', { group: 'tai_nghe', text: TEXT }), 200).data;
  assert.deepStrictEqual(empty, { passages: [], passageCount: 0, detectedSpecs: [], warnings: ['Không đọc được nội dung nào.'] });
  ok('preview: shape, nothing saved');
}

async function testCreateAndList(a) {
  const created = expectStatus(await a('POST', '/spec-products', product({
    name: '  Buds   Thử '.normalize('NFD'),
    sourceUrl: 'https://hang.example/buds',
    aliases: ['Buds T', ' ', 'buds t', 'BT'],
    notToConfuse: ['Buds Thử Lite'],
    userId: USER_B,
    builtIn: true,
  })), 201).data.item;
  const { id, createdAt, ...rest } = created;
  assert.match(id, /^[0-9a-f]{24}$/);
  assert.ok(!Number.isNaN(Date.parse(createdAt)));
  assert.deepStrictEqual(rest, {
    name: 'Buds Thử', brand: 'Hãng Thử', group: 'tai_nghe', builtIn: false, passageCount: 2,
    sourceUrl: 'https://hang.example/buds', aliases: ['Buds T', 'BT'], notToConfuse: ['Buds Thử Lite'], text: TEXT,
    passages: [
      { id: '#001', section: 'Pin', text: 'Thời gian nghe nhạc: Đến 7 giờ (tắt ANC)', notes: ['Kết quả đo trong phòng thí nghiệm.'] },
      { id: '#002', section: '', text: 'Kháng nước IP57', notes: [] },
    ],
  });
  assert.strictEqual(String(store.get(id).userId), USER_A, 'owner comes from the session, not from the body');

  const second = expectStatus(await a('POST', '/spec-products', { name: 'Điện thoại Thử', group: 'dien_thoai', text: TEXT }), 201).data.item;
  assert.deepStrictEqual([second.brand, second.sourceUrl, second.aliases, second.notToConfuse], ['', '', [], []]);

  const { items } = expectStatus(await a('GET', '/spec-products'), 200).data;
  assert.deepStrictEqual(items.map(item => item.id), [SAMPLE_ID, second.id, id], 'built-in first, then newest first');
  assert.deepStrictEqual(Object.keys(items[1]).sort(), Object.keys(items[0]).sort(), 'both kinds share one item shape');
  assert.deepStrictEqual(expectStatus(await a('GET', `/spec-products/${id}`), 200).data.item, created);

  // Danh sách ở trang Kiểm chứng
  const picker = expectStatus(await a('GET', '/contents/spec-products'), 200).data.items;
  assert.deepStrictEqual(picker, [
    { id: SAMPLE_ID, name: 'Galaxy Buds3 Pro', group: 'tai_nghe', brand: 'Samsung' },
    { id: second.id, name: 'Điện thoại Thử', group: 'dien_thoai', brand: '' },
    { id, name: 'Buds Thử', group: 'tai_nghe', brand: 'Hãng Thử' },
  ]);
  ok('create, list, detail, verify-page list');
}

async function testOwnership(a, b) {
  const { id } = expectStatus(await b('POST', '/spec-products', product({ name: 'Của B' })), 201).data.item;
  const before = structuredClone(store.get(id));

  assert.deepStrictEqual((await a('GET', '/spec-products')).body.data.items.map(item => item.id), [SAMPLE_ID]);
  assert.deepStrictEqual((await a('GET', '/contents/spec-products')).body.data.items.map(item => item.id), [SAMPLE_ID]);
  expectStatus(await a('GET', `/spec-products/${id}`), 404);
  expectStatus(await a('PUT', `/spec-products/${id}`, { name: 'A sửa', text: `${TEXT} thêm` }), 404);
  expectStatus(await a('DELETE', `/spec-products/${id}`), 404);
  assert.deepStrictEqual(store.get(id), before, 'product of B must stay unchanged');
  assert.ok(takeRequests().filter(request => request.path === '/san-pham/xem-truoc').length === 1, 'only B saved a document');

  const error = await expectError(specVerificationService.verifyText(USER_A, 'pin 7 giờ', id), 422);
  assert.strictEqual(error.message, 'Sản phẩm không có trong danh sách');
  assert.deepStrictEqual(takeRequests(), [], 'must not send the product of B to the verifier');

  expectStatus(await a('POST', '/spec-products', product({ name: 'Của B' })), 201); // tên chỉ cần khác trong cùng một người
  ok('user A cannot see, edit, delete or use the product of user B');
}

async function testDuplicateNames(a) {
  const first = expectStatus(await a('POST', '/spec-products', product({ name: 'Buds Thử' })), 201).data.item;
  const other = expectStatus(await a('POST', '/spec-products', product({ name: 'Buds Khác' })), 201).data.item;

  takeRequests();
  expectStatus(await a('POST', '/spec-products', product({ name: ' BUDS  thử'.normalize('NFD') })), 409, 'name');
  expectStatus(await a('PUT', `/spec-products/${other.id}`, { name: 'buds thử' }), 409, 'name');
  assert.deepStrictEqual(takeRequests(), [], 'duplicate names are caught before calling the verifier');
  assert.strictEqual(expectStatus(await a('PUT', `/spec-products/${first.id}`, { name: 'BUDS Thử' }), 200).data.item.name, 'BUDS Thử');

  // Đổi tên xong thì tên mới bị giữ, tên cũ dùng lại được
  expectStatus(await a('PUT', `/spec-products/${other.id}`, { name: 'Buds Đã Đổi' }), 200);
  expectStatus(await a('POST', '/spec-products', product({ name: 'buds đã đổi' })), 409, 'name');
  expectStatus(await a('POST', '/spec-products', product({ name: 'Buds Khác' })), 201);

  // Hai yêu cầu cùng lúc: MongoDB báo trùng khóa khi ghi
  duplicateKeyOnSave = true;
  expectStatus(await a('POST', '/spec-products', product({ name: 'Buds Mới' })), 409, 'name');
  expectStatus(await a('PUT', `/spec-products/${other.id}`, { name: 'Buds Mới' }), 409, 'name');
  duplicateKeyOnSave = false;
  assert.ok(SpecProduct.schema.indexes().some(([keys, options]) => (
    options.unique && JSON.stringify(keys) === JSON.stringify({ userId: 1, nameKey: 1 })
  )), 'the database must enforce unique names per user');
  ok('duplicate name -> 409');
}

async function testUpdateAndDelete(a) {
  const original = expectStatus(await a('POST', '/spec-products', product({ aliases: ['BT'] })), 201).data.item;
  const path = `/spec-products/${original.id}`;
  takeRequests();

  // Chỉ trường được gửi mới đổi; gửi lại văn bản cũ thì không phải chia đoạn lại
  const renamed = expectStatus(await a('PUT', path, { name: 'Buds Đổi Tên', text: TEXT }), 200).data.item;
  assert.deepStrictEqual(renamed, { ...original, name: 'Buds Đổi Tên' });
  assert.deepStrictEqual(takeRequests(), []);
  const cleared = expectStatus(await a('PUT', path, { brand: '', aliases: [], group: 'dong_ho' }), 200).data.item;
  assert.deepStrictEqual(cleared, { ...renamed, brand: '', aliases: [], group: 'dong_ho' });

  // Đổi văn bản thì đoạn và số đoạn đổi theo, dùng nhóm đang có
  const newText = `${TEXT}\n\nĐộ sáng 2000 nit`;
  preview = { doan: [{ muc: 'Màn hình', noi_dung: 'Độ sáng 2000 nit', chu_thich: [] }], thong_so: [], canh_bao: [] };
  const rewritten = expectStatus(await a('PUT', path, { text: newText }), 200).data.item;
  assert.deepStrictEqual(rewritten, {
    ...cleared, text: newText, passageCount: 1, passages: [{ id: '#001', section: 'Màn hình', text: 'Độ sáng 2000 nit', notes: [] }],
  });
  assert.deepStrictEqual(takeRequests(), [{ method: 'POST', path: '/san-pham/xem-truoc', body: { nhom: 'dong_ho', van_ban: newText } }]);

  expectStatus(await a('PUT', path, {}), 400);
  expectStatus(await a('PUT', path, { passages: [], passageCount: 99 }), 400);
  assert.strictEqual(expectStatus(await a('DELETE', path), 200).data, null);
  expectStatus(await a('GET', path), 404);
  expectStatus(await a('DELETE', path), 404);
  expectStatus(await a('PUT', path, { name: 'Đã xóa' }), 404);
  ok('update only sent fields, delete');
}

async function testServiceOff(a) {
  const mine = expectStatus(await a('POST', '/spec-products', product()), 201).data.item;
  const path = `/spec-products/${mine.id}`;
  serviceOn = false;

  const list = expectStatus(await a('GET', '/spec-products'), 200).data;
  assert.strictEqual(list.builtInAvailable, false);
  assert.deepStrictEqual(list.items.map(item => item.id), [mine.id]);
  assert.strictEqual(list.groups.length, 3);

  expectStatus(await a('GET', path), 200);
  expectStatus(await a('PUT', path, { brand: 'Hãng Khác' }), 200);
  expectStatus(await a('GET', `/spec-products/${SAMPLE_ID}`), 503);
  expectStatus(await a('GET', '/contents/spec-products'), 503);
  expectStatus(await a('POST', '/spec-products/preview', { group: 'tai_nghe', text: TEXT }), 503);
  expectStatus(await a('POST', '/spec-products', product({ name: 'Không lưu' })), 503);
  expectStatus(await a('PUT', path, { name: 'Không đổi', text: `${TEXT} mới` }), 503);
  assert.strictEqual(store.size, 1, 'a product without passages must not be saved');
  assert.deepStrictEqual([store.get(mine.id).name, store.get(mine.id).text], ['Buds Thử', TEXT]);

  serviceOn = true;
  const { callVerifier } = specVerificationService;
  specVerificationService.callVerifier = async () => ({ khong: 'phải danh sách' });
  assert.strictEqual((await a('GET', '/spec-products')).body.data.builtInAvailable, false);
  expectStatus(await a('POST', '/spec-products', product({ name: 'Không lưu' })), 502);

  // Dịch vụ treo: danh sách trả lời sau 10 giây thay vì chờ hết 3 phút (đẩy nhanh đồng hồ của bước chờ này)
  const realSetTimeout = global.setTimeout;
  specVerificationService.callVerifier = () => new Promise(() => {});
  global.setTimeout = (callback, ms, ...args) => realSetTimeout(callback, ms === 10000 ? 5 : ms, ...args);
  try {
    assert.strictEqual((await specProductService.listItems(USER_A)).builtInAvailable, false);
  } finally {
    global.setTimeout = realSetTimeout;
    specVerificationService.callVerifier = callVerifier;
  }
  ok('service off: own products still listed, nothing saved without passages');
}

async function testValidation(a) {
  const cases = [
    [{ name: undefined }, 'name'], [{ name: 'A' }, 'name'], [{ name: 'x'.repeat(121) }, 'name'], [{ name: '---' }, 'name'],
    [{ brand: 'x'.repeat(61) }, 'brand'],
    [{ group: undefined }, 'group'], [{ group: 'may_tinh' }, 'group'],
    [{ text: undefined }, 'text'], [{ text: 'x'.repeat(49) }, 'text'], [{ text: `${'x'.repeat(49)}${' '.repeat(20)}` }, 'text'],
    [{ text: 'x'.repeat(200001) }, 'text'],
    [{ sourceUrl: 'javascript:alert(1)' }, 'sourceUrl'], [{ sourceUrl: 'hang.example/buds' }, 'sourceUrl'], [{ sourceUrl: 'https://' }, 'sourceUrl'],
    [{ aliases: Array.from({ length: 21 }, (_, i) => `Tên ${i}`) }, 'aliases'], [{ aliases: 'Buds' }, 'aliases'],
    [{ notToConfuse: Array.from({ length: 21 }, (_, i) => `Tên ${i}`) }, 'notToConfuse'], [{ notToConfuse: ['x'.repeat(121)] }, 'notToConfuse.0'],
  ];
  for (const [overrides, field] of cases) {
    const { errors } = expectStatus(await a('POST', '/spec-products', product(overrides)), 400, field);
    assert.ok(!/must|required|fails/.test(errors[0].message), `message must be Vietnamese: ${errors[0].message}`);
  }
  expectStatus(await a('POST', '/spec-products/preview', { group: 'tai_nghe', text: 'ngắn' }), 400, 'text');
  expectStatus(await a('PUT', `/spec-products/${CONTENT_ID}`, { sourceUrl: 'ftp://hang.example' }), 400, 'sourceUrl');
  assert.deepStrictEqual([takeRequests(), store.size], [[], 0]);

  // Đúng mép giới hạn: chữ có dấu dài nhất vẫn nằm trong 1 MB của Express
  expectStatus(await a('POST', '/spec-products', product({ name: 'x'.repeat(120), text: 'ế'.repeat(200000) })), 201);
  expectStatus(await a('POST', '/spec-products', product({
    name: 'S9', sourceUrl: '', aliases: Array.from({ length: 20 }, (_, i) => `Tên ${i}`).concat('', ' '),
  })), 201);
  ok('validation');
}

async function testDocumentLimits(a) {
  preview = { doan: [], thong_so: [], canh_bao: ['Không đọc được nội dung nào.'] };
  const empty = expectStatus(await a('POST', '/spec-products', product()), 400, 'text');
  assert.strictEqual(empty.message, 'Không đọc được nội dung nào.');

  const passage = { muc: '', noi_dung: 'x', chu_thich: [] };
  preview = { doan: Array(3001).fill(passage), thong_so: [], canh_bao: [] };
  expectStatus(await a('POST', '/spec-products', product()), 400, 'text');
  assert.strictEqual(store.size, 0);

  // Tên mục dài quá 500 ký tự sẽ bị dịch vụ từ chối khi kiểm chứng, nên cắt lúc lưu
  preview = { doan: [{ ...passage, muc: '😀'.repeat(600) }], thong_so: [], canh_bao: [] };
  const { id } = expectStatus(await a('POST', '/spec-products', product()), 201).data.item;
  const { san_pham: sent } = await specProductService.toVerifierProduct(USER_A, id);
  assert.strictEqual(sent.doan[0].muc, '😀'.repeat(500));

  preview = DEFAULT_PREVIEW;
  for (let i = store.size; i < 100; i += 1) {
    save({ ...product({ name: `Sản phẩm ${i}` }), userId: USER_A, nameKey: `sản phẩm ${i}`, passages: [{ text: 'x' }], passageCount: 1 });
  }
  takeRequests();
  expectStatus(await a('POST', '/spec-products', product({ name: 'Thứ 101' })), 422);
  assert.deepStrictEqual(takeRequests(), []);
  assert.strictEqual(store.size, 100);
  ok('document and product limits');
}

async function testVerify(a) {
  assert.deepStrictEqual(await specProductService.toVerifierProduct(USER_A, SAMPLE_ID), { ma_mau: SAMPLE_ID });
  await expectError(specProductService.toVerifierProduct(USER_A, String(new mongoose.Types.ObjectId())), 422);

  const { id } = expectStatus(await a('POST', '/spec-products', product({ aliases: ['BT'], notToConfuse: ['Buds Lite'] })), 201).data.item;
  const expected = {
    san_pham: {
      ten: 'Buds Thử',
      hang: 'Hãng Thử',
      nhom: 'tai_nghe',
      bi_danh: ['BT'],
      khong_nham_voi: ['Buds Lite'],
      doan: DEFAULT_PREVIEW.doan,
    },
  };
  assert.deepStrictEqual(await specProductService.toVerifierProduct(USER_A, id), expected);

  // Đi hết đường của cả hai API kiểm chứng
  takeRequests();
  assert.strictEqual((await specVerificationService.verifyText(USER_A, 'Pin 7 giờ', id)).productId, id);
  await specVerificationService.verifyText(USER_A, 'Pin 7 giờ', SAMPLE_ID);
  const sent = takeRequests().map(({ path, body: { van_ban: _text, ...rest } }) => ({ path, rest }));
  assert.deepStrictEqual(sent, [{ path: '/kiem-chung', rest: expected }, { path: '/kiem-chung', rest: { ma_mau: SAMPLE_ID } }]);
  ok('toVerifierProduct: { ma_mau } and { san_pham }');
}

async function run() {
  process.env.SPEC_VERIFIER_URL = VERIFIER;
  // Lỗi 5xx và "mẫu có sẵn không tải được" là chủ ý trong test, không in ra cho đỡ rối.
  console.error = () => {};
  console.warn = () => {};

  await withApi(async (a, b) => {
    for (const test of [
      testBuiltIn, testPreview, testCreateAndList, testOwnership, testDuplicateNames,
      testUpdateAndDelete, testServiceOff, testValidation, testDocumentLimits, testVerify,
    ]) {
      reset();
      await test(a, b);
    }
  });
}

run()
  .then(() => {
    process.stdout.write('spec product regression suite passed\n');
  })
  .catch((error) => {
    process.stderr.write(`${error.stack || error.message}\n`);
    process.exit(1);
  });
