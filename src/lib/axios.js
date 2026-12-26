import axios from 'axios';
import { cacheApiResponse, getCachedApiResponse, addToSyncQueue } from './offlineStore';
import toast from 'react-hot-toast';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  async (response) => {
    if (typeof window !== 'undefined' && response.config.method === 'get') {
      await cacheApiResponse(response.config.url, response.data);
    }
    return response;
  },
  async (error) => {
    const { config, response } = error;
    if (typeof window === 'undefined') {
      return Promise.reject(error);
    }

    if (response && response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }

    if (!response && config) {
      if (config.method === 'get') {
        const cachedData = await getCachedApiResponse(config.url);
        if (cachedData) {
          toast.success('Using cached data (Offline)', { id: 'offline-get' });
          return { data: cachedData, status: 200, config, headers: {}, request: {} };
        }
      } else if (['post', 'put', 'patch', 'delete'].includes(config.method)) {
        await addToSyncQueue(config.url, config.method, config.data);
        toast.success('Action saved locally. Will sync when online.', {
          icon: '📦',
          duration: 4000,
        });
        return { data: { offlineQueued: true }, status: 202, config };
      }
    }

    return Promise.reject(error);
  }
);

export default api;
