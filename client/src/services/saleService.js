import api from './api';

export async function getSales(params = {}) {
  const res = await api.get('/sales', { params });
  return {
    items: res.data.data,
    pagination: res.data.meta,
  };
}

export async function getSaleById(id) {
  const res = await api.get(`/sales/${id}`);
  return res.data.data;
}

export async function createSale(payload) {
  const res = await api.post('/sales', payload);
  return res.data.data;
}
