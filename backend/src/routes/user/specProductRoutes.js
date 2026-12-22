const express = require('express');

const specProductController = require('../../controllers/user/specProductController');
const { protect } = require('../../middlewares/auth/authMiddleware');
const validate = require('../../middlewares/validation/validate');
const {
  createSpecProductSchema,
  paramsWithId,
  previewSchema,
  updateSpecProductSchema,
} = require('../../validations/specProductValidation');

// Kho sản phẩm dùng để đối chiếu khi kiểm chứng.
const router = express.Router();

router.use(protect('user'));

router.get('/', specProductController.listItems);
router.post('/preview', validate(previewSchema), specProductController.previewText);
router.post('/', validate(createSpecProductSchema), specProductController.createItem);
router.get('/:id', validate(paramsWithId, 'params'), specProductController.getItem);
router.put('/:id', validate({ params: paramsWithId, body: updateSpecProductSchema }), specProductController.updateItem);
router.delete('/:id', validate(paramsWithId, 'params'), specProductController.deleteItem);

module.exports = router;
