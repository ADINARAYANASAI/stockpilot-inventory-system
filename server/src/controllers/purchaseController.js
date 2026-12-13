const purchaseService = require('../services/purchaseService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listPurchases = asyncHandler(async (req, res) => {
  const result = await purchaseService.listPurchases(req.query);
  return ApiResponse.success(
    res,
    200,
    'Purchases fetched successfully',
    result.items,
    result.pagination
  );
});

const getPurchaseById = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.getPurchaseById(req.params.id);
  return ApiResponse.success(res, 200, 'Purchase order fetched successfully', purchase);
});

const createPurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.createPurchase(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Purchase order recorded successfully', purchase);
});

module.exports = {
  listPurchases,
  getPurchaseById,
  createPurchase,
};
