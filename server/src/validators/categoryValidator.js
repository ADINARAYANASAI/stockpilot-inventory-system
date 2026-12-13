const { body, param } = require('express-validator');

const categoryIdValidator = [
  param('id').isMongoId().withMessage('Invalid category ID'),
];

const createCategoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Category name must be between 2 and 80 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Description cannot exceed 300 characters'),
];

const updateCategoryValidator = [
  ...categoryIdValidator,
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Category name must be between 2 and 80 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Description cannot exceed 300 characters'),
];

module.exports = {
  categoryIdValidator,
  createCategoryValidator,
  updateCategoryValidator,
};
