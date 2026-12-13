const {
  Product,
  Purchase,
  Sale,
  InventoryTransaction,
} = require('../models');
const ApiError = require('../utils/ApiError');
const { buildCsv } = require('../utils/csv');

function buildDateFilter(field, startDate, endDate) {
  if (!startDate && !endDate) return {};
  const range = {};
  if (startDate) range.$gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [field]: range };
}

async function generateReport(type, { search = '', startDate = '', endDate = '', category = '' } = {}) {
  const searchTrimmed = search.trim();
  const regex = searchTrimmed ? { $regex: searchTrimmed, $options: 'i' } : null;

  switch (type) {
    case 'current-inventory': {
      const filter = {};
      if (category) filter.category = category;
      if (regex) {
        filter.$or = [{ name: regex }, { sku: regex }, { brand: regex }];
      }
      const products = await Product.find(filter)
        .populate('category', 'name')
        .populate('supplier', 'name')
        .sort({ name: 1 });

      const rows = products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category?.name || 'Uncategorized',
        brand: p.brand,
        supplier: p.supplier?.name || 'N/A',
        stockQuantity: p.stockQuantity,
        minStockThreshold: p.minStockThreshold,
        unit: p.unit,
        costPrice: p.costPrice,
        sellingPrice: p.sellingPrice,
        status: p.stockStatus,
      }));

      return {
        reportType: type,
        title: 'Current Inventory Report',
        generatedAt: new Date().toISOString(),
        summary: {
          totalItems: rows.length,
          totalUnits: rows.reduce((s, r) => s + r.stockQuantity, 0),
        },
        columns: [
          { key: 'sku', header: 'SKU' },
          { key: 'name', header: 'Product Name' },
          { key: 'category', header: 'Category' },
          { key: 'brand', header: 'Brand' },
          { key: 'supplier', header: 'Supplier' },
          { key: 'stockQuantity', header: 'Stock Qty' },
          { key: 'minStockThreshold', header: 'Min Threshold' },
          { key: 'unit', header: 'Unit' },
          { key: 'costPrice', header: 'Cost Price' },
          { key: 'sellingPrice', header: 'Selling Price' },
          { key: 'status', header: 'Status' },
        ],
        rows,
      };
    }

    case 'low-stock': {
      const filter = {
        $expr: {
          $and: [
            { $gt: ['$stockQuantity', 0] },
            { $lte: ['$stockQuantity', '$minStockThreshold'] },
          ],
        },
      };
      if (category) filter.category = category;
      if (regex) {
        filter.$or = [{ name: regex }, { sku: regex }, { brand: regex }];
      }
      const products = await Product.find(filter)
        .populate('category', 'name')
        .populate('supplier', 'name email phone')
        .sort({ stockQuantity: 1 });

      const rows = products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category?.name || 'Uncategorized',
        supplier: p.supplier?.name || 'N/A',
        supplierEmail: p.supplier?.email || '',
        stockQuantity: p.stockQuantity,
        minStockThreshold: p.minStockThreshold,
        deficit: Math.max(0, p.minStockThreshold - p.stockQuantity),
        unit: p.unit,
      }));

      return {
        reportType: type,
        title: 'Low-Stock Products Report',
        generatedAt: new Date().toISOString(),
        summary: { totalLowStockProducts: rows.length },
        columns: [
          { key: 'sku', header: 'SKU' },
          { key: 'name', header: 'Product Name' },
          { key: 'category', header: 'Category' },
          { key: 'supplier', header: 'Supplier' },
          { key: 'supplierEmail', header: 'Supplier Email' },
          { key: 'stockQuantity', header: 'Current Stock' },
          { key: 'minStockThreshold', header: 'Threshold' },
          { key: 'deficit', header: 'Reorder Deficit' },
          { key: 'unit', header: 'Unit' },
        ],
        rows,
      };
    }

    case 'out-of-stock': {
      const filter = { stockQuantity: 0 };
      if (category) filter.category = category;
      if (regex) {
        filter.$or = [{ name: regex }, { sku: regex }, { brand: regex }];
      }
      const products = await Product.find(filter)
        .populate('category', 'name')
        .populate('supplier', 'name email phone')
        .sort({ name: 1 });

      const rows = products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category?.name || 'Uncategorized',
        supplier: p.supplier?.name || 'N/A',
        supplierPhone: p.supplier?.phone || '',
        minStockThreshold: p.minStockThreshold,
        costPrice: p.costPrice,
        sellingPrice: p.sellingPrice,
      }));

      return {
        reportType: type,
        title: 'Out-of-Stock Products Report',
        generatedAt: new Date().toISOString(),
        summary: { totalOutOfStockProducts: rows.length },
        columns: [
          { key: 'sku', header: 'SKU' },
          { key: 'name', header: 'Product Name' },
          { key: 'category', header: 'Category' },
          { key: 'supplier', header: 'Supplier' },
          { key: 'supplierPhone', header: 'Supplier Phone' },
          { key: 'minStockThreshold', header: 'Min Threshold' },
          { key: 'costPrice', header: 'Cost Price' },
          { key: 'sellingPrice', header: 'Selling Price' },
        ],
        rows,
      };
    }

    case 'inventory-valuation': {
      const filter = {};
      if (category) filter.category = category;
      if (regex) {
        filter.$or = [{ name: regex }, { sku: regex }, { brand: regex }];
      }
      const products = await Product.find(filter)
        .populate('category', 'name')
        .sort({ name: 1 });

      const rows = products.map((p) => {
        const costValuation = Number((p.stockQuantity * p.costPrice).toFixed(2));
        const retailValuation = Number((p.stockQuantity * p.sellingPrice).toFixed(2));
        return {
          sku: p.sku,
          name: p.name,
          category: p.category?.name || 'Uncategorized',
          stockQuantity: p.stockQuantity,
          costPrice: p.costPrice,
          sellingPrice: p.sellingPrice,
          costValuation,
          retailValuation,
          potentialMargin: Number((retailValuation - costValuation).toFixed(2)),
        };
      });

      return {
        reportType: type,
        title: 'Inventory Valuation Report',
        generatedAt: new Date().toISOString(),
        summary: {
          totalCostValue: Number(rows.reduce((s, r) => s + r.costValuation, 0).toFixed(2)),
          totalRetailValue: Number(rows.reduce((s, r) => s + r.retailValuation, 0).toFixed(2)),
          totalPotentialMargin: Number(
            rows.reduce((s, r) => s + r.potentialMargin, 0).toFixed(2)
          ),
        },
        columns: [
          { key: 'sku', header: 'SKU' },
          { key: 'name', header: 'Product Name' },
          { key: 'category', header: 'Category' },
          { key: 'stockQuantity', header: 'Stock Qty' },
          { key: 'costPrice', header: 'Unit Cost' },
          { key: 'sellingPrice', header: 'Unit Price' },
          { key: 'costValuation', header: 'Total Cost Value' },
          { key: 'retailValuation', header: 'Total Retail Value' },
          { key: 'potentialMargin', header: 'Potential Margin' },
        ],
        rows,
      };
    }

    case 'purchase-history': {
      const filter = {
        ...buildDateFilter('purchaseDate', startDate, endDate),
      };
      if (regex) {
        filter.$or = [
          { poNumber: regex },
          { 'items.productName': regex },
          { 'items.sku': regex },
        ];
      }
      const purchases = await Purchase.find(filter)
        .populate('supplier', 'name companyName')
        .sort({ purchaseDate: -1 })
        .lean();

      const rows = purchases.map((p) => ({
        poNumber: p.poNumber,
        purchaseDate: new Date(p.purchaseDate).toISOString().slice(0, 10),
        supplier: p.supplier?.name || 'N/A',
        itemCount: p.items.length,
        totalUnits: p.items.reduce((s, i) => s + i.quantity, 0),
        subtotal: p.subtotal,
        tax: p.tax,
        discount: p.discount,
        totalAmount: p.totalAmount,
        status: p.status,
      }));

      return {
        reportType: type,
        title: 'Purchase History Report',
        generatedAt: new Date().toISOString(),
        summary: {
          totalOrders: rows.length,
          totalSpend: Number(rows.reduce((s, r) => s + r.totalAmount, 0).toFixed(2)),
        },
        columns: [
          { key: 'poNumber', header: 'PO Number' },
          { key: 'purchaseDate', header: 'Date' },
          { key: 'supplier', header: 'Supplier' },
          { key: 'itemCount', header: 'Line Items' },
          { key: 'totalUnits', header: 'Total Units' },
          { key: 'subtotal', header: 'Subtotal' },
          { key: 'tax', header: 'Tax' },
          { key: 'discount', header: 'Discount' },
          { key: 'totalAmount', header: 'Total Amount' },
          { key: 'status', header: 'Status' },
        ],
        rows,
      };
    }

    case 'sales-history': {
      const filter = {
        ...buildDateFilter('saleDate', startDate, endDate),
      };
      if (regex) {
        filter.$or = [
          { invoiceNumber: regex },
          { customerName: regex },
          { 'items.productName': regex },
        ];
      }
      const sales = await Sale.find(filter).sort({ saleDate: -1 }).lean();

      const rows = sales.map((s) => ({
        invoiceNumber: s.invoiceNumber,
        saleDate: new Date(s.saleDate).toISOString().slice(0, 10),
        customerName: s.customerName,
        paymentMethod: s.paymentMethod,
        itemCount: s.items.length,
        totalUnits: s.items.reduce((sum, i) => sum + i.quantity, 0),
        subtotal: s.subtotal,
        tax: s.tax,
        discount: s.discount,
        totalAmount: s.totalAmount,
        status: s.status,
      }));

      return {
        reportType: type,
        title: 'Sales History Report',
        generatedAt: new Date().toISOString(),
        summary: {
          totalInvoices: rows.length,
          totalRevenue: Number(rows.reduce((sum, r) => sum + r.totalAmount, 0).toFixed(2)),
        },
        columns: [
          { key: 'invoiceNumber', header: 'Invoice #' },
          { key: 'saleDate', header: 'Date' },
          { key: 'customerName', header: 'Customer' },
          { key: 'paymentMethod', header: 'Payment Method' },
          { key: 'itemCount', header: 'Line Items' },
          { key: 'totalUnits', header: 'Total Units' },
          { key: 'subtotal', header: 'Subtotal' },
          { key: 'tax', header: 'Tax' },
          { key: 'discount', header: 'Discount' },
          { key: 'totalAmount', header: 'Total Amount' },
          { key: 'status', header: 'Status' },
        ],
        rows,
      };
    }

    case 'stock-movements': {
      const filter = {
        ...buildDateFilter('createdAt', startDate, endDate),
      };
      if (regex) {
        const matchingProducts = await Product.find({
          $or: [{ name: regex }, { sku: regex }],
        })
          .select('_id')
          .lean();
        filter.$or = [
          { product: { $in: matchingProducts.map((p) => p._id) } },
          { referenceNumber: regex },
          { reason: regex },
        ];
      }

      const movements = await InventoryTransaction.find(filter)
        .populate('product', 'name sku')
        .populate('performedBy', 'name')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();

      const rows = movements.map((m) => ({
        date: new Date(m.createdAt).toISOString().slice(0, 19).replace('T', ' '),
        sku: m.product?.sku || 'N/A',
        productName: m.product?.name || 'Deleted Product',
        type: m.type,
        quantityDelta: m.quantityDelta,
        previousStock: m.previousStock,
        newStock: m.newStock,
        referenceNumber: m.referenceNumber || '-',
        reason: m.reason || '-',
        performedBy: m.performedBy?.name || 'System',
      }));

      return {
        reportType: type,
        title: 'Stock Movement History Report',
        generatedAt: new Date().toISOString(),
        summary: { totalTransactions: rows.length },
        columns: [
          { key: 'date', header: 'Timestamp' },
          { key: 'sku', header: 'SKU' },
          { key: 'productName', header: 'Product' },
          { key: 'type', header: 'Type' },
          { key: 'quantityDelta', header: 'Qty Delta' },
          { key: 'previousStock', header: 'Previous Stock' },
          { key: 'newStock', header: 'New Stock' },
          { key: 'referenceNumber', header: 'Reference #' },
          { key: 'reason', header: 'Reason' },
          { key: 'performedBy', header: 'Performed By' },
        ],
        rows,
      };
    }

    case 'category-inventory': {
      const rowsAgg = await Product.aggregate([
        {
          $lookup: {
            from: 'categories',
            localField: 'category',
            foreignField: '_id',
            as: 'categoryInfo',
          },
        },
        { $unwind: '$categoryInfo' },
        {
          $group: {
            _id: '$categoryInfo._id',
            categoryName: { $first: '$categoryInfo.name' },
            productCount: { $sum: 1 },
            totalStock: { $sum: '$stockQuantity' },
            lowStockCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: ['$stockQuantity', 0] },
                      { $lte: ['$stockQuantity', '$minStockThreshold'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            outOfStockCount: {
              $sum: { $cond: [{ $eq: ['$stockQuantity', 0] }, 1, 0] },
            },
            costValue: { $sum: { $multiply: ['$stockQuantity', '$costPrice'] } },
            retailValue: { $sum: { $multiply: ['$stockQuantity', '$sellingPrice'] } },
          },
        },
        { $sort: { categoryName: 1 } },
      ]);

      const filtered = searchTrimmed
        ? rowsAgg.filter((r) =>
            r.categoryName.toLowerCase().includes(searchTrimmed.toLowerCase())
          )
        : rowsAgg;

      const rows = filtered.map((r) => ({
        categoryName: r.categoryName,
        productCount: r.productCount,
        totalStock: r.totalStock,
        lowStockCount: r.lowStockCount,
        outOfStockCount: r.outOfStockCount,
        costValue: Number((r.costValue || 0).toFixed(2)),
        retailValue: Number((r.retailValue || 0).toFixed(2)),
      }));

      return {
        reportType: type,
        title: 'Category-Wise Inventory Report',
        generatedAt: new Date().toISOString(),
        summary: {
          totalCategories: rows.length,
          totalCostValue: Number(rows.reduce((s, r) => s + r.costValue, 0).toFixed(2)),
        },
        columns: [
          { key: 'categoryName', header: 'Category' },
          { key: 'productCount', header: 'Products' },
          { key: 'totalStock', header: 'Total Stock Units' },
          { key: 'lowStockCount', header: 'Low Stock SKUs' },
          { key: 'outOfStockCount', header: 'Out of Stock SKUs' },
          { key: 'costValue', header: 'Cost Valuation' },
          { key: 'retailValue', header: 'Retail Valuation' },
        ],
        rows,
      };
    }

    default:
      throw new ApiError(400, `Unsupported report type: "${type}".`);
  }
}

async function exportReportCsv(type, query) {
  const report = await generateReport(type, query);
  const csv = buildCsv(report.columns, report.rows);
  return {
    filename: `stockpilot-${type}-${new Date().toISOString().slice(0, 10)}.csv`,
    csv,
  };
}

module.exports = {
  generateReport,
  exportReportCsv,
};
