const { Supplier, Product, Purchase } = require('../models');
const ApiError = require('../utils/ApiError');

async function listSuppliers({ search = '', isActive, page = 1, limit = 50 } = {}) {
  const filter = {};
  if (search.trim()) {
    const regex = { $regex: search.trim(), $options: 'i' };
    filter.$or = [
      { name: regex },
      { companyName: regex },
      { contactPerson: regex },
      { email: regex },
    ];
  }
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === 'true' || isActive === true;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [items, total, productCounts] = await Promise.all([
    Supplier.find(filter).sort({ name: 1 }).skip(skip).limit(limitNum).lean(),
    Supplier.countDocuments(filter),
    Product.aggregate([
      {
        $group: {
          _id: '$supplier',
          productCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const countMap = new Map(productCounts.map((c) => [String(c._id), c.productCount]));
  const enriched = items.map((s) => ({
    ...s,
    productCount: countMap.get(String(s._id)) || 0,
  }));

  return {
    items: enriched,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}

async function getSupplierById(id) {
  const supplier = await Supplier.findById(id).lean();
  if (!supplier) {
    throw new ApiError(404, 'Supplier not found.');
  }

  const products = await Product.find({ supplier: id })
    .populate('category', 'name')
    .select('name sku brand category costPrice sellingPrice stockQuantity minStockThreshold unit')
    .sort({ name: 1 })
    .lean();

  return {
    ...supplier,
    productCount: products.length,
    products,
  };
}

async function createSupplier(data, userId) {
  const supplier = await Supplier.create({
    ...data,
    createdBy: userId || null,
  });
  return { ...supplier.toObject(), productCount: 0 };
}

async function updateSupplier(id, data) {
  const supplier = await Supplier.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });
  if (!supplier) {
    throw new ApiError(404, 'Supplier not found.');
  }
  const productCount = await Product.countDocuments({ supplier: id });
  return { ...supplier.toObject(), productCount };
}

async function deleteSupplier(id) {
  const supplier = await Supplier.findById(id);
  if (!supplier) {
    throw new ApiError(404, 'Supplier not found.');
  }

  const [productCount, purchaseCount] = await Promise.all([
    Product.countDocuments({ supplier: id }),
    Purchase.countDocuments({ supplier: id }),
  ]);

  if (productCount > 0 || purchaseCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete supplier "${supplier.name}" because it is linked to ${productCount} product(s) and ${purchaseCount} purchase order(s).`
    );
  }

  await Supplier.deleteOne({ _id: id });
  return { deletedId: id };
}

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
