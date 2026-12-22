const SpecProduct = require('../models/SpecProduct');
const createError = require('../utils/createError');
const specVerificationService = require('./specVerificationService');

// Sản phẩm dùng để đối chiếu: 12 mẫu có sẵn của dịch vụ kiểm chứng, cộng sản phẩm người dùng tự thêm.

const { PRODUCT_GROUPS } = SpecProduct;
const MAX_PRODUCTS_PER_USER = 100;
const MAX_PASSAGES = 3000; // giới hạn của dịch vụ cho một sản phẩm
const MAX_SECTION_LENGTH = 500; // giới hạn `muc` của dịch vụ
const BUILT_IN_LIST_TIMEOUT_MS = 10000; // dịch vụ treo thì vẫn hiện sản phẩm của người dùng, không bắt chờ 3 phút

// Id của sản phẩm tự thêm là ObjectId; mã của mẫu có sẵn có dạng "tn-samsung-buds3pro".
function isUserProductId(id) {
  return /^[0-9a-f]{24}$/i.test(String(id));
}

function toNameKey(name) {
  return name.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
}

function invalidField(field, message) {
  return createError(400, message, [{ field, message }]);
}

function duplicateNameError(name) {
  const message = `Bạn đã có sản phẩm tên "${name}", hãy đặt tên khác`;
  return createError(409, message, [{ field: 'name', message }]);
}

function builtInReadOnlyError() {
  return createError(403, 'Sản phẩm có sẵn chỉ xem được, không sửa hay xóa được');
}

// --- Đổi dạng dữ liệu ---

// Đánh số giống phần đuôi mã đoạn mà dịch vụ trả về khi kiểm chứng ("them-…#003").
function serializePassages(passages) {
  return passages.map((passage, index) => ({
    id: `#${String(index + 1).padStart(3, '0')}`,
    section: passage.section || '',
    text: passage.text,
    notes: [...(passage.notes || [])],
  }));
}

function serializeItem(product) {
  return {
    id: String(product._id),
    name: product.name,
    brand: product.brand || '',
    group: product.group,
    builtIn: false,
    passageCount: product.passageCount,
    sourceUrl: product.sourceUrl || '',
    createdAt: product.createdAt || null,
  };
}

function serializeDetail(product) {
  return {
    ...serializeItem(product),
    aliases: [...(product.aliases || [])],
    notToConfuse: [...(product.notToConfuse || [])],
    text: product.text,
    passages: serializePassages(product.passages || []),
  };
}

function serializeBuiltInItem(sample) {
  return {
    id: sample.ma_mau,
    name: sample.ten,
    brand: sample.hang || '',
    group: sample.nhom,
    builtIn: true,
    passageCount: sample.so_doan || 0,
    sourceUrl: sample.url || '',
    createdAt: null,
  };
}

function serializeBuiltInDetail(sample) {
  const passages = (sample.doan || []).map(passage => ({
    id: passage.ma_doan || '',
    section: passage.muc || '',
    text: passage.noi_dung || '',
    notes: passage.chu_thich || [],
  }));

  return {
    ...serializeBuiltInItem(sample),
    aliases: sample.bi_danh || [],
    notToConfuse: sample.khong_nham_voi || [],
    text: passages.map(passage => passage.text).join('\n\n'),
    passages,
  };
}

// --- Gọi dịch vụ kiểm chứng ---

// Trả null khi dịch vụ tắt, lỗi hoặc quá lâu.
async function loadBuiltInItems() {
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(
      () => reject(createError(504, 'Dịch vụ kiểm chứng thông số trả lời quá lâu')),
      BUILT_IN_LIST_TIMEOUT_MS,
    );
  });

  try {
    const samples = await Promise.race([specVerificationService.callVerifier('/san-pham'), timeout]);
    if (!Array.isArray(samples)) {
      throw createError(502, 'Dịch vụ kiểm chứng thông số trả dữ liệu không hợp lệ');
    }
    return samples.map(serializeBuiltInItem);
  } catch (error) {
    console.warn('Built-in spec products unavailable', { statusCode: error.statusCode, message: error.message });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Chia đoạn là việc của dịch vụ, để sản phẩm tự thêm được chia giống 12 mẫu có sẵn.
async function analyzeText(group, text) {
  const data = await specVerificationService.callVerifier('/san-pham/xem-truoc', {
    method: 'POST',
    body: { nhom: group, van_ban: text },
  });
  if (!data || !Array.isArray(data.doan)) {
    throw createError(502, 'Dịch vụ kiểm chứng thông số trả dữ liệu không hợp lệ');
  }

  return {
    passages: data.doan.map(passage => ({
      // Cắt theo ký tự thật, không cắt đôi một biểu tượng cảm xúc.
      section: Array.from(passage.muc || '').slice(0, MAX_SECTION_LENGTH).join(''),
      text: passage.noi_dung,
      notes: passage.chu_thich || [],
    })),
    detectedSpecs: (data.thong_so || []).map(spec => ({
      attribute: spec.thuoc_tinh,
      label: spec.ten,
      sample: spec.vi_du,
    })),
    warnings: data.canh_bao || [],
  };
}

async function splitForSaving(group, text) {
  const { passages, warnings } = await analyzeText(group, text);
  if (passages.length === 0) {
    throw invalidField('text', warnings[0] || 'Không đọc được nội dung nào, hãy dán lại phần chữ trên trang của hãng');
  }
  if (passages.length > MAX_PASSAGES) {
    throw invalidField(
      'text',
      `Nội dung có ${passages.length.toLocaleString('vi-VN')} đoạn, tối đa là ${MAX_PASSAGES.toLocaleString('vi-VN')}. Hãy bỏ bớt phần không nói về thông số`,
    );
  }
  return { text, passages, passageCount: passages.length };
}

// --- Trang Sản phẩm đối chiếu ---

function findUserItems(userId) {
  return SpecProduct.find({ userId }).select('-text -passages').sort({ createdAt: -1 }).lean();
}

async function listItems(userId) {
  const [builtIn, own] = await Promise.all([loadBuiltInItems(), findUserItems(userId)]);

  return {
    items: [...(builtIn || []), ...own.map(serializeItem)],
    groups: PRODUCT_GROUPS,
    builtInAvailable: builtIn !== null,
  };
}

async function getItem(userId, id) {
  if (isUserProductId(id)) {
    const product = await SpecProduct.findOne({ _id: id, userId }).lean();
    if (!product) {
      throw createError(404, 'Không tìm thấy sản phẩm');
    }
    return serializeDetail(product);
  }

  // Id được ghép vào đường dẫn của dịch vụ, nên chỉ nhận đúng dạng mã mẫu.
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/i.test(id)) {
    throw createError(404, 'Không tìm thấy sản phẩm');
  }
  try {
    return serializeBuiltInDetail(await specVerificationService.callVerifier(`/san-pham/${id}`));
  } catch (error) {
    if (error.verifierStatus === 404) {
      throw createError(404, 'Không tìm thấy sản phẩm');
    }
    throw error;
  }
}

async function previewText(group, text) {
  const { passages, detectedSpecs, warnings } = await analyzeText(group, text);

  return {
    passages: serializePassages(passages),
    passageCount: passages.length,
    detectedSpecs,
    warnings,
  };
}

async function ensureNameAvailable(userId, name, exceptId) {
  const filter = { userId, nameKey: toNameKey(name) };
  if (exceptId) filter._id = { $ne: exceptId };
  if (await SpecProduct.exists(filter)) {
    throw duplicateNameError(name);
  }
}

// Hai yêu cầu cùng lúc có thể cùng qua bước kiểm tên ở trên; chỉ mục duy nhất của MongoDB chặn yêu cầu đến sau.
function rethrowSaveError(error, name) {
  throw error?.code === 11000 ? duplicateNameError(name) : error;
}

async function createItem(userId, input) {
  if (await SpecProduct.countDocuments({ userId }) >= MAX_PRODUCTS_PER_USER) {
    throw createError(422, `Bạn đã có ${MAX_PRODUCTS_PER_USER} sản phẩm, hãy xóa bớt trước khi thêm mới`);
  }
  await ensureNameAvailable(userId, input.name);

  const document = await splitForSaving(input.group, input.text);
  try {
    const product = await SpecProduct.create({
      userId,
      name: input.name,
      nameKey: toNameKey(input.name),
      brand: input.brand,
      group: input.group,
      sourceUrl: input.sourceUrl,
      aliases: input.aliases,
      notToConfuse: input.notToConfuse,
      ...document,
    });
    return serializeDetail(product);
  } catch (error) {
    return rethrowSaveError(error, input.name);
  }
}

async function updateItem(userId, id, input) {
  if (!isUserProductId(id)) {
    throw builtInReadOnlyError();
  }
  const current = await SpecProduct.findOne({ _id: id, userId }).select('group text').lean();
  if (!current) {
    throw createError(404, 'Không tìm thấy sản phẩm');
  }

  const changes = { ...input };
  if (input.name !== undefined) {
    await ensureNameAvailable(userId, input.name, id);
    changes.nameKey = toNameKey(input.name);
  }
  // Văn bản không đổi thì giữ các đoạn đang có: sửa tên hay hãng vẫn được khi dịch vụ đang tắt.
  if (input.text !== undefined && input.text !== current.text) {
    Object.assign(changes, await splitForSaving(input.group || current.group, input.text));
  }

  let product;
  try {
    product = await SpecProduct.findOneAndUpdate(
      { _id: id, userId },
      { $set: changes },
      { new: true, runValidators: true },
    ).lean();
  } catch (error) {
    return rethrowSaveError(error, input.name);
  }
  if (!product) {
    throw createError(404, 'Không tìm thấy sản phẩm');
  }
  return serializeDetail(product);
}

async function deleteItem(userId, id) {
  if (!isUserProductId(id)) {
    throw builtInReadOnlyError();
  }
  const { deletedCount } = await SpecProduct.deleteOne({ _id: id, userId });
  if (!deletedCount) {
    throw createError(404, 'Không tìm thấy sản phẩm');
  }
}

// --- Trang Kiểm chứng ---

// Dịch vụ tắt thì báo lỗi như trước: trang Kiểm chứng không kiểm được gì khi thiếu dịch vụ.
async function listProducts(userId) {
  const [samples, own] = await Promise.all([
    specVerificationService.listProductSamples(),
    findUserItems(userId),
  ]);

  return [
    ...samples,
    ...own.map(product => ({
      id: String(product._id),
      name: product.name,
      group: product.group,
      brand: product.brand || '',
    })),
  ];
}

// Phần thân gửi dịch vụ kiểm chứng để chỉ sản phẩm: { ma_mau } với mẫu có sẵn, { san_pham } với sản phẩm tự thêm.
async function toVerifierProduct(userId, productId) {
  if (!isUserProductId(productId)) {
    return { ma_mau: productId };
  }

  const product = await SpecProduct.findOne({ _id: productId, userId }).select('-text').lean();
  if (!product) {
    throw createError(422, 'Sản phẩm không có trong danh sách');
  }

  return {
    san_pham: {
      ten: product.name,
      hang: product.brand || '',
      nhom: product.group,
      bi_danh: product.aliases || [],
      khong_nham_voi: product.notToConfuse || [],
      doan: product.passages.map(passage => ({
        muc: passage.section || '',
        noi_dung: passage.text,
        chu_thich: passage.notes || [],
      })),
    },
  };
}

module.exports = {
  MAX_PASSAGES,
  MAX_PRODUCTS_PER_USER,
  createItem,
  deleteItem,
  getItem,
  listItems,
  listProducts,
  previewText,
  toVerifierProduct,
  updateItem,
};
