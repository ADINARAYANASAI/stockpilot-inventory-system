const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters'],
      maxlength: [150, 'Product name cannot exceed 150 characters'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [50, 'SKU cannot exceed 50 characters'],
    },
    barcode: {
      type: String,
      trim: true,
      maxlength: [80, 'Barcode cannot exceed 80 characters'],
      default: undefined,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    brand: {
      type: String,
      required: [true, 'Brand is required'],
      trim: true,
      maxlength: [80, 'Brand cannot exceed 80 characters'],
    },
    costPrice: {
      type: Number,
      required: [true, 'Cost price is required'],
      min: [0, 'Cost price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    stockQuantity: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock quantity cannot be negative'],
      default: 0,
    },
    minStockThreshold: {
      type: Number,
      required: [true, 'Minimum stock threshold is required'],
      min: [0, 'Minimum stock threshold cannot be negative'],
      default: 10,
    },
    unit: {
      type: String,
      required: [true, 'Unit of measurement is required'],
      trim: true,
      maxlength: [30, 'Unit cannot exceed 30 characters'],
      default: 'pcs',
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: [true, 'Supplier is required'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.virtual('stockStatus').get(function getStockStatus() {
  if (this.stockQuantity <= 0) {
    return 'out_of_stock';
  }
  if (this.stockQuantity <= this.minStockThreshold) {
    return 'low_stock';
  }
  return 'in_stock';
});

productSchema.index({ category: 1, stockQuantity: 1 });
productSchema.index({ supplier: 1 });
productSchema.index({ barcode: 1 }, { sparse: true });
productSchema.index({ name: 'text', sku: 'text', brand: 'text', barcode: 'text' });

module.exports = mongoose.model('Product', productSchema);
