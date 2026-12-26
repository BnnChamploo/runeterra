import axios from 'axios';
import { getApiBaseUrl } from './config';

const API_BASE_URL = getApiBaseUrl();
const baseURL = API_BASE_URL || '/api';

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    if (API_BASE_URL && !config.url.startsWith('/api') && !config.url.startsWith('http')) {
      config.url = '/api' + (config.url.startsWith('/') ? config.url : '/' + config.url);
    }
    const token = localStorage.getItem('token');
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
    if (error.response?.status === 401) {
      const hadToken = Boolean(localStorage.getItem('token'));
      localStorage.removeItem('token');
      localStorage.removeItem('creator');
      if (hadToken && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('authExpired'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
