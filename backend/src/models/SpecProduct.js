const mongoose = require('mongoose');

const PRODUCT_GROUPS = [
  { id: 'dien_thoai', name: 'Điện thoại' },
  { id: 'tai_nghe', name: 'Tai nghe' },
  { id: 'dong_ho', name: 'Đồng hồ' },
];

// Một đoạn tài liệu do dịch vụ kiểm chứng chia ra từ văn bản gốc.
const passageSchema = new mongoose.Schema(
  {
    section: { type: String, default: '' },
    text: { type: String, required: true },
    notes: { type: [String], default: [] },
  },
  { _id: false },
);

// Sản phẩm người dùng tự thêm để đối chiếu. 12 sản phẩm có sẵn nằm ở dịch vụ kiểm chứng, không lưu ở đây.
const specProductSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AccountUser',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    // Tên đã đổi về chữ thường, dùng để bắt trùng tên trong cùng một người dùng.
    nameKey: {
      type: String,
      required: true,
    },
    brand: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    group: {
      type: String,
      enum: PRODUCT_GROUPS.map(group => group.id),
      required: true,
    },
    sourceUrl: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    aliases: { type: [String], default: [] },
    notToConfuse: { type: [String], default: [] },
    text: {
      type: String,
      required: true,
    },
    passages: { type: [passageSchema], default: [] },
    passageCount: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { timestamps: true },
);

specProductSchema.index({ userId: 1, nameKey: 1 }, { unique: true });
specProductSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('SpecProduct', specProductSchema);
module.exports.PRODUCT_GROUPS = PRODUCT_GROUPS;
