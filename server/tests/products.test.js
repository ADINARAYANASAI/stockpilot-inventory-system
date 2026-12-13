const request = require('supertest');
const { app, registerAndLogin, createBaseEntities } = require('./helpers');

describe('Product Management API', () => {
  it('supports full product CRUD, SKU uniqueness, filtering, and validation', async () => {
    const { token } = await registerAndLogin();
    const { category, supplier } = await createBaseEntities(token);

    // Create product
    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Thermal Barcode Printer',
        sku: 'PRT-1001',
        brand: 'Epson',
        category: category._id,
        supplier: supplier._id,
        costPrice: 120,
        sellingPrice: 199,
        stockQuantity: 25,
        minStockThreshold: 5,
        unit: 'pcs',
      });

    expect(createRes.statusCode).toBe(201);
    const product = createRes.body.data;
    expect(product.sku).toBe('PRT-1001');
    expect(product.stockStatus).toBe('in_stock');

    // Duplicate SKU should fail with 409
    const dupRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Another Printer',
        sku: 'prt-1001',
        brand: 'Epson',
        category: category._id,
        supplier: supplier._id,
        costPrice: 100,
        sellingPrice: 150,
        stockQuantity: 10,
        minStockThreshold: 3,
        unit: 'pcs',
      });
    expect(dupRes.statusCode).toBe(409);

    // Invalid negative cost price should fail with 400
    const invalidRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bad Product',
        sku: 'BAD-1',
        brand: 'Test',
        category: category._id,
        supplier: supplier._id,
        costPrice: -10,
        sellingPrice: 20,
        unit: 'pcs',
      });
    expect(invalidRes.statusCode).toBe(400);

    // List & search
    const listRes = await request(app)
      .get('/api/products?search=Thermal&stockStatus=in_stock')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    // Update product
    const updateRes = await request(app)
      .put(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ sellingPrice: 215, stockQuantity: 3 });

    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.sellingPrice).toBe(215);
    expect(updateRes.body.data.stockStatus).toBe('low_stock');

    // Delete product
    const delRes = await request(app)
      .delete(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.statusCode).toBe(200);

    const getDeleted = await request(app)
      .get(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getDeleted.statusCode).toBe(404);
  });
});
