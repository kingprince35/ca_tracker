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
  register: (data: { firm_name: string; name: string; email: string; password: string; registration_code: string }) =>
    api.post("/auth/register", data),
  me: () => api.get("/auth/me"),
  changePassword: (data: { current_password: string; new_password: string }) =>
    api.post("/auth/change-password", data),
  forgotPassword: (email: string) =>
    api.post<{ message: string; reset_url: string | null; expires_in?: string }>("/auth/forgot-password", { email }),
  resetPassword: (token: string, new_password: string) =>
    api.post("/auth/reset-password", { token, new_password }),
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
  resetPassword: (id: number, new_password: string) =>
    api.post(`/users/${id}/reset-password`, { new_password }),
};

// ── Documents ──────────────────────────────────────────────────────────────────
export const documentsApi = {
  list: (clientId: number) => api.get(`/documents/${clientId}`),
  upload: (clientId: number, formData: FormData) =>
    api.post(`/documents/${clientId}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  delete: (id: number) => api.delete(`/documents/${id}`),
  download: (id: number) => api.get(`/documents/file/${id}`, { responseType: "blob" }),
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

// ── Assistant ──────────────────────────────────────────────────────────────────
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export const assistantApi = {
  chat: (messages: ChatMessage[]) =>
    api.post<{ reply: string }>("/assistant/chat", { messages }),
  dailyBriefing: () =>
    api.get<{ briefing: string }>("/assistant/daily-briefing"),
  generateReminder: (complianceId: number) =>
    api.post<{ message: string }>("/assistant/generate-reminder", { compliance_id: complianceId }),
  suggestReply: (queryId: number) =>
    api.post<{ suggested_reply: string }>("/assistant/suggest-reply", { query_id: queryId }),
  clientSummary: (clientId: number) =>
    api.post<{ summary: string; stats: Record<string, number> }>(`/assistant/client-summary/${clientId}`),
  healthScore: (clientId: number) =>
    api.get<{ score: number; grade: string; label: string; overdue: number; pending: number; completed: number; open_queries: number }>(`/assistant/health-score/${clientId}`),
  calculatePenalty: (data: { filing_type: string; days_late: number; turnover_lakh?: number; tax_amount?: number; income_above_5_lakh?: boolean }) =>
    api.post<{ filing_type: string; days_late: number; breakdown: { item: string; amount: number; note: string }[]; total_penalty: number; ai_note: string }>("/assistant/calculate-penalty", data),
  explainNotice: (notice_text: string) =>
    api.post<{ notice_type: string; plain_explanation: string; key_points: string[]; reply_deadline: string; recommended_action: string; urgency: string }>("/assistant/explain-notice", { notice_text }),
  sendReminders: () =>
    api.post<{ sent: number; skipped: number; no_email: number; email_configured: boolean; results: any[] }>("/assistant/send-reminders"),
};

// ── Super Admin ────────────────────────────────────────────────────────────────
export const superAdminApi = {
  stats: () => api.get<{ total_firms: number; active_firms: number; total_users: number; total_clients: number; total_compliances: number }>("/superadmin/stats"),
  listFirms: () => api.get<any[]>("/superadmin/firms"),
  createFirm: (data: { firm_name: string; admin_name: string; admin_email: string; admin_password: string }) =>
    api.post("/superadmin/firms", data),
  toggleFirm: (firmId: number) => api.patch(`/superadmin/firms/${firmId}/toggle`),
};

export default api;
