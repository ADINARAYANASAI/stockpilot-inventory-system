import api from './api';

export async function getReport(type, params = {}) {
  const res = await api.get(`/reports/${type}`, { params });
  return res.data.data;
}

export async function exportReportCsv(type, params = {}) {
  const res = await api.get(`/reports/${type}/export`, {
    params,
    responseType: 'blob',
  });
  return res.data;
}
