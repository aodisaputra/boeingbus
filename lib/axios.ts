import axios from "axios";
import { beginServerRequest, endServerRequest } from "./server-activity";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000",
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    beginServerRequest();
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    endServerRequest();
    return response;
  },
  (error) => {
    endServerRequest();
    if (error.response?.status === 401) {
      console.warn("Unauthorized – redirecting to login");
    }

    return Promise.reject(error);
  }
);

export default api;
