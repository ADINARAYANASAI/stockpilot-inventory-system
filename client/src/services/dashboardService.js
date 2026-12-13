import api from './api';

export async function getDashboardSummary() {
  const res = await api.get('/dashboard/summary');
  return res.data.data;
}

export async function getDashboardCharts(months = 6) {
  const res = await api.get('/dashboard/charts', { params: { months } });
  return res.data.data;
}
