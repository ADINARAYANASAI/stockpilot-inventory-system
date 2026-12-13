const { body } = require('express-validator');

const stockMovementValidator = [
  body('productId').isMongoId().withMessage('Valid product ID is required'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be an integer of at least 1'),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Reason cannot exceed 300 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
];

const stockAdjustmentValidator = [
  body('productId').isMongoId().withMessage('Valid product ID is required'),
  body('newQuantity')
    .isInt({ min: 0 })
    .withMessage('New stock quantity must be a non-negative integer'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Adjustment reason is required')
    .isLength({ max: 300 })
    .withMessage('Reason cannot exceed 300 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
];

const stockTransferValidator = [
  body('productId').isMongoId().withMessage('Valid product ID is required'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('Transfer quantity must be an integer of at least 1'),
  body('fromLocation')
    .trim()
    .notEmpty()
    .withMessage('Source location is required')
    .isLength({ max: 100 }),
  body('toLocation')
    .trim()
    .notEmpty()
    .withMessage('Destination location is required')
    .isLength({ max: 100 }),
  body('notes').optional().trim().isLength({ max: 500 }),
];

module.exports = {
  stockMovementValidator,
  stockAdjustmentValidator,
  stockTransferValidator,
};
