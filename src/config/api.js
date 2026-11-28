// Centralized API Configuration for Next.js
import { rateLimitedRequest } from '../utils/rateLimiter';
import axios from 'axios';

// NEXT_PUBLIC_ prefix exposes this variable to the browser. An empty base keeps
// local and same-origin deployments on the Next.js API rewrite when no env var is set.
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';
export const API_REQUEST_TIMEOUT = 10000;

axios.defaults.timeout = API_REQUEST_TIMEOUT;

export const fetchWithTimeout = async (url, options = {}, timeoutMs = API_REQUEST_TIMEOUT) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
};

const API_ENDPOINTS = {
  // Authentication
  AUTH: {
    LOGIN: `${API_BASE_URL}/api/auth/login`,
    REGISTER_BUYER: `${API_BASE_URL}/api/auth/buyer/register`,
  },

  // Shopping
  SHOPPING: {
    PRODUCTS: `${API_BASE_URL}/api/shopping/products`,
    ADMIN_PRODUCTS: `${API_BASE_URL}/api/shopping/products/admin/products`,
    HERO: `${API_BASE_URL}/api/shopping/products/hero-offers`,
    ORDERS: `${API_BASE_URL}/api/shopping/orders`,
    STATS: `${API_BASE_URL}/api/shopping/stats`,
    CHECKOUT: `${API_BASE_URL}/api/shopping/checkout`,
    ORDER_STATUS: (merchantRequestId) => `${API_BASE_URL}/api/shopping/orders/status/${merchantRequestId}`,
  },

  // Gaming Codes
  GAMING: {
    CODES: `${API_BASE_URL}/api/gaming-codes`,
    PURCHASE: `${API_BASE_URL}/api/gaming-codes/purchase`,
    CODE_STATUS: (merchantRequestId) => `${API_BASE_URL}/api/gaming-codes/status/${merchantRequestId}`,
    GET_CODE: (identifier) => `${API_BASE_URL}/api/gaming-codes/${identifier}`,
    UPDATE_CODE: (identifier) => `${API_BASE_URL}/api/gaming-codes/${identifier}`,
    DELETE_CODE: (identifier) => `${API_BASE_URL}/api/gaming-codes/${identifier}`,
    ADD_INVENTORY: (identifier) => `${API_BASE_URL}/api/gaming-codes/${identifier}/inventory`,
    GET_INVENTORY: (identifier) => `${API_BASE_URL}/api/gaming-codes/${identifier}/inventory`,
  },

  // PC Parts
  PC_PARTS: {
    LIST: `${API_BASE_URL}/api/pc-parts`,
    ADMIN_LIST: `${API_BASE_URL}/api/pc-parts/admin`,
    GET_PART: (id) => `${API_BASE_URL}/api/pc-parts/${id}`,
    CREATE: `${API_BASE_URL}/api/pc-parts`,
    UPDATE: (id) => `${API_BASE_URL}/api/pc-parts/${id}`,
    DELETE: (id) => `${API_BASE_URL}/api/pc-parts/${id}`,
  },

  // File uploads
  UPLOADS: `${API_BASE_URL}/uploads`,
};

// Helper function to get full image URL
export const getImageUrl = (imagePath) => {
  if (!imagePath) return 'https://placehold.co/600x400?text=No+Image';
  if (typeof imagePath !== 'string') return imagePath;

  if (/^(https?:)?\/\//i.test(imagePath) || imagePath.startsWith('blob:') || imagePath.startsWith('data:')) {
    return imagePath;
  }

  if (imagePath.startsWith('/uploads')) {
    return `${API_BASE_URL}${imagePath}`;
  }

  if (imagePath.includes('/uploads')) {
    return imagePath.replace(/^https?:\/\/[^/]+/, API_BASE_URL);
  }

  return imagePath;
};

// Axios default configuration safely wrapped for SSR/RSC
export const getAxiosConfig = () => {
  // Check if window is defined to safely access localStorage on the client side
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  
  return {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  };
};

// Rate-limited axios wrapper
export const apiRequest = (axiosCall) => rateLimitedRequest(axiosCall);

export { API_ENDPOINTS };
export default API_ENDPOINTS;
