const specVerificationService = require('./specVerificationService');

// Sản phẩm dùng để đối chiếu: 12 mẫu có sẵn của dịch vụ kiểm chứng, cộng sản phẩm người dùng tự thêm.

async function listProducts(_userId) {
  return specVerificationService.listProductSamples();
}

// Phần thân gửi dịch vụ kiểm chứng để chỉ sản phẩm: { ma_mau } với mẫu có sẵn, { san_pham } với sản phẩm tự thêm.
async function toVerifierProduct(_userId, productId) {
  return { ma_mau: productId };
}

module.exports = {
  listProducts,
  toVerifierProduct,
};
