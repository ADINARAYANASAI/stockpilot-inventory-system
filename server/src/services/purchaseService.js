const crypto = require('crypto');
const { Purchase, Supplier, Product, InventoryTransaction } = require('../models');
const ApiError = require('../utils/ApiError');
const { runWithTransaction, withSession } = require('../utils/transaction');

function generatePoNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PO-${datePart}-${randPart}`;
}

async function listPurchases({
  search = '',
  supplier = '',
  startDate = '',
  endDate = '',
  page = 1,
  limit = 10,
} = {}) {
  const filter = {};
  if (supplier) filter.supplier = supplier;

  if (search.trim()) {
    const regex = { $regex: search.trim(), $options: 'i' };
    filter.$or = [
      { poNumber: regex },
      { 'items.productName': regex },
      { 'items.sku': regex },
    ];
  }

  if (startDate || endDate) {
    filter.purchaseDate = {};
    if (startDate) filter.purchaseDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.purchaseDate.$lte = end;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Purchase.find(filter)
      .populate('supplier', 'name companyName email phone')
      .populate('createdBy', 'name email')
      .sort({ purchaseDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Purchase.countDocuments(filter),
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

async function getPurchaseById(id) {
  const purchase = await Purchase.findById(id)
    .populate('supplier', 'name companyName contactPerson email phone address')
    .populate('createdBy', 'name email')
    .lean();

  if (!purchase) {
    throw new ApiError(404, 'Purchase order not found.');
  }

  return purchase;
}

async function createPurchase(
  { supplierId, poNumber, items, tax = 0, discount = 0, purchaseDate, notes = '' },
  userId
) {
  const supplier = await Supplier.findById(supplierId);
  if (!supplier) {
    throw new ApiError(404, 'Selected supplier not found.');
  }

  const finalPoNumber = (poNumber?.trim() || generatePoNumber()).toUpperCase();
  const existingPo = await Purchase.findOne({ poNumber: finalPoNumber });
  if (existingPo) {
    throw new ApiError(409, `Purchase order number "${finalPoNumber}" already exists.`);
  }

  const productIds = [...new Set(items.map((item) => String(item.productId)))];
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  if (productMap.size !== productIds.length) {
    throw new ApiError(404, 'One or more selected products were not found.');
  }

  const normalizedItems = items.map((item) => {
    const product = productMap.get(String(item.productId));
    const qty = Number(item.quantity);
    const unitCost =
      item.unitCost !== undefined && item.unitCost !== ''
        ? Number(item.unitCost)
        : product.costPrice;

    if (!Number.isInteger(qty) || qty < 1) {
      throw new ApiError(400, `Invalid quantity for product "${product.name}".`);
    }
    if (Number.isNaN(unitCost) || unitCost < 0) {
      throw new ApiError(400, `Invalid unit cost for product "${product.name}".`);
    }

    const lineTotal = Number((qty * unitCost).toFixed(2));
    return {
      product: product._id,
      productName: product.name,
      sku: product.sku,
      quantity: qty,
      unitCost,
      lineTotal,
    };
  });

  const subtotal = Number(
    normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );
  const taxAmount = Number(Number(tax || 0).toFixed(2));
  const discountAmount = Number(Number(discount || 0).toFixed(2));
  const totalAmount = Number(Math.max(0, subtotal + taxAmount - discountAmount).toFixed(2));

  const createdPurchase = await runWithTransaction(async (session) => {
    const [purchase] = await Purchase.create(
      [
        {
          poNumber: finalPoNumber,
          supplier: supplier._id,
          items: normalizedItems,
          subtotal,
          tax: taxAmount,
          discount: discountAmount,
          totalAmount,
          status: 'RECEIVED',
          purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
          notes,
          createdBy: userId || null,
        },
      ],
      withSession(session)
    );

    const appliedIncrements = [];
    try {
      for (const item of normalizedItems) {
        const updatedProduct = await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stockQuantity: item.quantity } },
          withSession(session, { new: true })
        );

        if (!updatedProduct) {
          throw new ApiError(404, `Product "${item.productName}" not found during stock update.`);
        }

        if (!session) {
          appliedIncrements.push({ productId: item.product, quantity: item.quantity });
        }

        const previousStock = updatedProduct.stockQuantity - item.quantity;

        await InventoryTransaction.create(
          [
            {
              product: item.product,
              type: 'PURCHASE',
              quantity: item.quantity,
              quantityDelta: item.quantity,
              previousStock,
              newStock: updatedProduct.stockQuantity,
              referenceType: 'PURCHASE',
              referenceId: purchase._id,
              referenceNumber: purchase.poNumber,
              reason: `Purchase order ${purchase.poNumber} from ${supplier.name}`,
              notes,
              performedBy: userId || null,
            },
          ],
          withSession(session)
        );
      }
    } catch (err) {
      if (!session) {
        for (const inc of appliedIncrements) {
          await Product.findByIdAndUpdate(inc.productId, {
            $inc: { stockQuantity: -inc.quantity },
          });
        }
        await InventoryTransaction.deleteMany({ referenceId: purchase._id });
        await Purchase.deleteOne({ _id: purchase._id });
      }
      throw err;
    }

    return purchase;
  });

  return getPurchaseById(createdPurchase._id);
}

module.exports = {
  listPurchases,
  getPurchaseById,
  createPurchase,
};
