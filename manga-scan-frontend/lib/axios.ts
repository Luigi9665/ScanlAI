// lib/axios.ts
import axios, { AxiosRequestConfig } from "axios";

const normalizeBaseUrl = (url: string) => url.replace(/\/+$/, "");

// Estendi il tipo per poter usare _retry
interface RetryableRequest extends AxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error || !token) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

// Istanza raw di axios SOLO per il refresh (non passa per l'interceptor)
const refreshAxios = axios.create({
  baseURL: normalizeBaseUrl(process.env.NEXT_PUBLIC_API_URL ?? ""),
  headers: { "Content-Type": "application/json" },
});

export const axiosInstance = axios.create({
  baseURL: normalizeBaseUrl(process.env.NEXT_PUBLIC_API_URL ?? ""),
  headers: { "Content-Type": "application/json" },
});

// Interceptor REQUEST: aggiunge il Bearer token
axiosInstance.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("accessToken");
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Interceptor RESPONSE: gestisce il 401 e avvia il refresh
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as RetryableRequest;

    const isUnauthorized = error.response?.status === 401;
    const isNotRetried = originalRequest && !originalRequest._retry;
    const isNotRefreshCall = !originalRequest.url?.includes("/Auth/refresh");
    const isNotLoginCall = !originalRequest.url?.includes("/Auth/login");

    if (!isUnauthorized || !isNotRetried || !isNotRefreshCall || !isNotLoginCall) {
      return Promise.reject(error);
    }

    // Se c'è già un refresh in corso, metti la richiesta in coda
    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((newToken) => {
          if (originalRequest.headers) {
            originalRequest.headers["Authorization"] = `Bearer ${newToken}`;
          }
          return axiosInstance(originalRequest);
        })
        .catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = localStorage.getItem("refreshToken");

      if (!refreshToken) {
        throw new Error("No refresh token available");
      }

      // Usa refreshAxios (senza interceptor) per evitare loop
      const res = await refreshAxios.post<{
        accessToken: string;
        refreshToken: string;
        expiresAt: string;
      }>("/Auth/refresh", { refreshToken });

      const { accessToken: newAccessToken, refreshToken: newRefreshToken } = res.data;

      // Salva i nuovi token
      localStorage.setItem("accessToken", newAccessToken);
      localStorage.setItem("refreshToken", newRefreshToken);

      // Aggiorna l'header di default per le chiamate future
      axiosInstance.defaults.headers.common["Authorization"] = `Bearer ${newAccessToken}`;

      // Sblocca tutte le richieste in coda
      processQueue(null, newAccessToken);

      // Riprova la richiesta originale con il nuovo token
      if (originalRequest.headers) {
        originalRequest.headers["Authorization"] = `Bearer ${newAccessToken}`;
      }

      return axiosInstance(originalRequest);
    } catch (err) {
      processQueue(err, null);

      // Refresh fallito: pulisci i token e manda al login
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");

      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }

      return Promise.reject(err);
    } finally {
      // Resetta sempre il flag, anche in caso di errore
      isRefreshing = false;
    }
  },
);
