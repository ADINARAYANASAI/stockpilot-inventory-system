import axios from 'axios';

const TOKEN_KEY = 'stockpilot_token';
const USER_KEY = 'stockpilot_user';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      window.dispatchEvent(new CustomEvent('stockpilot:unauthorized'));
    }

    const message =
      error?.response?.data?.message ||
      error?.message ||
      'An unexpected network error occurred.';

    return Promise.reject(new Error(message));
  }
);

export { TOKEN_KEY, USER_KEY };
export default api;
