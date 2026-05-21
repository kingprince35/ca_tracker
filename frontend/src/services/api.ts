import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  headers: { "Content-Type": "application/json" },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally — redirect to login
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// ── Auth ───────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post("/auth/login", { email, password }),
  me: () => api.get("/auth/me"),
  changePassword: (data: { current_password: string; new_password: string }) =>
    api.post("/auth/change-password", data),
};

// ── Clients ────────────────────────────────────────────────────────────────────
export const clientsApi = {
  list: (params?: Record<string, any>) => api.get("/clients", { params }),
  get: (id: number) => api.get(`/clients/${id}`),
  create: (data: any) => api.post("/clients", data),
  update: (id: number, data: any) => api.put(`/clients/${id}`, data),
  delete: (id: number) => api.delete(`/clients/${id}`),
};

// ── Compliance ─────────────────────────────────────────────────────────────────
export const complianceApi = {
  list: (params?: Record<string, any>) => api.get("/compliance", { params }),
  create: (data: any) => api.post("/compliance", data),
  update: (id: number, data: any) => api.put(`/compliance/${id}`, data),
  delete: (id: number) => api.delete(`/compliance/${id}`),
};

// ── Tasks ──────────────────────────────────────────────────────────────────────
export const tasksApi = {
  list: (params?: Record<string, any>) => api.get("/tasks", { params }),
  create: (data: any) => api.post("/tasks", data),
  update: (id: number, data: any) => api.put(`/tasks/${id}`, data),
  delete: (id: number) => api.delete(`/tasks/${id}`),
};

// ── Queries ────────────────────────────────────────────────────────────────────
export const queriesApi = {
  list: (params?: Record<string, any>) => api.get("/queries", { params }),
  create: (data: any) => api.post("/queries", data),
  reply: (id: number, reply: string) => api.post(`/queries/${id}/reply`, { reply }),
  resolve: (id: number) => api.post(`/queries/${id}/resolve`),
};

// ── Users ──────────────────────────────────────────────────────────────────────
export const usersApi = {
  list: () => api.get("/users"),
  create: (data: any) => api.post("/users", data),
  update: (id: number, data: any) => api.put(`/users/${id}`, data),
  deactivate: (id: number) => api.delete(`/users/${id}`),
};

// ── Documents ──────────────────────────────────────────────────────────────────
export const documentsApi = {
  list: (clientId: number) => api.get(`/documents/${clientId}`),
  upload: (clientId: number, formData: FormData) =>
    api.post(`/documents/${clientId}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  delete: (id: number) => api.delete(`/documents/${id}`),
};

// ── Dashboard ──────────────────────────────────────────────────────────────────
export const dashboardApi = {
  stats: () => api.get("/dashboard/stats"),
};

// ── Export ─────────────────────────────────────────────────────────────────────
export const exportApi = {
  complianceExcel: (params?: Record<string, any>) =>
    api.get("/export/compliance/excel", { params, responseType: "blob" }),
  clientsExcel: () =>
    api.get("/export/clients/excel", { responseType: "blob" }),
};

// ── Audit ──────────────────────────────────────────────────────────────────────
export const auditApi = {
  list: (limit = 50) => api.get("/audit", { params: { limit } }),
};

export default api;
