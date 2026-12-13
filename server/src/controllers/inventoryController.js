const inventoryService = require('../services/inventoryService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listTransactions = asyncHandler(async (req, res) => {
  const result = await inventoryService.listTransactions(req.query);
  return ApiResponse.success(
    res,
    200,
    'Inventory transactions fetched successfully',
    result.items,
    result.pagination
  );
});

const getStockAlerts = asyncHandler(async (_req, res) => {
  const alerts = await inventoryService.getStockAlerts();
  return ApiResponse.success(res, 200, 'Stock alerts fetched successfully', alerts);
});

const stockIn = asyncHandler(async (req, res) => {
  const result = await inventoryService.stockIn(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Stock-in recorded successfully', result);
});

const stockOut = asyncHandler(async (req, res) => {
  const result = await inventoryService.stockOut(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Stock-out recorded successfully', result);
});

const adjustStock = asyncHandler(async (req, res) => {
  const result = await inventoryService.adjustStock(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Stock adjustment recorded successfully', result);
});

const transferStock = asyncHandler(async (req, res) => {
  const result = await inventoryService.transferStock(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Stock transfer recorded successfully', result);
});

module.exports = {
  listTransactions,
  getStockAlerts,
  stockIn,
  stockOut,
  adjustStock,
  transferStock,
};
