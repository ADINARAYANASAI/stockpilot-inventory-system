import api from './api';

export async function getPurchases(params = {}) {
  const res = await api.get('/purchases', { params });
  return {
    items: res.data.data,
    pagination: res.data.meta,
  };
}

export async function getPurchaseById(id) {
  const res = await api.get(`/purchases/${id}`);
  return res.data.data;
}

export async function createPurchase(payload) {
  const res = await api.post('/purchases', payload);
  return res.data.data;
}
