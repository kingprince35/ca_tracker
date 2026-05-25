import { useState, useEffect } from "react";
import { superAdminApi } from "@/services/api";
import {
  PageHeader, Button, Card, Badge, Modal, FormField,
  Input, LoadingSpinner, ErrorMessage,
} from "@/components/ui";
import { format } from "date-fns";

export default function SuperAdminPage() {
  const [stats, setStats] = useState<any>(null);
  const [firms, setFirms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ firm_name: "", admin_name: "", admin_email: "", admin_password: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState<any>(null);
  const [toggling, setToggling] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [statsRes, firmsRes] = await Promise.all([
        superAdminApi.stats(),
        superAdminApi.listFirms(),
      ]);
      setStats(statsRes.data);
      setFirms(firmsRes.data);
    } catch {
      setFirms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const set = (f: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [f]: e.target.value }));

  const createFirm = async () => {
    if (!form.firm_name.trim()) { setError("Firm name is required."); return; }
    if (!form.admin_name.trim()) { setError("Admin name is required."); return; }
    if (!form.admin_email.trim()) { setError("Admin email is required."); return; }
    if (form.admin_password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setSaving(true); setError("");
    try {
      const res = await superAdminApi.createFirm(form);
      setSuccessMsg(res.data);
      setShowModal(false);
      setForm({ firm_name: "", admin_name: "", admin_email: "", admin_password: "" });
      load();
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Failed to create firm.");
    } finally {
      setSaving(false);
    }
  };

  const toggleFirm = async (firmId: number) => {
    setToggling(firmId);
    try {
      await superAdminApi.toggleFirm(firmId);
      load();
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Failed to toggle firm.");
    } finally {
      setToggling(null);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <PageHeader
        title="Super Admin — All Firms"
        action={<Button onClick={() => { setShowModal(true); setError(""); }}>+ Add New Firm</Button>}
      />
      <p className="text-sm text-gray-500 mb-5">
        Manage all CA firms on this platform. Create new firms and share their admin credentials.
      </p>

      {/* Platform Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          {[
            { label: "Total Firms", value: stats.total_firms },
            { label: "Active Firms", value: stats.active_firms, color: "text-green-600" },
            { label: "Total Users", value: stats.total_users },
            { label: "Total Clients", value: stats.total_clients },
            { label: "Total Filings", value: stats.total_compliances },
          ].map((s) => (
            <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs text-gray-500 mb-1">{s.label}</div>
              <div className={`text-2xl font-semibold ${s.color || "text-gray-900"}`}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Success message after creating firm */}
      {successMsg && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-green-800">Firm created successfully!</p>
            <button onClick={() => setSuccessMsg(null)} className="text-green-500 hover:text-green-700 bg-transparent border-none cursor-pointer text-lg">×</button>
          </div>
          <p className="text-xs text-green-700 mb-2">Share these credentials with the CA firm owner:</p>
          <div className="bg-white rounded-lg border border-green-200 p-3 text-xs font-mono space-y-1">
            <div><span className="text-gray-500">Firm:</span> <span className="font-semibold">{successMsg.firm_name}</span></div>
            <div><span className="text-gray-500">Email:</span> {successMsg.admin_email}</div>
          </div>
        </div>
      )}

      {/* Firms Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">#</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Firm Name</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Status</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Users</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Clients</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Filings</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Created</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {firms.length === 0 && (
                <tr><td colSpan={8} className="text-center py-10 text-gray-400">No firms yet. Add your first firm.</td></tr>
              )}
              {firms.map((firm, i) => (
                <tr key={firm.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{firm.name}</td>
                  <td className="px-4 py-3"><Badge label={firm.is_active ? "Active" : "Inactive"} /></td>
                  <td className="px-4 py-3 text-gray-600">{firm.user_count}</td>
                  <td className="px-4 py-3 text-gray-600">{firm.client_count}</td>
                  <td className="px-4 py-3 text-gray-600">{firm.compliance_count}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                    {format(new Date(firm.created_at), "dd MMM yyyy")}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant={firm.is_active ? "danger" : "secondary"}
                      disabled={toggling === firm.id}
                      onClick={() => toggleFirm(firm.id)}
                    >
                      {toggling === firm.id ? "..." : firm.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Firm Modal */}
      {showModal && (
        <Modal title="Add New CA Firm" onClose={() => setShowModal(false)}>
          <p className="text-xs text-gray-500 mb-4">
            Enter the firm details and create login credentials for their Admin. Share these credentials with the CA firm owner.
          </p>
          <FormField label="CA Firm Name" required>
            <Input value={form.firm_name} onChange={set("firm_name")} placeholder="e.g. Sharma & Associates" autoFocus />
          </FormField>
          <FormField label="Admin Full Name" required>
            <Input value={form.admin_name} onChange={set("admin_name")} placeholder="e.g. Rajesh Sharma" />
          </FormField>
          <FormField label="Admin Email" required>
            <Input type="email" value={form.admin_email} onChange={set("admin_email")} placeholder="admin@sharma-associates.com" />
          </FormField>
          <FormField label="Admin Password" required>
            <Input type="password" value={form.admin_password} onChange={set("admin_password")} placeholder="Minimum 8 characters" />
            <p className="text-xs text-gray-400 mt-1">Share this password securely with the firm admin after creating.</p>
          </FormField>
          {error && <div className="mb-3"><ErrorMessage message={error} /></div>}
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={createFirm} disabled={saving}>{saving ? "Creating..." : "Create Firm"}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
