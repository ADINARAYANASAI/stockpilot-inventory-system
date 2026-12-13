const { body, param } = require('express-validator');

const saleIdValidator = [
  param('id').isMongoId().withMessage('Invalid sale ID'),
];

const createSaleValidator = [
  body('customerName')
    .trim()
    .notEmpty()
    .withMessage('Customer name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Customer name must be between 2 and 120 characters'),
  body('customerEmail')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .withMessage('Customer email must be valid'),
  body('customerPhone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
  body('paymentMethod')
    .optional()
    .isIn(['CASH', 'CARD', 'BANK_TRANSFER', 'UPI', 'OTHER'])
    .withMessage('Invalid payment method'),
  body('invoiceNumber')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('Invoice number must be between 3 and 50 characters'),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one sale item is required'),
  body('items.*.productId').isMongoId().withMessage('Each item must reference a valid product ID'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Each item quantity must be an integer of at least 1'),
  body('items.*.unitPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Unit price must be a non-negative number'),
  body('tax').optional().isFloat({ min: 0 }).withMessage('Tax must be non-negative'),
  body('discount').optional().isFloat({ min: 0 }).withMessage('Discount must be non-negative'),
  body('saleDate').optional().isISO8601().withMessage('Invalid sale date'),
  body('notes').optional().trim().isLength({ max: 500 }),
];

module.exports = {
  saleIdValidator,
  createSaleValidator,
};
