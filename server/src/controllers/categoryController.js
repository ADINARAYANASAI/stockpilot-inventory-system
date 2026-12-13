const categoryService = require('../services/categoryService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.listCategories(req.query);
  return ApiResponse.success(res, 200, 'Categories fetched successfully', categories);
});

const getCategoryById = asyncHandler(async (req, res) => {
  const category = await categoryService.getCategoryById(req.params.id);
  return ApiResponse.success(res, 200, 'Category fetched successfully', category);
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body, req.user._id);
  return ApiResponse.success(res, 201, 'Category created successfully', category);
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body);
  return ApiResponse.success(res, 200, 'Category updated successfully', category);
});

const deleteCategory = asyncHandler(async (req, res) => {
  const reassignToCategoryId =
    req.body?.reassignToCategoryId || req.query?.reassignToCategoryId;
  const result = await categoryService.deleteCategory(req.params.id, {
    reassignToCategoryId,
  });
  return ApiResponse.success(res, 200, 'Category deleted successfully', result);
});

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
