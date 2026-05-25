import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Component, ReactNode } from "react";
import { AuthProvider, useAuth } from "@/context/AuthContext";

class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null };
  static getDerivedStateFromError(e: Error) { return { error: e.message }; }
  render() {
    if (this.state.error) return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
        <div className="bg-white border border-red-200 rounded-xl p-6 max-w-lg w-full">
          <h2 className="text-red-700 font-semibold mb-2">Something went wrong</h2>
          <p className="text-sm text-gray-600 mb-4">{this.state.error}</p>
          <button className="text-sm text-blue-600 underline" onClick={() => { this.setState({ error: null }); window.location.href = "/dashboard"; }}>
            Go back to Dashboard
          </button>
        </div>
      </div>
    );
    return this.props.children;
  }
}
import { AppLayout } from "@/components/layout/AppLayout";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import DashboardPage from "@/pages/DashboardPage";
import ClientsPage from "@/pages/ClientsPage";
import CompliancePage from "@/pages/CompliancePage";
import {
  TasksPage, QueriesPage, TeamPage, DocumentsPage, AuditPage,
} from "@/pages/OtherPages";
import SuperAdminPage from "@/pages/SuperAdminPage";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <AppLayout>{children}</AppLayout>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return <AppLayout>{children}</AppLayout>;
}

function StaffOrAdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isClient } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (isClient) return <Navigate to="/dashboard" replace />;
  return <AppLayout>{children}</AppLayout>;
}

function SuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "super_admin") return <Navigate to="/dashboard" replace />;
  return <AppLayout>{children}</AppLayout>;
}

export default function App() {
  return (
    <ErrorBoundary>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/clients" element={<StaffOrAdminRoute><ClientsPage /></StaffOrAdminRoute>} />
          <Route path="/compliance" element={<ProtectedRoute><CompliancePage /></ProtectedRoute>} />
          <Route path="/tasks" element={<StaffOrAdminRoute><TasksPage /></StaffOrAdminRoute>} />
          <Route path="/queries" element={<ProtectedRoute><QueriesPage /></ProtectedRoute>} />
          <Route path="/documents" element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>} />
          <Route path="/team" element={<AdminRoute><TeamPage /></AdminRoute>} />
          <Route path="/audit" element={<AdminRoute><AuditPage /></AdminRoute>} />
          <Route path="/superadmin" element={<SuperAdminRoute><SuperAdminPage /></SuperAdminRoute>} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ErrorBoundary>
  );
}
