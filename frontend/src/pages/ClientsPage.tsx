import { useState, useEffect, useCallback } from "react";
import { clientsApi } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import {
  PageHeader, Button, Card, Table, Badge, SearchBar, Modal,
  FormField, Input, Select, LoadingSpinner, ErrorMessage, Pagination, useConfirm,
} from "@/components/ui";

const BUSINESS_TYPES = ["Private Ltd", "Public Ltd", "LLP", "Partnership", "Proprietorship", "Trust", "HUF", "Others"];
const INDIAN_STATES = [
  "Andhra Pradesh", "Gujarat", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh",
  "West Bengal", "Delhi", "Other",
];

const EMPTY_FORM = { name: "", pan: "", gstin: "", business_type: "Private Ltd", contact_person: "", phone: "", email: "", address: "", city: "", state: "", pincode: "", status: "Active" };

export default function ClientsPage() {
  const { isAdmin } = useAuth();
  const confirm = useConfirm();
  const [clients, setClients] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await clientsApi.list({ search, status: statusFilter || undefined, page, page_size: PAGE_SIZE });
      setClients(res.data.items);
      setTotal(res.data.total);
    } catch {
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setEditing(null);
    setError("");
    setShowModal(true);
  };

  const openEdit = (client: any) => {
    setForm({ ...client });
    setEditing(client);
    setError("");
    setShowModal(true);
  };

  const buildPayload = () => ({
    name: form.name?.trim() || null,
    pan: form.pan?.trim().toUpperCase() || null,
    gstin: form.gstin?.trim().toUpperCase() || null,
    business_type: form.business_type || null,
    contact_person: form.contact_person?.trim() || null,
    phone: form.phone?.trim() || null,
    email: form.email?.trim() || null,
    address: form.address?.trim() || null,
    city: form.city?.trim() || null,
    state: form.state || null,
    pincode: form.pincode?.trim() || null,
    status: form.status || "Active",
    assigned_to_id: form.assigned_to_id || null,
  });

  const save = async () => {
    if (!form.name?.trim()) { setError("Client name is required."); return; }
    if (!form.pan?.trim()) { setError("PAN number is required."); return; }
    if (form.pan.trim().length !== 10) { setError("PAN must be exactly 10 characters."); return; }
    if (form.gstin?.trim() && form.gstin.trim().length !== 15) { setError("GSTIN must be exactly 15 characters."); return; }
    setSaving(true);
    setError("");
    try {
      const payload = buildPayload();
      if (editing) {
        await clientsApi.update(editing.id, payload);
      } else {
        await clientsApi.create(payload);
      }
      setShowModal(false);
      load();
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      setError(Array.isArray(detail) ? detail.map((d: any) => d?.msg || d).join(", ") : detail || "Failed to save. Please check the details and try again.");
    } finally {
      setSaving(false);
    }
  };

  const del = async (client: any) => {
    const ok = await confirm(`Are you sure you want to delete "${client.name}"? This will remove all related compliance and task records.`);
    if (!ok) return;
    try {
      await clientsApi.delete(client.id);
      load();
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Could not delete client.");
    }
  };

  const set = (field: string) => (e: any) => setForm((p: any) => ({ ...p, [field]: e.target.value }));

  const columns = [
    {
      key: "name", label: "Client Name",
      render: (v: string, row: any) => (
        <div>
          <div className="font-medium text-gray-900">{v}</div>
          <div className="text-xs text-gray-400 font-mono">{row.pan}</div>
        </div>
      ),
    },
    { key: "business_type", label: "Business Type" },
    {
      key: "gstin", label: "GSTIN",
      render: (v: string) => <span className="font-mono text-xs text-gray-600">{v || "—"}</span>,
    },
    { key: "city", label: "City" },
    { key: "phone", label: "Phone" },
    {
      key: "status", label: "Status",
      render: (v: string) => <Badge label={v} />,
    },
    ...(isAdmin ? [{
      key: "id", label: "Actions",
      render: (_: any, row: any) => (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => openEdit(row)}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => del(row)}>Delete</Button>
        </div>
      ),
    }] : []),
  ];

  return (
    <div>
      <PageHeader
        title="Clients"
        action={isAdmin && <Button onClick={openAdd}>Add New Client</Button>}
      />

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, PAN, GSTIN..." />
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-36">
          <option value="">All Status</option>
          <option>Active</option>
          <option>Inactive</option>
        </Select>
        <span className="text-xs text-gray-400 ml-auto">{total} client{total !== 1 ? "s" : ""}</span>
      </div>

      <Card>
        {loading ? <LoadingSpinner /> : <Table columns={columns} data={clients} onRowClick={isAdmin ? openEdit : undefined} emptyText="No clients found. Add your first client to get started." />}
        <Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={setPage} />
      </Card>

      {showModal && (
        <Modal title={editing ? "Edit Client Details" : "Add New Client"} onClose={() => setShowModal(false)} width="max-w-2xl">
          <div className="grid grid-cols-2 gap-x-4">
            <div className="col-span-2">
              <FormField label="Client / Business Name" required>
                <Input value={form.name} onChange={set("name")} placeholder="e.g. Patel Industries Pvt Ltd" />
              </FormField>
            </div>
            <FormField label="PAN Number" required>
              <Input value={form.pan} onChange={set("pan")} placeholder="e.g. AABCP1234M" maxLength={10} className="uppercase" />
            </FormField>
            <FormField label="GSTIN">
              <Input value={form.gstin || ""} onChange={set("gstin")} placeholder="15-digit GSTIN" maxLength={15} className="uppercase" />
            </FormField>
            <FormField label="Business Type">
              <Select value={form.business_type || ""} onChange={set("business_type")}>
                {BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </FormField>
            <FormField label="Status">
              <Select value={form.status} onChange={set("status")}>
                <option>Active</option>
                <option>Inactive</option>
              </Select>
            </FormField>
            <FormField label="Contact Person Name">
              <Input value={form.contact_person || ""} onChange={set("contact_person")} placeholder="Person to contact" />
            </FormField>
            <FormField label="Phone Number">
              <Input value={form.phone || ""} onChange={set("phone")} placeholder="10-digit mobile number" maxLength={15} />
            </FormField>
            <FormField label="Email Address">
              <Input type="email" value={form.email || ""} onChange={set("email")} placeholder="accounts@company.com" />
            </FormField>
            <FormField label="City">
              <Input value={form.city || ""} onChange={set("city")} placeholder="City" />
            </FormField>
            <FormField label="State">
              <Select value={form.state || ""} onChange={set("state")}>
                <option value="">Select state</option>
                {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </FormField>
            <FormField label="Pincode">
              <Input value={form.pincode || ""} onChange={set("pincode")} placeholder="6-digit pincode" maxLength={6} />
            </FormField>
            <div className="col-span-2">
              <FormField label="Address">
                <Input value={form.address || ""} onChange={set("address")} placeholder="Street address" />
              </FormField>
            </div>
          </div>
          {error && <div className="mb-3"><ErrorMessage message={error} /></div>}
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save Client"}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
