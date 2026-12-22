const specProductService = require('../../services/specProductService');
const asyncHandler = require('../../utils/asyncHandler');

const listItems = asyncHandler(async (req, res) => {
  const data = await specProductService.listItems(req.user._id);

  return res.status(200).json({
    success: true,
    message: 'OK',
    data,
  });
});

const getItem = asyncHandler(async (req, res) => {
  const item = await specProductService.getItem(req.user._id, req.params.id);

  return res.status(200).json({
    success: true,
    message: 'OK',
    data: { item },
  });
});

const previewText = asyncHandler(async (req, res) => {
  const data = await specProductService.previewText(req.body.group, req.body.text);

  return res.status(200).json({
    success: true,
    message: 'OK',
    data,
  });
});

const createItem = asyncHandler(async (req, res) => {
  const item = await specProductService.createItem(req.user._id, req.body);

  return res.status(201).json({
    success: true,
    message: 'Spec product created',
    data: { item },
  });
});

const updateItem = asyncHandler(async (req, res) => {
  const item = await specProductService.updateItem(req.user._id, req.params.id, req.body);

  return res.status(200).json({
    success: true,
    message: 'Spec product updated',
    data: { item },
  });
});

const deleteItem = asyncHandler(async (req, res) => {
  await specProductService.deleteItem(req.user._id, req.params.id);

  return res.status(200).json({
    success: true,
    message: 'Spec product deleted',
    data: null,
  });
});

module.exports = {
  createItem,
  deleteItem,
  getItem,
  listItems,
  previewText,
  updateItem,
};
