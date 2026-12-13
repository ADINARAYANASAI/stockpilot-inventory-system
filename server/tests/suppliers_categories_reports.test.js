const request = require('supertest');
const { app, registerAndLogin, createBaseEntities } = require('./helpers');

describe('Categories, Suppliers, Dashboard & Reports API', () => {
  it('enforces category/supplier relationship integrity and serves live analytics & CSV exports', async () => {
    const { token } = await registerAndLogin();
    const { category, supplier } = await createBaseEntities(token);

    // Create second category for reassignment
    const cat2Res = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Hardware Backup', description: 'Fallback category' });
    const category2 = cat2Res.body.data;

    // Create product linked to category & supplier
    await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Cat6 Cable Roll',
        sku: 'NET-777',
        brand: 'NetCore',
        category: category._id,
        supplier: supplier._id,
        costPrice: 50,
        sellingPrice: 90,
        stockQuantity: 10,
        minStockThreshold: 2,
        unit: 'rolls',
      });

    // Attempting to delete referenced category without reassignment must return 409
    const blockedCatDel = await request(app)
      .delete(`/api/categories/${category._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blockedCatDel.statusCode).toBe(409);

    // Attempting to delete referenced supplier must return 409
    const blockedSupDel = await request(app)
      .delete(`/api/suppliers/${supplier._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blockedSupDel.statusCode).toBe(409);

    // Supplier details must list associated products
    const supDetail = await request(app)
      .get(`/api/suppliers/${supplier._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(supDetail.statusCode).toBe(200);
    expect(supDetail.body.data.products.length).toBe(1);

    // Delete category WITH reassignment must succeed
    const reassignDel = await request(app)
      .delete(`/api/categories/${category._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reassignToCategoryId: category2._id });
    expect(reassignDel.statusCode).toBe(200);
    expect(reassignDel.body.data.reassignedCount).toBe(1);

    // Dashboard summary & charts reflect live DB metrics
    const dashSummary = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(dashSummary.statusCode).toBe(200);
    expect(dashSummary.body.data.kpis.totalProducts).toBe(1);
    expect(dashSummary.body.data.kpis.totalInventoryValue).toBe(500);

    const dashCharts = await request(app)
      .get('/api/dashboard/charts?months=6')
      .set('Authorization', `Bearer ${token}`);
    expect(dashCharts.statusCode).toBe(200);
    expect(dashCharts.body.data.monthlyActivity.length).toBe(6);

    // Reports JSON & CSV export
    const reportJson = await request(app)
      .get('/api/reports/inventory-valuation')
      .set('Authorization', `Bearer ${token}`);
    expect(reportJson.statusCode).toBe(200);
    expect(reportJson.body.data.summary.totalCostValue).toBe(500);

    const csvRes = await request(app)
      .get('/api/reports/current-inventory/export')
      .set('Authorization', `Bearer ${token}`);
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('NET-777');
  });
});
