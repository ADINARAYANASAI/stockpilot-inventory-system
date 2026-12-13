const saleService = require('../services/saleService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listSales = asyncHandler(async (req, res) => {
  const result = await saleService.listSales(req.query);
  return ApiResponse.success(
    res,
    200,
    'Sales fetched successfully',
    result.items,
    result.pagination
  );
});

const getSaleById = asyncHandler(async (req, res) => {
  const sale = await saleService.getSaleById(req.params.id);
  return ApiResponse.success(res, 200, 'Sale record fetched successfully', sale);
});

const createSale = asyncHandler(async (req, res) => {
  const sale = await saleService.createSale(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Sale recorded successfully', sale);
});

module.exports = {
  listSales,
  getSaleById,
  createSale,
};
