import api from './api';

export async function getInventoryTransactions(params = {}) {
  const res = await api.get('/inventory/transactions', { params });
  return {
    items: res.data.data,
    pagination: res.data.meta,
  };
}

export async function getStockAlerts() {
  const res = await api.get('/inventory/alerts');
  return res.data.data;
}

export async function stockIn(payload) {
  const res = await api.post('/inventory/stock-in', payload);
  return res.data.data;
}

export async function stockOut(payload) {
  const res = await api.post('/inventory/stock-out', payload);
  return res.data.data;
}

export async function adjustStock(payload) {
  const res = await api.post('/inventory/adjust', payload);
  return res.data.data;
}

export async function transferStock(payload) {
  const res = await api.post('/inventory/transfer', payload);
  return res.data.data;
}
