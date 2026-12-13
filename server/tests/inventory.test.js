const request = require('supertest');
const { app, registerAndLogin, createBaseEntities } = require('./helpers');

describe('Inventory Operations & Alerts API', () => {
  it('handles stock-in, stock-out, negative stock prevention, adjustments, transfers, and alerts', async () => {
    const { token } = await registerAndLogin();
    const { category, supplier } = await createBaseEntities(token);

    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Safety Vest',
        sku: 'SAF-001',
        brand: 'Vanguard',
        category: category._id,
        supplier: supplier._id,
        costPrice: 10,
        sellingPrice: 20,
        stockQuantity: 10,
        minStockThreshold: 8,
        unit: 'pcs',
      });
    const product = prodRes.body.data;

    // Stock In (+5 -> 15)
    const inRes = await request(app)
      .post('/api/inventory/stock-in')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product._id, quantity: 5, reason: 'Restock return' });
    expect(inRes.statusCode).toBe(201);
    expect(inRes.body.data.product.stockQuantity).toBe(15);

    // Stock Out (-10 -> 5, now low stock since threshold is 8)
    const outRes = await request(app)
      .post('/api/inventory/stock-out')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product._id, quantity: 10, reason: 'Issued to floor' });
    expect(outRes.statusCode).toBe(201);
    expect(outRes.body.data.product.stockQuantity).toBe(5);

    // Prevent negative stock (-20 when only 5 available)
    const negRes = await request(app)
      .post('/api/inventory/stock-out')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product._id, quantity: 20, reason: 'Too much' });
    expect(negRes.statusCode).toBe(400);

    // Low-stock alert should include product
    const alertRes = await request(app)
      .get('/api/inventory/alerts')
      .set('Authorization', `Bearer ${token}`);
    expect(alertRes.statusCode).toBe(200);
    expect(alertRes.body.data.lowStock.length).toBe(1);
    expect(alertRes.body.data.lowStock[0].sku).toBe('SAF-001');

    // Transfer stock record
    const transferRes = await request(app)
      .post('/api/inventory/transfer')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId: product._id,
        quantity: 2,
        fromLocation: 'Zone A',
        toLocation: 'Zone B',
      });
    expect(transferRes.statusCode).toBe(201);

    // Adjustment to 0 -> triggers out-of-stock alert
    const adjRes = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId: product._id,
        newQuantity: 0,
        reason: 'Cycle count discrepancy',
      });
    expect(adjRes.statusCode).toBe(201);
    expect(adjRes.body.data.product.stockQuantity).toBe(0);

    // Verify transaction ledger recorded all movements (opening + in + out + transfer + adjust = 5)
    const txRes = await request(app)
      .get(`/api/inventory/transactions?productId=${product._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(txRes.statusCode).toBe(200);
    expect(txRes.body.data.length).toBe(5);
  });
});
