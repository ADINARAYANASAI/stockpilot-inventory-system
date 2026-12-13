const { Category, Product } = require('../models');
const ApiError = require('../utils/ApiError');
const { runWithTransaction, withSession } = require('../utils/transaction');

async function listCategories({ search = '' } = {}) {
  const filter = {};
  if (search.trim()) {
    filter.name = { $regex: search.trim(), $options: 'i' };
  }

  const [categories, productStats] = await Promise.all([
    Category.find(filter).sort({ name: 1 }).lean(),
    Product.aggregate([
      {
        $group: {
          _id: '$category',
          productCount: { $sum: 1 },
          totalStock: { $sum: '$stockQuantity' },
        },
      },
    ]),
  ]);

  const statsMap = new Map(
    productStats.map((stat) => [
      String(stat._id),
      { productCount: stat.productCount, totalStock: stat.totalStock },
    ])
  );

  return categories.map((cat) => {
    const stat = statsMap.get(String(cat._id)) || { productCount: 0, totalStock: 0 };
    return {
      ...cat,
      productCount: stat.productCount,
      totalStock: stat.totalStock,
    };
  });
}

async function getCategoryById(id) {
  const category = await Category.findById(id).lean();
  if (!category) {
    throw new ApiError(404, 'Category not found.');
  }
  const products = await Product.find({ category: id })
    .select('name sku stockQuantity sellingPrice minStockThreshold unit')
    .sort({ name: 1 })
    .lean();

  return {
    ...category,
    productCount: products.length,
    products,
  };
}

async function createCategory({ name, description }, userId) {
  const existing = await Category.findOne({
    name: { $regex: `^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });
  if (existing) {
    throw new ApiError(409, `Category "${name.trim()}" already exists.`);
  }

  const category = await Category.create({
    name: name.trim(),
    description: description?.trim() || '',
    createdBy: userId || null,
  });

  return { ...category.toObject(), productCount: 0, totalStock: 0 };
}

async function updateCategory(id, { name, description }) {
  const category = await Category.findById(id);
  if (!category) {
    throw new ApiError(404, 'Category not found.');
  }

  if (name !== undefined) {
    const trimmed = name.trim();
    const duplicate = await Category.findOne({
      _id: { $ne: id },
      name: { $regex: `^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (duplicate) {
      throw new ApiError(409, `Category "${trimmed}" already exists.`);
    }
    category.name = trimmed;
  }

  if (description !== undefined) {
    category.description = description.trim();
  }

  await category.save();
  const productCount = await Product.countDocuments({ category: id });
  return { ...category.toObject(), productCount };
}

async function deleteCategory(id, { reassignToCategoryId } = {}) {
  const category = await Category.findById(id);
  if (!category) {
    throw new ApiError(404, 'Category not found.');
  }

  const referencingCount = await Product.countDocuments({ category: id });
  if (referencingCount > 0) {
    if (!reassignToCategoryId) {
      throw new ApiError(
        409,
        `Cannot delete category "${category.name}" because ${referencingCount} product(s) are assigned to it. Reassign those products first.`
      );
    }

    if (String(reassignToCategoryId) === String(id)) {
      throw new ApiError(400, 'Reassignment target category must be different from the category being deleted.');
    }

    const targetCategory = await Category.findById(reassignToCategoryId);
    if (!targetCategory) {
      throw new ApiError(404, 'Reassignment target category not found.');
    }

    await runWithTransaction(async (session) => {
      await Product.updateMany(
        { category: id },
        { $set: { category: reassignToCategoryId } },
        withSession(session)
      );
      await Category.deleteOne({ _id: id }, withSession(session));
    });

    return {
      deletedId: id,
      reassignedCount: referencingCount,
      reassignedTo: targetCategory.name,
    };
  }

  await Category.deleteOne({ _id: id });
  return { deletedId: id, reassignedCount: 0 };
}

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
