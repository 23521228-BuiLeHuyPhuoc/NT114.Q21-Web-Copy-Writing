const express = require('express');

const specVerificationController = require('../../controllers/user/specVerificationController');
const { protect } = require('../../middlewares/auth/authMiddleware');
const validate = require('../../middlewares/validation/validate');
const { verifyTextSchema } = require('../../validations/specVerificationValidation');

// Kiểm chứng văn bản tự nhập, không cần lưu thành bài.
const router = express.Router();

router.use(protect('user'));

router.post('/', validate(verifyTextSchema), specVerificationController.verifyText);

module.exports = router;
