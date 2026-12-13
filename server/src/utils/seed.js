const { connectDatabase, disconnectDatabase } = require('../config/db');
const {
  User,
  Category,
  Supplier,
  Product,
  InventoryTransaction,
  Purchase,
  Sale,
} = require('../models');

function monthsAgo(months, day = 15) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - months, day, 10, 30, 0);
}

async function seedDatabase({ force = false } = {}) {
  const existingProducts = await Product.countDocuments();
  if (existingProducts > 0 && !force) {
    console.log('[Seed] Database already contains records. Skipping seed.');
    return { seeded: false };
  }

  if (force) {
    await Promise.all([
      InventoryTransaction.deleteMany({ isDemo: true }),
      Purchase.deleteMany({ isDemo: true }),
      Sale.deleteMany({ isDemo: true }),
      Product.deleteMany({ isDemo: true }),
      Supplier.deleteMany({ isDemo: true }),
      Category.deleteMany({ isDemo: true }),
    ]);
  }

  // 1. Demo Users
  let adminUser = await User.findOne({ email: 'admin@stockpilot.io' });
  if (!adminUser) {
    adminUser = await User.create({
      name: 'Aarav Mehta',
      email: 'admin@stockpilot.io',
      password: 'Demo@1234',
      role: 'admin',
      jobTitle: 'Head of Operations',
    });
  }

  let managerUser = await User.findOne({ email: 'manager@stockpilot.io' });
  if (!managerUser) {
    managerUser = await User.create({
      name: 'Maya Lin',
      email: 'manager@stockpilot.io',
      password: 'Demo@1234',
      role: 'manager',
      jobTitle: 'Warehouse Supervisor',
    });
  }

  // 2. 6 Categories
  const categoryData = [
    { name: 'Electronics', description: 'Commercial computing, scanners, and display hardware' },
    { name: 'Networking & IT', description: 'Enterprise routers, switches, and structured cabling' },
    { name: 'Office Supplies', description: 'Everyday stationery, labels, and thermal paper rolls' },
    { name: 'Warehouse Equipment', description: 'Hand trucks, shelving units, and pallet accessories' },
    { name: 'Packaging Materials', description: 'Corrugated boxes, stretch wrap, and shipping tape' },
    { name: 'Safety Gear', description: 'PPE vests, gloves, goggles, and warehouse safety kits' },
  ];

  const categories = [];
  for (const cat of categoryData) {
    const doc = await Category.findOneAndUpdate(
      { name: cat.name },
      { $setOnInsert: { ...cat, isDemo: true, createdBy: adminUser._id } },
      { upsert: true, new: true }
    );
    categories.push(doc);
  }
  const catByName = Object.fromEntries(categories.map((c) => [c.name, c]));

  // 3. 5 Suppliers
  const supplierData = [
    {
      name: 'Apex Hardware Supply',
      companyName: 'Apex Hardware Supply Co.',
      contactPerson: 'Daniel Carter',
      email: 'orders@apexhardware.example.com',
      phone: '+1-555-0142',
      address: '420 Industrial Pkwy, Austin, TX 78745',
      notes: 'Primary vendor for scanners and electronics',
    },
    {
      name: 'NetCore Systems',
      companyName: 'NetCore Systems Inc.',
      contactPerson: 'Priya Nair',
      email: 'sales@netcoresys.example.com',
      phone: '+1-555-0188',
      address: '890 Tech Ridge Blvd, San Jose, CA 95134',
      notes: 'Enterprise networking & structured cabling partner',
    },
    {
      name: 'PackRight Logistics',
      companyName: 'PackRight Packaging LLC',
      contactPerson: 'Marcus Vance',
      email: 'dispatch@packright.example.com',
      phone: '+1-555-0164',
      address: '150 Logistics Way, Columbus, OH 43215',
      notes: 'Bulk corrugated boxes, tape, and stretch film',
    },
    {
      name: 'Vanguard Safety Corp',
      companyName: 'Vanguard Industrial Safety Corp.',
      contactPerson: 'Elena Rostova',
      email: 'accounts@vanguardsafety.example.com',
      phone: '+1-555-0191',
      address: '75 Harbor View Rd, Newark, NJ 07105',
      notes: 'OSHA-compliant warehouse PPE supplier',
    },
    {
      name: 'Metro Office Depot',
      companyName: 'Metro Office & Stationery Ltd.',
      contactPerson: 'Liam OConnor',
      email: 'b2b@metrooffice.example.com',
      phone: '+1-555-0129',
      address: '310 Commerce St, Chicago, IL 60607',
      notes: 'Thermal labels, printer paper, and office consumables',
    },
  ];

  const suppliers = [];
  for (const sup of supplierData) {
    const doc = await Supplier.findOneAndUpdate(
      { email: sup.email },
      { $setOnInsert: { ...sup, isDemo: true, createdBy: adminUser._id } },
      { upsert: true, new: true }
    );
    suppliers.push(doc);
  }
  const supByName = Object.fromEntries(suppliers.map((s) => [s.name, s]));

  // 4. 18 Realistic Products (includes in-stock, low-stock, and out-of-stock)
  const productSeeds = [
    {
      name: 'Zebra DS2208 Handheld Barcode Scanner',
      sku: 'ELC-SCN-101',
      barcode: '890100101001',
      brand: 'Zebra',
      category: catByName['Electronics']._id,
      supplier: supByName['Apex Hardware Supply']._id,
      costPrice: 82,
      sellingPrice: 129,
      stockQuantity: 42,
      minStockThreshold: 12,
      unit: 'pcs',
      description: 'Corded 1D/2D handheld barcode imager with USB stand.',
    },
    {
      name: 'Epson TM-T88VII Thermal Receipt Printer',
      sku: 'ELC-PRT-102',
      barcode: '890100101002',
      brand: 'Epson',
      category: catByName['Electronics']._id,
      supplier: supByName['Apex Hardware Supply']._id,
      costPrice: 210,
      sellingPrice: 315,
      stockQuantity: 18,
      minStockThreshold: 8,
      unit: 'pcs',
      description: 'High-speed POS thermal printer with Ethernet and USB.',
    },
    {
      name: 'Dell 24" Industrial Touch Monitor',
      sku: 'ELC-MON-103',
      barcode: '890100101003',
      brand: 'Dell',
      category: catByName['Electronics']._id,
      supplier: supByName['Apex Hardware Supply']._id,
      costPrice: 175,
      sellingPrice: 265,
      stockQuantity: 5,
      minStockThreshold: 8,
      unit: 'pcs',
      description: '10-point multi-touch workstation display for packing stations.',
    },
    {
      name: 'Ubiquiti UniFi 24-Port PoE Switch',
      sku: 'NET-SWT-201',
      barcode: '890100201001',
      brand: 'Ubiquiti',
      category: catByName['Networking & IT']._id,
      supplier: supByName['NetCore Systems']._id,
      costPrice: 295,
      sellingPrice: 419,
      stockQuantity: 14,
      minStockThreshold: 5,
      unit: 'pcs',
      description: 'Managed Layer 2 Gigabit switch with PoE+ support.',
    },
    {
      name: 'Cat6 Shielded Ethernet Patch Cable (10ft)',
      sku: 'NET-CBL-202',
      barcode: '890100201002',
      brand: 'NetCore',
      category: catByName['Networking & IT']._id,
      supplier: supByName['NetCore Systems']._id,
      costPrice: 4.5,
      sellingPrice: 11.99,
      stockQuantity: 160,
      minStockThreshold: 40,
      unit: 'pcs',
      description: 'Snagless 24AWG shielded RJ45 patch cord.',
    },
    {
      name: 'TP-Link Omada Wi-Fi 6 Ceiling AP',
      sku: 'NET-WAP-203',
      barcode: '890100201003',
      brand: 'TP-Link',
      category: catByName['Networking & IT']._id,
      supplier: supByName['NetCore Systems']._id,
      costPrice: 88,
      sellingPrice: 139,
      stockQuantity: 0,
      minStockThreshold: 6,
      unit: 'pcs',
      description: 'AX3000 dual-band wireless access point for warehouse coverage.',
    },
    {
      name: '4x6 Direct Thermal Shipping Labels (Roll of 500)',
      sku: 'OFF-LBL-301',
      barcode: '890100301001',
      brand: 'Avery',
      category: catByName['Office Supplies']._id,
      supplier: supByName['Metro Office Depot']._id,
      costPrice: 7.5,
      sellingPrice: 15.5,
      stockQuantity: 120,
      minStockThreshold: 30,
      unit: 'rolls',
      description: 'Perforated fanfold/roll thermal shipping labels.',
    },
    {
      name: 'A4 Premium Copy Paper (5-Ream Case)',
      sku: 'OFF-PPR-302',
      barcode: '890100301002',
      brand: 'Hammermill',
      category: catByName['Office Supplies']._id,
      supplier: supByName['Metro Office Depot']._id,
      costPrice: 22,
      sellingPrice: 36,
      stockQuantity: 48,
      minStockThreshold: 15,
      unit: 'cases',
      description: '99.99% jam-free 20lb bright white office paper.',
    },
    {
      name: 'Permanent Industrial Warehouse Markers (12-Pack)',
      sku: 'OFF-MRK-303',
      barcode: '890100301003',
      brand: 'Sharpie',
      category: catByName['Office Supplies']._id,
      supplier: supByName['Metro Office Depot']._id,
      costPrice: 8,
      sellingPrice: 16,
      stockQuantity: 9,
      minStockThreshold: 12,
      unit: 'packs',
      description: 'Chisel tip black permanent markers for carton labeling.',
    },
    {
      name: 'Heavy-Duty Convertible Hand Truck (800 lb)',
      sku: 'WHS-TRK-401',
      barcode: '890100401001',
      brand: 'Uline',
      category: catByName['Warehouse Equipment']._id,
      supplier: supByName['Apex Hardware Supply']._id,
      costPrice: 145,
      sellingPrice: 225,
      stockQuantity: 16,
      minStockThreshold: 5,
      unit: 'pcs',
      description: 'Aluminum 2-in-1 upright and platform hand truck.',
    },
    {
      name: '5-Tier Steel Industrial Shelving Unit',
      sku: 'WHS-SHF-402',
      barcode: '890100401002',
      brand: 'EdSal',
      category: catByName['Warehouse Equipment']._id,
      supplier: supByName['Apex Hardware Supply']._id,
      costPrice: 112,
      sellingPrice: 179,
      stockQuantity: 24,
      minStockThreshold: 6,
      unit: 'units',
      description: '48x24x72 inch boltless steel rack rated for 4,000 lbs.',
    },
    {
      name: 'Digital Parcel Shipping Scale (150 lb)',
      sku: 'WHS-SCL-403',
      barcode: '890100401003',
      brand: 'Accuteck',
      category: catByName['Warehouse Equipment']._id,
      supplier: supByName['Apex Hardware Supply']._id,
      costPrice: 38,
      sellingPrice: 68,
      stockQuantity: 0,
      minStockThreshold: 5,
      unit: 'pcs',
      description: 'Stainless steel platform scale with remote LCD readout.',
    },
    {
      name: '18x14x12 Corrugated Shipping Boxes (Bundle of 25)',
      sku: 'PKG-BOX-501',
      barcode: '890100501001',
      brand: 'PackRight',
      category: catByName['Packaging Materials']._id,
      supplier: supByName['PackRight Logistics']._id,
      costPrice: 28,
      sellingPrice: 46,
      stockQuantity: 74,
      minStockThreshold: 20,
      unit: 'bundles',
      description: '200# burst-test single-wall kraft corrugated cartons.',
    },
    {
      name: 'Clear Acrylic Carton Sealing Tape (36-Roll Case)',
      sku: 'PKG-TAP-502',
      barcode: '890100501002',
      brand: '3M',
      category: catByName['Packaging Materials']._id,
      supplier: supByName['PackRight Logistics']._id,
      costPrice: 34,
      sellingPrice: 58,
      stockQuantity: 55,
      minStockThreshold: 15,
      unit: 'cases',
      description: '2-inch x 110-yard heavy-duty packing tape.',
    },
    {
      name: '80-Gauge Pallet Stretch Wrap (4-Roll Case)',
      sku: 'PKG-WRP-503',
      barcode: '890100501003',
      brand: 'PackRight',
      category: catByName['Packaging Materials']._id,
      supplier: supByName['PackRight Logistics']._id,
      costPrice: 42,
      sellingPrice: 72,
      stockQuantity: 6,
      minStockThreshold: 10,
      unit: 'cases',
      description: '18-inch x 1,500 ft cast hand pallet wrap.',
    },
    {
      name: 'ANSI Class 2 High-Visibility Safety Vest',
      sku: 'SAF-VST-601',
      barcode: '890100601001',
      brand: 'Vanguard',
      category: catByName['Safety Gear']._id,
      supplier: supByName['Vanguard Safety Corp']._id,
      costPrice: 9.5,
      sellingPrice: 19.5,
      stockQuantity: 85,
      minStockThreshold: 20,
      unit: 'pcs',
      description: 'Breathable neon mesh vest with 2-inch reflective strips.',
    },
    {
      name: 'Cut-Resistant Nitrile Grip Work Gloves (12-Pair Pack)',
      sku: 'SAF-GLV-602',
      barcode: '890100601002',
      brand: 'Ansell',
      category: catByName['Safety Gear']._id,
      supplier: supByName['Vanguard Safety Corp']._id,
      costPrice: 24,
      sellingPrice: 44,
      stockQuantity: 36,
      minStockThreshold: 10,
      unit: 'packs',
      description: 'ANSI A3 cut-level nitrile palm-coated warehouse gloves.',
    },
    {
      name: 'Anti-Fog Polycarbonate Safety Glasses (10-Pack)',
      sku: 'SAF-EYE-603',
      barcode: '890100601003',
      brand: '3M',
      category: catByName['Safety Gear']._id,
      supplier: supByName['Vanguard Safety Corp']._id,
      costPrice: 18,
      sellingPrice: 34,
      stockQuantity: 29,
      minStockThreshold: 10,
      unit: 'packs',
      description: 'Wraparound clear UV-protective safety eyewear.',
    },
  ];

  const products = [];
  for (const prod of productSeeds) {
    const doc = await Product.findOneAndUpdate(
      { sku: prod.sku },
      { $setOnInsert: { ...prod, isDemo: true, createdBy: adminUser._id } },
      { upsert: true, new: true }
    );
    products.push(doc);
  }
  const prodBySku = Object.fromEntries(products.map((p) => [p.sku, p]));

  // 5. Sample Purchases across recent months
  const purchaseSeeds = [
    {
      poNumber: 'PO-DEMO-2401',
      supplier: supByName['Apex Hardware Supply']._id,
      purchaseDate: monthsAgo(4, 10),
      items: [
        { prod: prodBySku['ELC-SCN-101'], quantity: 25, unitCost: 82 },
        { prod: prodBySku['WHS-TRK-401'], quantity: 10, unitCost: 145 },
      ],
      tax: 120,
      discount: 50,
      notes: 'Quarterly hardware restock (Demo)',
    },
    {
      poNumber: 'PO-DEMO-2402',
      supplier: supByName['NetCore Systems']._id,
      purchaseDate: monthsAgo(3, 14),
      items: [
        { prod: prodBySku['NET-SWT-201'], quantity: 10, unitCost: 295 },
        { prod: prodBySku['NET-CBL-202'], quantity: 100, unitCost: 4.5 },
      ],
      tax: 150,
      discount: 0,
      notes: 'Warehouse network expansion order (Demo)',
    },
    {
      poNumber: 'PO-DEMO-2403',
      supplier: supByName['PackRight Logistics']._id,
      purchaseDate: monthsAgo(2, 18),
      items: [
        { prod: prodBySku['PKG-BOX-501'], quantity: 60, unitCost: 28 },
        { prod: prodBySku['PKG-TAP-502'], quantity: 40, unitCost: 34 },
      ],
      tax: 95,
      discount: 40,
      notes: 'Peak season carton replenishment (Demo)',
    },
    {
      poNumber: 'PO-DEMO-2404',
      supplier: supByName['Vanguard Safety Corp']._id,
      purchaseDate: monthsAgo(1, 9),
      items: [
        { prod: prodBySku['SAF-VST-601'], quantity: 50, unitCost: 9.5 },
        { prod: prodBySku['SAF-GLV-602'], quantity: 25, unitCost: 24 },
      ],
      tax: 45,
      discount: 0,
      notes: 'Annual PPE compliance restock (Demo)',
    },
    {
      poNumber: 'PO-DEMO-2405',
      supplier: supByName['Metro Office Depot']._id,
      purchaseDate: monthsAgo(0, 4),
      items: [
        { prod: prodBySku['OFF-LBL-301'], quantity: 80, unitCost: 7.5 },
        { prod: prodBySku['OFF-PPR-302'], quantity: 30, unitCost: 22 },
      ],
      tax: 55,
      discount: 25,
      notes: 'Monthly label & stationery replenishment (Demo)',
    },
  ];

  const txRecords = [];

  for (const pSeed of purchaseSeeds) {
    const existing = await Purchase.findOne({ poNumber: pSeed.poNumber });
    if (existing) continue;

    const items = pSeed.items.map((i) => ({
      product: i.prod._id,
      productName: i.prod.name,
      sku: i.prod.sku,
      quantity: i.quantity,
      unitCost: i.unitCost,
      lineTotal: Number((i.quantity * i.unitCost).toFixed(2)),
    }));
    const subtotal = Number(items.reduce((s, i) => s + i.lineTotal, 0).toFixed(2));
    const totalAmount = Number((subtotal + pSeed.tax - pSeed.discount).toFixed(2));

    const po = await Purchase.create({
      poNumber: pSeed.poNumber,
      supplier: pSeed.supplier,
      items,
      subtotal,
      tax: pSeed.tax,
      discount: pSeed.discount,
      totalAmount,
      status: 'RECEIVED',
      purchaseDate: pSeed.purchaseDate,
      notes: pSeed.notes,
      createdBy: adminUser._id,
      isDemo: true,
    });

    for (const item of items) {
      const prod = pSeed.items.find((x) => x.prod.sku === item.sku).prod;
      txRecords.push({
        product: item.product,
        type: 'PURCHASE',
        quantity: item.quantity,
        quantityDelta: item.quantity,
        previousStock: Math.max(0, prod.stockQuantity - item.quantity),
        newStock: prod.stockQuantity,
        referenceType: 'PURCHASE',
        referenceId: po._id,
        referenceNumber: po.poNumber,
        reason: `Purchase order ${po.poNumber}`,
        performedBy: adminUser._id,
        isDemo: true,
        createdAt: pSeed.purchaseDate,
        updatedAt: pSeed.purchaseDate,
      });
    }
  }

  // 6. Sample Sales across recent months
  const saleSeeds = [
    {
      invoiceNumber: 'INV-DEMO-5101',
      customerName: 'Northstar Retail Group',
      customerEmail: 'procurement@northstar.example.com',
      paymentMethod: 'BANK_TRANSFER',
      saleDate: monthsAgo(4, 22),
      items: [
        { prod: prodBySku['ELC-SCN-101'], quantity: 8, unitPrice: 129 },
        { prod: prodBySku['ELC-PRT-102'], quantity: 4, unitPrice: 315 },
      ],
      tax: 110,
      discount: 0,
    },
    {
      invoiceNumber: 'INV-DEMO-5102',
      customerName: 'BlueRidge Logistics',
      customerEmail: 'ops@blueridge.example.com',
      paymentMethod: 'CARD',
      saleDate: monthsAgo(3, 20),
      items: [
        { prod: prodBySku['WHS-SHF-402'], quantity: 8, unitPrice: 179 },
        { prod: prodBySku['PKG-BOX-501'], quantity: 20, unitPrice: 46 },
      ],
      tax: 95,
      discount: 50,
    },
    {
      invoiceNumber: 'INV-DEMO-5103',
      customerName: 'Cascade Fulfillment Co.',
      customerEmail: 'buyers@cascadefulfill.example.com',
      paymentMethod: 'BANK_TRANSFER',
      saleDate: monthsAgo(2, 24),
      items: [
        { prod: prodBySku['NET-SWT-201'], quantity: 5, unitPrice: 419 },
        { prod: prodBySku['NET-CBL-202'], quantity: 40, unitPrice: 11.99 },
      ],
      tax: 120,
      discount: 0,
    },
    {
      invoiceNumber: 'INV-DEMO-5104',
      customerName: 'Harborview Warehouse LLC',
      customerEmail: 'supply@harborview.example.com',
      paymentMethod: 'CARD',
      saleDate: monthsAgo(1, 19),
      items: [
        { prod: prodBySku['SAF-VST-601'], quantity: 30, unitPrice: 19.5 },
        { prod: prodBySku['SAF-GLV-602'], quantity: 15, unitPrice: 44 },
        { prod: prodBySku['PKG-TAP-502'], quantity: 18, unitPrice: 58 },
      ],
      tax: 85,
      discount: 35,
    },
    {
      invoiceNumber: 'INV-DEMO-5105',
      customerName: 'Summit E-Commerce Hub',
      customerEmail: 'purchasing@summithub.example.com',
      paymentMethod: 'UPI',
      saleDate: monthsAgo(0, 7),
      items: [
        { prod: prodBySku['OFF-LBL-301'], quantity: 40, unitPrice: 15.5 },
        { prod: prodBySku['ELC-SCN-101'], quantity: 6, unitPrice: 129 },
      ],
      tax: 65,
      discount: 0,
    },
  ];

  for (const sSeed of saleSeeds) {
    const existing = await Sale.findOne({ invoiceNumber: sSeed.invoiceNumber });
    if (existing) continue;

    const items = sSeed.items.map((i) => ({
      product: i.prod._id,
      productName: i.prod.name,
      sku: i.prod.sku,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      costPrice: i.prod.costPrice,
      lineTotal: Number((i.quantity * i.unitPrice).toFixed(2)),
    }));
    const subtotal = Number(items.reduce((s, i) => s + i.lineTotal, 0).toFixed(2));
    const totalAmount = Number((subtotal + sSeed.tax - sSeed.discount).toFixed(2));

    const sale = await Sale.create({
      invoiceNumber: sSeed.invoiceNumber,
      customerName: sSeed.customerName,
      customerEmail: sSeed.customerEmail,
      paymentMethod: sSeed.paymentMethod,
      items,
      subtotal,
      tax: sSeed.tax,
      discount: sSeed.discount,
      totalAmount,
      status: 'COMPLETED',
      saleDate: sSeed.saleDate,
      notes: 'Sample sales order (Demo)',
      createdBy: managerUser._id,
      isDemo: true,
    });

    for (const item of items) {
      const prod = sSeed.items.find((x) => x.prod.sku === item.sku).prod;
      txRecords.push({
        product: item.product,
        type: 'SALE',
        quantity: item.quantity,
        quantityDelta: -item.quantity,
        previousStock: prod.stockQuantity + item.quantity,
        newStock: prod.stockQuantity,
        referenceType: 'SALE',
        referenceId: sale._id,
        referenceNumber: sale.invoiceNumber,
        reason: `Sale ${sale.invoiceNumber} to ${sale.customerName}`,
        performedBy: managerUser._id,
        isDemo: true,
        createdAt: sSeed.saleDate,
        updatedAt: sSeed.saleDate,
      });
    }
  }

  // 7. Additional manual stock movements (STOCK_IN, STOCK_OUT, ADJUSTMENT, TRANSFER)
  const existingTxCount = await InventoryTransaction.countDocuments();
  if (existingTxCount === 0) {
    txRecords.push(
      {
        product: prodBySku['ELC-MON-103']._id,
        type: 'STOCK_OUT',
        quantity: 3,
        quantityDelta: -3,
        previousStock: 8,
        newStock: 5,
        referenceType: 'MANUAL',
        reason: 'Issued to Packing Station B',
        performedBy: managerUser._id,
        isDemo: true,
        createdAt: monthsAgo(0, 5),
        updatedAt: monthsAgo(0, 5),
      },
      {
        product: prodBySku['WHS-SHF-402']._id,
        type: 'TRANSFER',
        quantity: 6,
        quantityDelta: 0,
        previousStock: 24,
        newStock: 24,
        referenceType: 'TRANSFER',
        fromLocation: 'Main Warehouse - Zone A',
        toLocation: 'Overflow Annex - Zone C',
        reason: 'Stock transfer: Main Warehouse - Zone A -> Overflow Annex - Zone C',
        performedBy: managerUser._id,
        isDemo: true,
        createdAt: monthsAgo(0, 6),
        updatedAt: monthsAgo(0, 6),
      },
      {
        product: prodBySku['PKG-WRP-503']._id,
        type: 'ADJUSTMENT',
        quantity: 2,
        quantityDelta: -2,
        previousStock: 8,
        newStock: 6,
        referenceType: 'MANUAL',
        reason: 'Cycle count reconciliation — damaged rolls written off',
        performedBy: adminUser._id,
        isDemo: true,
        createdAt: monthsAgo(0, 8),
        updatedAt: monthsAgo(0, 8),
      }
    );
  }

  if (txRecords.length > 0) {
    await InventoryTransaction.insertMany(txRecords);
  }

  console.log(
    `[Seed] Demo data ready: ${categories.length} categories, ${suppliers.length} suppliers, ${products.length} products.`
  );
  return { seeded: true };
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  connectDatabase()
    .then(() => seedDatabase({ force }))
    .then(() => disconnectDatabase())
    .then(() => {
      console.log('[Seed] Done.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}

module.exports = {
  seedDatabase,
};
