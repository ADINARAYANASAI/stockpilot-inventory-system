const request = require('supertest');
const { app, registerAndLogin, createBaseEntities } = require('./helpers');

describe('Purchases & Sales Workflows API', () => {
  it('creates purchases (increasing stock) and sales (decreasing stock & blocking overselling)', async () => {
    const { token } = await registerAndLogin();
    const { category, supplier } = await createBaseEntities(token);

    const pRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Shipping Carton Pack',
        sku: 'PKG-900',
        brand: 'PackRight',
        category: category._id,
        supplier: supplier._id,
        costPrice: 20,
        sellingPrice: 40,
        stockQuantity: 10,
        minStockThreshold: 5,
        unit: 'bundles',
      });
    const product = pRes.body.data;

    // 1. Purchase +15 units -> stock becomes 25
    const poRes = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${token}`)
      .send({
        supplierId: supplier._id,
        items: [{ productId: product._id, quantity: 15, unitCost: 20 }],
        tax: 10,
        discount: 5,
      });
    expect(poRes.statusCode).toBe(201);
    expect(poRes.body.data.totalAmount).toBe(305);

    // Verify stock is now 25
    let checkProd = await request(app)
      .get(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(checkProd.body.data.stockQuantity).toBe(25);

    // 2. Sale 12 units -> stock becomes 13
    const saleRes = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerName: 'BlueRidge Corp',
        paymentMethod: 'CARD',
        items: [{ productId: product._id, quantity: 12, unitPrice: 40 }],
        tax: 20,
      });
    expect(saleRes.statusCode).toBe(201);
    expect(saleRes.body.data.totalAmount).toBe(500);

    checkProd = await request(app)
      .get(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(checkProd.body.data.stockQuantity).toBe(13);

    // 3. Overselling 50 units when 13 available must fail with 400 and keep stock at 13
    const badSaleRes = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerName: 'Oversell Co',
        items: [{ productId: product._id, quantity: 50 }],
      });
    expect(badSaleRes.statusCode).toBe(400);

    checkProd = await request(app)
      .get(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(checkProd.body.data.stockQuantity).toBe(13);

    // 4. Invalid purchase (missing items) must fail with 400
    const badPoRes = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${token}`)
      .send({ supplierId: supplier._id, items: [] });
    expect(badPoRes.statusCode).toBe(400);
  });
});
