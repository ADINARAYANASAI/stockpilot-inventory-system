const crypto = require('crypto');
const { Sale, Product, InventoryTransaction } = require('../models');
const ApiError = require('../utils/ApiError');
const { runWithTransaction, withSession } = require('../utils/transaction');

function generateInvoiceNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `INV-${datePart}-${randPart}`;
}

async function listSales({
  search = '',
  paymentMethod = '',
  startDate = '',
  endDate = '',
  page = 1,
  limit = 10,
} = {}) {
  const filter = {};
  if (paymentMethod) filter.paymentMethod = paymentMethod;

  if (search.trim()) {
    const regex = { $regex: search.trim(), $options: 'i' };
    filter.$or = [
      { invoiceNumber: regex },
      { customerName: regex },
      { customerEmail: regex },
      { 'items.productName': regex },
      { 'items.sku': regex },
    ];
  }

  if (startDate || endDate) {
    filter.saleDate = {};
    if (startDate) filter.saleDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.saleDate.$lte = end;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Sale.find(filter)
      .populate('createdBy', 'name email')
      .sort({ saleDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Sale.countDocuments(filter),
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

async function getSaleById(id) {
  const sale = await Sale.findById(id)
    .populate('createdBy', 'name email')
    .lean();

  if (!sale) {
    throw new ApiError(404, 'Sales record not found.');
  }

  return sale;
}

async function createSale(
  {
    customerName,
    customerEmail = '',
    customerPhone = '',
    paymentMethod = 'CARD',
    invoiceNumber,
    items,
    tax = 0,
    discount = 0,
    saleDate,
    notes = '',
  },
  userId
) {
  const finalInvoiceNumber = (invoiceNumber?.trim() || generateInvoiceNumber()).toUpperCase();
  const existingInv = await Sale.findOne({ invoiceNumber: finalInvoiceNumber });
  if (existingInv) {
    throw new ApiError(409, `Invoice number "${finalInvoiceNumber}" already exists.`);
  }

  // Aggregate requested quantities per product so duplicate line items cannot bypass stock checks
  const requestedByProduct = new Map();
  for (const item of items) {
    const id = String(item.productId);
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      throw new ApiError(400, 'Each sale item quantity must be a positive integer.');
    }
    requestedByProduct.set(id, (requestedByProduct.get(id) || 0) + qty);
  }

  const productIds = [...requestedByProduct.keys()];
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  if (productMap.size !== productIds.length) {
    throw new ApiError(404, 'One or more selected products were not found.');
  }

  for (const [prodId, totalRequested] of requestedByProduct.entries()) {
    const product = productMap.get(prodId);
    if (product.stockQuantity < totalRequested) {
      throw new ApiError(
        400,
        `Insufficient stock for "${product.name}". Available: ${product.stockQuantity}, requested: ${totalRequested}.`
      );
    }
  }

  const normalizedItems = items.map((item) => {
    const product = productMap.get(String(item.productId));
    const qty = Number(item.quantity);
    const unitPrice =
      item.unitPrice !== undefined && item.unitPrice !== ''
        ? Number(item.unitPrice)
        : product.sellingPrice;

    if (Number.isNaN(unitPrice) || unitPrice < 0) {
      throw new ApiError(400, `Invalid unit price for "${product.name}".`);
    }

    const lineTotal = Number((qty * unitPrice).toFixed(2));
    return {
      product: product._id,
      productName: product.name,
      sku: product.sku,
      quantity: qty,
      unitPrice,
      costPrice: product.costPrice,
      lineTotal,
    };
  });

  const subtotal = Number(
    normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );
  const taxAmount = Number(Number(tax || 0).toFixed(2));
  const discountAmount = Number(Number(discount || 0).toFixed(2));
  const totalAmount = Number(Math.max(0, subtotal + taxAmount - discountAmount).toFixed(2));

  const createdSale = await runWithTransaction(async (session) => {
    const [sale] = await Sale.create(
      [
        {
          invoiceNumber: finalInvoiceNumber,
          customerName: customerName.trim(),
          customerEmail: customerEmail?.trim() || '',
          customerPhone: customerPhone?.trim() || '',
          paymentMethod,
          items: normalizedItems,
          subtotal,
          tax: taxAmount,
          discount: discountAmount,
          totalAmount,
          status: 'COMPLETED',
          saleDate: saleDate ? new Date(saleDate) : new Date(),
          notes,
          createdBy: userId || null,
        },
      ],
      withSession(session)
    );

    const appliedDeductions = [];
    try {
      for (const item of normalizedItems) {
        const updatedProduct = await Product.findOneAndUpdate(
          { _id: item.product, stockQuantity: { $gte: item.quantity } },
          { $inc: { stockQuantity: -item.quantity } },
          withSession(session, { new: true })
        );

        if (!updatedProduct) {
          throw new ApiError(
            400,
            `Insufficient stock for "${item.productName}" while confirming sale.`
          );
        }

        if (!session) {
          appliedDeductions.push({ productId: item.product, quantity: item.quantity });
        }

        const previousStock = updatedProduct.stockQuantity + item.quantity;

        await InventoryTransaction.create(
          [
            {
              product: item.product,
              type: 'SALE',
              quantity: item.quantity,
              quantityDelta: -item.quantity,
              previousStock,
              newStock: updatedProduct.stockQuantity,
              referenceType: 'SALE',
              referenceId: sale._id,
              referenceNumber: sale.invoiceNumber,
              reason: `Sale ${sale.invoiceNumber} to ${sale.customerName}`,
              notes,
              performedBy: userId || null,
            },
          ],
          withSession(session)
        );
      }
    } catch (err) {
      if (!session) {
        for (const dec of appliedDeductions) {
          await Product.findByIdAndUpdate(dec.productId, {
            $inc: { stockQuantity: dec.quantity },
          });
        }
        await InventoryTransaction.deleteMany({ referenceId: sale._id });
        await Sale.deleteOne({ _id: sale._id });
      }
      throw err;
    }

    return sale;
  });

  return getSaleById(createdSale._id);
}

module.exports = {
  listSales,
  getSaleById,
  createSale,
};
