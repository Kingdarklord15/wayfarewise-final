import axios from "axios";

export const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api";
export const TOKEN_KEY = "ww_token";

export function authHeader() {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const api = axios.create({ baseURL: API_BASE, headers: { "Content-Type": "application/json" }, timeout: 30000 });

api.interceptors.request.use((config) => {
  Object.assign(config.headers, authHeader());
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      window.dispatchEvent(new Event("ww:session-expired"));
    }
    return Promise.reject(error);
  }
);

export function errorMessage(error, fallback = "Something went wrong. Try again.") {
  if (!error?.response) return "Can't reach the WayfareWise server. Check that the backend is running on port 5000.";
  return error.response.data?.message || fallback;
}

export default api;
