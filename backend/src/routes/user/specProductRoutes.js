const express = require('express');

const { protect } = require('../../middlewares/auth/authMiddleware');

// Kho sản phẩm dùng để đối chiếu khi kiểm chứng.
const router = express.Router();

router.use(protect('user'));

module.exports = router;
