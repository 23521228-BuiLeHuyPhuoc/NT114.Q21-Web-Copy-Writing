const Joi = require('joi');

// Chặn thân quá lớn trước khi bỏ thẻ HTML. Giới hạn 20.000 ký tự tính trên phần chữ, do service kiểm.
const MAX_RAW_TEXT_LENGTH = 200000;

const verifyTextSchema = Joi.object({
  // Cho qua chuỗi rỗng để service trả một câu dễ hiểu, giống trường hợp chỉ có thẻ HTML.
  text: Joi.string().allow('').max(MAX_RAW_TEXT_LENGTH).required()
    .messages({
      'any.required': 'Hãy nhập đoạn văn bản cần kiểm chứng',
      'string.base': 'Văn bản cần kiểm chứng phải là chữ',
      'string.max': 'Văn bản quá dài, tối đa 20.000 ký tự',
    }),
  productId: Joi.string().trim().min(1).max(120).required()
    .messages({
      'any.required': 'Hãy chọn sản phẩm để đối chiếu',
      'string.empty': 'Hãy chọn sản phẩm để đối chiếu',
    }),
});

module.exports = {
  MAX_RAW_TEXT_LENGTH,
  verifyTextSchema,
};
