const { Product, InventoryTransaction } = require('../models');
const ApiError = require('../utils/ApiError');
const { runWithTransaction, withSession } = require('../utils/transaction');

async function listTransactions({
  productId = '',
  type = '',
  startDate = '',
  endDate = '',
  search = '',
  page = 1,
  limit = 15,
} = {}) {
  const filter = {};
  if (productId) filter.product = productId;
  if (type) filter.type = type;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  if (search.trim()) {
    const regex = { $regex: search.trim(), $options: 'i' };
    const matchingProducts = await Product.find({
      $or: [{ name: regex }, { sku: regex }],
    })
      .select('_id')
      .lean();
    const productIds = matchingProducts.map((p) => p._id);

    filter.$or = [
      { product: { $in: productIds } },
      { referenceNumber: regex },
      { reason: regex },
      { notes: regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    InventoryTransaction.find(filter)
      .populate('product', 'name sku unit stockQuantity minStockThreshold')
      .populate('performedBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    InventoryTransaction.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}

async function getStockAlerts() {
  const [lowStock, outOfStock] = await Promise.all([
    Product.find({
      $expr: {
        $and: [
          { $gt: ['$stockQuantity', 0] },
          { $lte: ['$stockQuantity', '$minStockThreshold'] },
        ],
      },
    })
      .populate('category', 'name')
      .populate('supplier', 'name companyName')
      .sort({ stockQuantity: 1 })
      .lean(),
    Product.find({ stockQuantity: 0 })
      .populate('category', 'name')
      .populate('supplier', 'name companyName')
      .sort({ name: 1 })
      .lean(),
  ]);

  return {
    lowStock,
    outOfStock,
    counts: {
      lowStock: lowStock.length,
      outOfStock: outOfStock.length,
      totalAlerts: lowStock.length + outOfStock.length,
    },
  };
}

async function stockIn({ productId, quantity, reason = '', notes = '' }, userId) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new ApiError(400, 'Stock-in quantity must be a positive integer.');
  }

  return runWithTransaction(async (session) => {
    const updated = await Product.findByIdAndUpdate(
      productId,
      { $inc: { stockQuantity: qty } },
      withSession(session, { new: true })
    ).populate('category', 'name');

    if (!updated) {
      throw new ApiError(404, 'Product not found.');
    }

    const previousStock = updated.stockQuantity - qty;

    const [transaction] = await InventoryTransaction.create(
      [
        {
          product: updated._id,
          type: 'STOCK_IN',
          quantity: qty,
          quantityDelta: qty,
          previousStock,
          newStock: updated.stockQuantity,
          referenceType: 'MANUAL',
          reason: reason || 'Manual stock-in',
          notes,
          performedBy: userId || null,
        },
      ],
      withSession(session)
    );

    return { product: updated.toJSON(), transaction };
  });
}

async function stockOut({ productId, quantity, reason = '', notes = '' }, userId) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new ApiError(400, 'Stock-out quantity must be a positive integer.');
  }

  return runWithTransaction(async (session) => {
    const existing = await Product.findById(productId, null, withSession(session));
    if (!existing) {
      throw new ApiError(404, 'Product not found.');
    }

    if (existing.stockQuantity < qty) {
      throw new ApiError(
        400,
        `Insufficient stock for "${existing.name}". Available: ${existing.stockQuantity}, requested: ${qty}.`
      );
    }

    const updated = await Product.findOneAndUpdate(
      { _id: productId, stockQuantity: { $gte: qty } },
      { $inc: { stockQuantity: -qty } },
      withSession(session, { new: true })
    ).populate('category', 'name');

    if (!updated) {
      throw new ApiError(400, 'Insufficient stock to complete stock-out operation.');
    }

    const previousStock = updated.stockQuantity + qty;

    const [transaction] = await InventoryTransaction.create(
      [
        {
          product: updated._id,
          type: 'STOCK_OUT',
          quantity: qty,
          quantityDelta: -qty,
          previousStock,
          newStock: updated.stockQuantity,
          referenceType: 'MANUAL',
          reason: reason || 'Manual stock-out',
          notes,
          performedBy: userId || null,
        },
      ],
      withSession(session)
    );

    return { product: updated.toJSON(), transaction };
  });
}

async function adjustStock({ productId, newQuantity, reason, notes = '' }, userId) {
  const targetQty = Number(newQuantity);
  if (!Number.isInteger(targetQty) || targetQty < 0) {
    throw new ApiError(400, 'Adjusted stock quantity must be a non-negative integer.');
  }

  return runWithTransaction(async (session) => {
    const product = await Product.findById(productId, null, withSession(session));
    if (!product) {
      throw new ApiError(404, 'Product not found.');
    }

    const previousStock = product.stockQuantity;
    const delta = targetQty - previousStock;

    if (delta === 0) {
      throw new ApiError(400, 'New quantity matches the current stock quantity.');
    }

    product.stockQuantity = targetQty;
    await product.save(withSession(session));

    const [transaction] = await InventoryTransaction.create(
      [
        {
          product: product._id,
          type: 'ADJUSTMENT',
          quantity: Math.abs(delta),
          quantityDelta: delta,
          previousStock,
          newStock: targetQty,
          referenceType: 'MANUAL',
          reason,
          notes,
          performedBy: userId || null,
        },
      ],
      withSession(session)
    );

    return { product: product.toJSON(), transaction };
  });
}

async function transferStock(
  { productId, quantity, fromLocation, toLocation, notes = '' },
  userId
) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new ApiError(400, 'Transfer quantity must be a positive integer.');
  }
  if (fromLocation.trim().toLowerCase() === toLocation.trim().toLowerCase()) {
    throw new ApiError(400, 'Source and destination locations must be different.');
  }

  return runWithTransaction(async (session) => {
    const product = await Product.findById(productId, null, withSession(session));
    if (!product) {
      throw new ApiError(404, 'Product not found.');
    }

    if (product.stockQuantity < qty) {
      throw new ApiError(
        400,
        `Cannot transfer ${qty} ${product.unit} of "${product.name}". Only ${product.stockQuantity} in stock.`
      );
    }

    const [transaction] = await InventoryTransaction.create(
      [
        {
          product: product._id,
          type: 'TRANSFER',
          quantity: qty,
          quantityDelta: 0,
          previousStock: product.stockQuantity,
          newStock: product.stockQuantity,
          referenceType: 'TRANSFER',
          fromLocation: fromLocation.trim(),
          toLocation: toLocation.trim(),
          reason: `Stock transfer: ${fromLocation.trim()} -> ${toLocation.trim()}`,
          notes,
          performedBy: userId || null,
        },
      ],
      withSession(session)
    );

    return { product: product.toJSON(), transaction };
  });
}

module.exports = {
  listTransactions,
  getStockAlerts,
  stockIn,
  stockOut,
  adjustStock,
  transferStock,
};
