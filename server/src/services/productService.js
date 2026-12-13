const { Product, Category, Supplier, InventoryTransaction } = require('../models');
const ApiError = require('../utils/ApiError');
const { runWithTransaction, withSession } = require('../utils/transaction');

async function listProducts({
  search = '',
  category = '',
  supplier = '',
  stockStatus = '',
  sortBy = 'createdAt',
  sortOrder = 'desc',
  page = 1,
  limit = 10,
} = {}) {
  const filter = {};

  if (search.trim()) {
    const regex = { $regex: search.trim(), $options: 'i' };
    filter.$or = [
      { name: regex },
      { sku: regex },
      { barcode: regex },
      { brand: regex },
    ];
  }

  if (category) {
    filter.category = category;
  }

  if (supplier) {
    filter.supplier = supplier;
  }

  if (stockStatus === 'out_of_stock') {
    filter.stockQuantity = 0;
  } else if (stockStatus === 'low_stock') {
    filter.$expr = {
      $and: [
        { $gt: ['$stockQuantity', 0] },
        { $lte: ['$stockQuantity', '$minStockThreshold'] },
      ],
    };
  } else if (stockStatus === 'in_stock') {
    filter.$expr = {
      $gt: ['$stockQuantity', '$minStockThreshold'],
    };
  }

  const allowedSortFields = new Set([
    'name',
    'sellingPrice',
    'costPrice',
    'stockQuantity',
    'createdAt',
    'updatedAt',
  ]);
  const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const sortDirection = sortOrder === 'asc' ? 1 : -1;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name')
      .populate('supplier', 'name companyName')
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limitNum),
    Product.countDocuments(filter),
  ]);

  return {
    items: items.map((doc) => doc.toJSON()),
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}

async function getProductById(id) {
  const product = await Product.findById(id)
    .populate('category', 'name description')
    .populate('supplier', 'name companyName contactPerson email phone');

  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  const recentTransactions = await InventoryTransaction.find({ product: id })
    .populate('performedBy', 'name email')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return {
    ...product.toJSON(),
    recentTransactions,
  };
}

async function createProduct(data, userId) {
  const normalizedSku = data.sku.trim().toUpperCase();

  const [existingSku, categoryDoc, supplierDoc] = await Promise.all([
    Product.findOne({ sku: normalizedSku }),
    Category.findById(data.category),
    Supplier.findById(data.supplier),
  ]);

  if (existingSku) {
    throw new ApiError(409, `A product with SKU "${normalizedSku}" already exists.`);
  }
  if (!categoryDoc) {
    throw new ApiError(404, 'Selected category does not exist.');
  }
  if (!supplierDoc) {
    throw new ApiError(404, 'Selected supplier does not exist.');
  }

  const initialStock = Number(data.stockQuantity ?? 0);

  const created = await runWithTransaction(async (session) => {
    const [product] = await Product.create(
      [
        {
          name: data.name.trim(),
          sku: normalizedSku,
          barcode: data.barcode?.trim() || undefined,
          description: data.description?.trim() || '',
          category: data.category,
          supplier: data.supplier,
          brand: data.brand.trim(),
          costPrice: Number(data.costPrice),
          sellingPrice: Number(data.sellingPrice),
          stockQuantity: initialStock,
          minStockThreshold: Number(data.minStockThreshold ?? 10),
          unit: data.unit?.trim() || 'pcs',
          imageUrl: data.imageUrl?.trim() || '',
          createdBy: userId || null,
        },
      ],
      withSession(session)
    );

    if (initialStock > 0) {
      await InventoryTransaction.create(
        [
          {
            product: product._id,
            type: 'STOCK_IN',
            quantity: initialStock,
            quantityDelta: initialStock,
            previousStock: 0,
            newStock: initialStock,
            referenceType: 'MANUAL',
            reason: 'Initial opening stock on product creation',
            performedBy: userId || null,
          },
        ],
        withSession(session)
      );
    }

    return product;
  });

  return getProductById(created._id);
}

async function updateProduct(id, data, userId) {
  const existing = await Product.findById(id);
  if (!existing) {
    throw new ApiError(404, 'Product not found.');
  }

  if (data.sku !== undefined) {
    const normalizedSku = data.sku.trim().toUpperCase();
    const duplicate = await Product.findOne({ _id: { $ne: id }, sku: normalizedSku });
    if (duplicate) {
      throw new ApiError(409, `A product with SKU "${normalizedSku}" already exists.`);
    }
    data.sku = normalizedSku;
  }

  if (data.category !== undefined) {
    const categoryExists = await Category.exists({ _id: data.category });
    if (!categoryExists) {
      throw new ApiError(404, 'Selected category does not exist.');
    }
  }

  if (data.supplier !== undefined) {
    const supplierExists = await Supplier.exists({ _id: data.supplier });
    if (!supplierExists) {
      throw new ApiError(404, 'Selected supplier does not exist.');
    }
  }

  const previousStock = existing.stockQuantity;
  const nextStock =
    data.stockQuantity !== undefined ? Number(data.stockQuantity) : previousStock;

  await runWithTransaction(async (session) => {
    Object.assign(existing, {
      ...(data.name !== undefined && { name: data.name.trim() }),
      ...(data.sku !== undefined && { sku: data.sku }),
      ...(data.barcode !== undefined && { barcode: data.barcode.trim() || undefined }),
      ...(data.description !== undefined && { description: data.description.trim() }),
      ...(data.category !== undefined && { category: data.category }),
      ...(data.supplier !== undefined && { supplier: data.supplier }),
      ...(data.brand !== undefined && { brand: data.brand.trim() }),
      ...(data.costPrice !== undefined && { costPrice: Number(data.costPrice) }),
      ...(data.sellingPrice !== undefined && { sellingPrice: Number(data.sellingPrice) }),
      ...(data.stockQuantity !== undefined && { stockQuantity: nextStock }),
      ...(data.minStockThreshold !== undefined && {
        minStockThreshold: Number(data.minStockThreshold),
      }),
      ...(data.unit !== undefined && { unit: data.unit.trim() }),
      ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl.trim() }),
    });

    await existing.save(withSession(session));

    if (nextStock !== previousStock) {
      const delta = nextStock - previousStock;
      await InventoryTransaction.create(
        [
          {
            product: existing._id,
            type: 'ADJUSTMENT',
            quantity: Math.abs(delta),
            quantityDelta: delta,
            previousStock,
            newStock: nextStock,
            referenceType: 'MANUAL',
            reason: 'Stock updated via product edit',
            performedBy: userId || null,
          },
        ],
        withSession(session)
      );
    }
  });

  return getProductById(id);
}

async function deleteProduct(id) {
  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  await runWithTransaction(async (session) => {
    await InventoryTransaction.deleteMany({ product: id }, withSession(session));
    await Product.deleteOne({ _id: id }, withSession(session));
  });

  return { deletedId: id };
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
