const Joi = require('joi');

const { PRODUCT_GROUPS } = require('../models/SpecProduct');

const MIN_TEXT_LENGTH = 50;
const MAX_TEXT_LENGTH = 200000; // bằng giới hạn van_ban của dịch vụ
const MAX_NAMES = 20;

// Gộp khoảng trắng và đưa về NFC để hai tên nhìn giống nhau thì so ra cũng giống nhau.
const cleanString = () => Joi.string().normalize('NFC').replace(/\s+/g, ' ').trim();

const name = cleanString().min(2).max(120).pattern(/[\p{L}\p{N}]/u)
  .messages({
    'any.required': 'Hãy nhập tên sản phẩm',
    'string.base': 'Tên sản phẩm phải là chữ',
    'string.empty': 'Hãy nhập tên sản phẩm',
    'string.min': 'Tên sản phẩm cần ít nhất 2 ký tự',
    'string.max': 'Tên sản phẩm tối đa 120 ký tự',
    'string.pattern.base': 'Tên sản phẩm phải có chữ hoặc số',
  });

const brand = cleanString().allow('').max(60)
  .messages({
    'string.base': 'Tên hãng phải là chữ',
    'string.max': 'Tên hãng tối đa 60 ký tự',
  });

const group = Joi.string().valid(...PRODUCT_GROUPS.map(item => item.id))
  .messages({
    'any.required': 'Hãy chọn nhóm sản phẩm',
    'any.only': 'Nhóm sản phẩm phải là điện thoại, tai nghe hoặc đồng hồ',
  });

const sourceUrl = Joi.string().trim().allow('').max(2000).pattern(/^https?:\/\/[^\s/]\S*$/i)
  .messages({
    'string.base': 'Link trang của hãng phải là chữ',
    'string.max': 'Link trang của hãng quá dài, tối đa 2.000 ký tự',
    'string.pattern.base': 'Link trang của hãng phải bắt đầu bằng http:// hoặc https://',
  });

// Bỏ dòng trống và tên trùng trước khi đếm, vì form có thể gửi kèm ô chưa điền.
function cleanNames(values, helpers) {
  const byKey = new Map();
  values.filter(Boolean).forEach((value) => {
    const key = value.toLowerCase();
    if (!byKey.has(key)) byKey.set(key, value);
  });
  return byKey.size > MAX_NAMES ? helpers.error('array.max') : [...byKey.values()];
}

const names = label => Joi.array()
  .items(cleanString().allow('').max(120).messages({
    'string.base': `${label}: mỗi mục phải là chữ`,
    'string.max': `${label}: mỗi mục tối đa 120 ký tự`,
  }))
  .custom(cleanNames)
  .messages({
    'array.base': `${label} phải là một danh sách`,
    'array.max': `${label}: tối đa ${MAX_NAMES} mục`,
  });

const text = Joi.string().trim().min(MIN_TEXT_LENGTH).max(MAX_TEXT_LENGTH)
  .messages({
    'any.required': 'Hãy dán nội dung trang thông số của hãng',
    'string.base': 'Nội dung trang của hãng phải là chữ',
    'string.empty': 'Hãy dán nội dung trang thông số của hãng',
    'string.min': `Nội dung quá ngắn, cần ít nhất ${MIN_TEXT_LENGTH} ký tự`,
    'string.max': 'Nội dung quá dài, tối đa 200.000 ký tự',
  });

const fields = {
  name,
  brand,
  group,
  sourceUrl,
  aliases: names('Tên gọi khác'),
  notToConfuse: names('Tên dễ nhầm'),
  text,
};

const paramsWithId = Joi.object({
  id: Joi.string().trim().max(120).required(),
});

const previewSchema = Joi.object({
  group: group.required(),
  text: text.required(),
});

const createSpecProductSchema = Joi.object({
  ...fields,
  name: name.required(),
  brand: brand.default(''),
  group: group.required(),
  sourceUrl: sourceUrl.default(''),
  aliases: fields.aliases.default([]),
  notToConfuse: fields.notToConfuse.default([]),
  text: text.required(),
});

const updateSpecProductSchema = Joi.object(fields).min(1)
  .messages({ 'object.min': 'Chưa có thay đổi nào để lưu' });

module.exports = {
  createSpecProductSchema,
  paramsWithId,
  previewSchema,
  updateSpecProductSchema,
};
