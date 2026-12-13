const request = require('supertest');
const { app, registerAndLogin } = require('./helpers');

describe('Authentication & Profile API', () => {
  it('registers a new user, hashes password, and returns JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Morgan',
      email: 'alex@stockpilot.io',
      password: 'Password123',
      jobTitle: 'Warehouse Lead',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('alex@stockpilot.io');
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('rejects duplicate email registration', async () => {
    await registerAndLogin({ email: 'dup@stockpilot.io' });
    const res = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'dup@stockpilot.io',
      password: 'Password123',
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    const { credentials } = await registerAndLogin({ email: 'login@stockpilot.io' });

    const validRes = await request(app).post('/api/auth/login').send({
      email: credentials.email,
      password: credentials.password,
    });
    expect(validRes.statusCode).toBe(200);
    expect(validRes.body.data.token).toBeDefined();

    const invalidRes = await request(app).post('/api/auth/login').send({
      email: credentials.email,
      password: 'WrongPassword999',
    });
    expect(invalidRes.statusCode).toBe(401);
    expect(invalidRes.body.success).toBe(false);
  });

  it('protects private routes and serves profile with valid token', async () => {
    const unauth = await request(app).get('/api/auth/profile');
    expect(unauth.statusCode).toBe(401);

    const { token } = await registerAndLogin({ email: 'profile@stockpilot.io' });
    const profileRes = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`);

    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.body.data.email).toBe('profile@stockpilot.io');

    const updateRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name', jobTitle: 'Senior Ops' });

    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.name).toBe('Updated Name');
  });
});
