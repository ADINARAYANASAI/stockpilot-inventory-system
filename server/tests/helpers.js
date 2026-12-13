const request = require('supertest');
const app = require('../src/app');

async function registerAndLogin(overrides = {}) {
  const payload = {
    name: overrides.name || 'Test Manager',
    email: overrides.email || `manager_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@stockpilot.io`,
    password: overrides.password || 'Secret123!',
    jobTitle: overrides.jobTitle || 'Operations Lead',
  };

  const res = await request(app).post('/api/auth/register').send(payload);
  return {
    token: res.body.data.token,
    user: res.body.data.user,
    credentials: payload,
  };
}

async function createBaseEntities(token) {
  const catRes = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: `Electronics-${Math.random().toString(36).slice(2, 6)}`, description: 'Test category' });

  const supRes = await request(app)
    .post('/api/suppliers')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Apex Supply',
      companyName: 'Apex Supply Co.',
      contactPerson: 'Jane Doe',
      email: `sup_${Math.random().toString(36).slice(2, 6)}@apex.test`,
      phone: '+1-555-0100',
      address: '100 Main St, Austin, TX',
    });

  return {
    category: catRes.body.data,
    supplier: supRes.body.data,
  };
}

module.exports = {
  app,
  registerAndLogin,
  createBaseEntities,
};
