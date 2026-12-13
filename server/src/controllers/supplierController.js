const supplierService = require('../services/supplierService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listSuppliers = asyncHandler(async (req, res) => {
  const result = await supplierService.listSuppliers(req.query);
  return ApiResponse.success(
    res,
    200,
    'Suppliers fetched successfully',
    result.items,
    result.pagination
  );
});

const getSupplierById = asyncHandler(async (req, res) => {
  const supplier = await supplierService.getSupplierById(req.params.id);
  return ApiResponse.success(res, 200, 'Supplier fetched successfully', supplier);
});

const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.createSupplier(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Supplier created successfully', supplier);
});

const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplier(req.params.id, req.body);
  return ApiResponse.success(res, 200, 'Supplier updated successfully', supplier);
});

const deleteSupplier = asyncHandler(async (req, res) => {
  const result = await supplierService.deleteSupplier(req.params.id);
  return ApiResponse.success(res, 200, 'Supplier deleted successfully', result);
});

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
