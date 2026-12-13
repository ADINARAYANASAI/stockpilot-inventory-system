import api from './api';

export async function login(credentials) {
  const res = await api.post('/auth/login', credentials);
  return res.data.data;
}

export async function register(payload) {
  const res = await api.post('/auth/register', payload);
  return res.data.data;
}

export async function logout() {
  const res = await api.post('/auth/logout');
  return res.data;
}

export async function getProfile() {
  const res = await api.get('/auth/profile');
  return res.data.data;
}

export async function updateProfile(payload) {
  const res = await api.put('/auth/profile', payload);
  return res.data.data;
}

export async function changePassword(payload) {
  const res = await api.put('/auth/change-password', payload);
  return res.data;
}
