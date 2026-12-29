import axios from "axios";
import { isLocalDemo, demoAdapter } from "../lib/demo.js";

const api = axios.create({
  baseURL: isLocalDemo ? "/api" : import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  ...(isLocalDemo ? { adapter: demoAdapter } : {}),
});

const publicAuth = url => url === "/auth/login" || url === "/auth/signup";

api.interceptors.request.use(config => {
  const token = localStorage.getItem("token");
  if (token && !publicAuth(config.url)) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Do not treat a failed login as an expired authenticated session, or clear a newer session.
api.interceptors.response.use(res => res, error => {
  const token = localStorage.getItem("token");
  const authorization = error.config?.headers?.Authorization;
  if (error.response?.status === 401 && token && !publicAuth(error.config?.url)
      && authorization === `Bearer ${token}`) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("/login");
  }
  return Promise.reject(error);
});

export default api;
