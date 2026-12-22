const contentService = require('../../services/contentService');
const specVerificationService = require('../../services/specVerificationService');
const asyncHandler = require('../../utils/asyncHandler');

const verifyText = asyncHandler(async (req, res) => {
  const specVerification = await specVerificationService.verifyText(
    req.user._id,
    req.body.text,
    req.body.productId,
  );

  return res.status(200).json({
    success: true,
    message: 'Specs verified',
    data: { specVerification: contentService.serializeSpecVerification(specVerification) },
  });
});

module.exports = {
  verifyText,
};
