const { body, param } = require('express-validator');

const supplierIdValidator = [
  param('id').isMongoId().withMessage('Invalid supplier ID'),
];

const createSupplierValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Supplier name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Supplier name must be between 2 and 120 characters'),
  body('contactPerson')
    .trim()
    .notEmpty()
    .withMessage('Contact person is required')
    .isLength({ max: 100 })
    .withMessage('Contact person cannot exceed 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Supplier email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .isLength({ min: 5, max: 30 })
    .withMessage('Phone number must be between 5 and 30 characters'),
  body('address')
    .trim()
    .notEmpty()
    .withMessage('Address is required')
    .isLength({ max: 300 })
    .withMessage('Address cannot exceed 300 characters'),
  body('companyName')
    .trim()
    .notEmpty()
    .withMessage('Company name is required')
    .isLength({ max: 150 })
    .withMessage('Company name cannot exceed 150 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
];

const updateSupplierValidator = [
  ...supplierIdValidator,
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Supplier name must be between 2 and 120 characters'),
  body('contactPerson')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Contact person cannot be empty')
    .isLength({ max: 100 }),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('phone')
    .optional()
    .trim()
    .isLength({ min: 5, max: 30 })
    .withMessage('Phone number must be between 5 and 30 characters'),
  body('address')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Address cannot be empty')
    .isLength({ max: 300 }),
  body('companyName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Company name cannot be empty')
    .isLength({ max: 150 }),
  body('notes').optional().trim().isLength({ max: 500 }),
  body('isActive').optional().isBoolean(),
];

module.exports = {
  supplierIdValidator,
  createSupplierValidator,
  updateSupplierValidator,
};
