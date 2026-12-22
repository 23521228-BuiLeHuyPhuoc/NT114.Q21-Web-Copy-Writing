const express = require('express');

const { protect } = require('../../middlewares/auth/authMiddleware');

// Kiểm chứng văn bản tự nhập, không cần lưu thành bài.
const router = express.Router();

router.use(protect('user'));

module.exports = router;
