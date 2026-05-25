// ── TasksPage ──────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from "react";
import { tasksApi, queriesApi, usersApi, clientsApi, documentsApi, auditApi, assistantApi } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import {
  PageHeader, Button, Card, Table, Badge, SearchBar, Modal,
  FormField, Input, Select, Textarea, LoadingSpinner, ErrorMessage, Pagination, useConfirm,
} from "@/components/ui";
import { format } from "date-fns";

export function TasksPage() {
  const { isAdmin, isStaff } = useAuth();
  const confirm = useConfirm();
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [clients, setClients] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await tasksApi.list({ search, status: statusFilter || undefined, priority: priorityFilter || undefined, page, page_size: PAGE_SIZE });
      setItems(res.data.items);
      setTotal(res.data.total);
    } catch { setItems([]); }
    finally { setLoading(false); }
  }, [search, statusFilter, priorityFilter, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { clientsApi.list({ page_size: 100 }).then((r) => setClients(r.data.items || [])); }, []);

  const openAdd = () => { setForm({ status: "Open", priority: "Medium" }); setEditing(null); setError(""); setShowModal(true); };
  const openEdit = (t: any) => { setForm({ ...t, due_date: t.due_date ? t.due_date.slice(0, 10) : "" }); setEditing(t); setError(""); setShowModal(true); };
  const set = (f: string) => (e: any) => setForm((p: any) => ({ ...p, [f]: e.target.value }));

  const save = async () => {
    if (!form.title?.trim()) { setError("Task title is required."); return; }
    setSaving(true); setError("");
    try {
      if (editing) await tasksApi.update(editing.id, form);
      else await tasksApi.create(form);
      setShowModal(false); load();
    } catch (e: any) { setError(e?.response?.data?.detail || "Failed to save."); }
    finally { setSaving(false); }
  };

  const del = async (t: any) => {
    if (!(await confirm(`Delete task "${t.title}"?`))) return;
    try { await tasksApi.delete(t.id); load(); } catch { alert("Could not delete."); }
  };

  const columns = [
    { key: "title", label: "Task", wrap: true, render: (v: string) => <span className="font-medium text-gray-900">{v}</span> },
    { key: "client", label: "Client", render: (_: any, r: any) => r.client?.name || "—" },
    { key: "priority", label: "Priority", render: (v: string) => <Badge label={v} /> },
    { key: "status", label: "Status", render: (v: string) => <Badge label={v} /> },
    { key: "due_date", label: "Due Date", render: (v: string) => v ? format(new Date(v), "dd MMM yyyy") : "—" },
    { key: "assigned_to", label: "Assigned To", render: (_: any, r: any) => r.assigned_to?.name || "—" },
    {
      key: "id", label: "Actions",
      render: (_: any, r: any) => (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>Edit</Button>
          {isAdmin && <Button size="sm" variant="danger" onClick={() => del(r)}>Delete</Button>}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Tasks" action={<Button onClick={openAdd}>Add Task</Button>} />
      <div className="flex gap-3 mb-4 flex-wrap">
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-36">
          <option value="">All Status</option><option>Open</option><option>In Progress</option><option>Completed</option><option>Cancelled</option>
        </Select>
        <Select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }} className="w-32">
          <option value="">All Priority</option><option>High</option><option>Medium</option><option>Low</option>
        </Select>
      </div>
      <Card>{loading ? <LoadingSpinner /> : <Table columns={columns} data={items} emptyText="No tasks found." />}<Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={setPage} /></Card>

      {showModal && (
        <Modal title={editing ? "Edit Task" : "Add New Task"} onClose={() => setShowModal(false)}>
          <FormField label="Task Title" required><Input value={form.title || ""} onChange={set("title")} placeholder="What needs to be done?" /></FormField>
          <FormField label="Client (optional)">
            <Select value={form.client_id || ""} onChange={(e) => setForm((p: any) => ({ ...p, client_id: e.target.value ? Number(e.target.value) : null }))}>
              <option value="">No specific client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Priority"><Select value={form.priority || "Medium"} onChange={set("priority")}><option>High</option><option>Medium</option><option>Low</option></Select></FormField>
            <FormField label="Status"><Select value={form.status || "Open"} onChange={set("status")}><option>Open</option><option>In Progress</option><option>Completed</option><option>Cancelled</option></Select></FormField>
          </div>
          <FormField label="Due Date"><Input type="date" value={form.due_date || ""} onChange={set("due_date")} /></FormField>
          <FormField label="Description / Notes"><Textarea value={form.description || ""} onChange={set("description")} placeholder="Any details or instructions..." /></FormField>
          {error && <div className="mb-3"><ErrorMessage message={error} /></div>}
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save Task"}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── QueriesPage ────────────────────────────────────────────────────────────────
export function QueriesPage() {
  const { isAdmin, isStaff, isClient } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [viewItem, setViewItem] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [clients, setClients] = useState<any[]>([]);
  const [replyText, setReplyText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [suggestingReply, setSuggestingReply] = useState(false);

  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await queriesApi.list({ status: statusFilter || undefined, page, page_size: PAGE_SIZE });
      setItems(res.data.items);
      setTotal(res.data.total);
    } catch { setItems([]); }
    finally { setLoading(false); }
  }, [statusFilter, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { clientsApi.list({ page_size: 100 }).then((r) => setClients(r.data.items || [])); }, []);

  const submitQuery = async () => {
    if (!form.subject?.trim() || !form.description?.trim()) { setError("Subject and description are required."); return; }
    if (!form.client_id) { setError("Please select a client."); return; }
    setSaving(true); setError("");
    try {
      await queriesApi.create(form);
      setShowNew(false); load();
    } catch (e: any) { setError(e?.response?.data?.detail || "Failed to submit."); }
    finally { setSaving(false); }
  };

  const sendReply = async () => {
    if (!replyText.trim()) return;
    try {
      await queriesApi.reply(viewItem.id, replyText);
      setViewItem(null); load();
    } catch { alert("Failed to send reply."); }
  };

  const resolve = async (id: number) => {
    try { await queriesApi.resolve(id); setViewItem(null); load(); } catch { alert("Failed."); }
  };

  const suggestReply = async () => {
    if (!viewItem) return;
    setSuggestingReply(true);
    try {
      const res = await assistantApi.suggestReply(viewItem.id);
      setReplyText(res.data.suggested_reply);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Could not generate suggestion.");
    } finally {
      setSuggestingReply(false);
    }
  };

  const columns = [
    { key: "client", label: "Client", render: (_: any, r: any) => <span className="font-medium">{r.client?.name || "—"}</span> },
    { key: "subject", label: "Subject", wrap: true },
    { key: "raised_by", label: "Raised By", render: (_: any, r: any) => r.raised_by?.name || "—" },
    { key: "created_at", label: "Date", render: (v: string) => format(new Date(v), "dd MMM yyyy") },
    { key: "status", label: "Status", render: (v: string) => <Badge label={v} /> },
    { key: "id", label: "View", render: (_: any, r: any) => <Button size="sm" variant="secondary" onClick={() => { setViewItem(r); setReplyText(r.reply || ""); }}>Open</Button> },
  ];

  return (
    <div>
      <PageHeader title="Client Queries" action={<Button onClick={() => { setForm({ client_id: clients[0]?.id }); setShowNew(true); setError(""); }}>Raise a Query</Button>} />
      <p className="text-sm text-gray-500 mb-4">Track questions raised by clients and replies from your team.</p>
      <div className="flex gap-3 mb-4">
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-36">
          <option value="">All Status</option><option>Open</option><option>Replied</option><option>Resolved</option>
        </Select>
      </div>
      <Card>{loading ? <LoadingSpinner /> : <Table columns={columns} data={items} emptyText="No queries found." />}<Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={setPage} /></Card>

      {showNew && (
        <Modal title="Raise a New Query" onClose={() => setShowNew(false)}>
          <FormField label="Client" required>
            <Select value={form.client_id || ""} onChange={(e) => setForm((p: any) => ({ ...p, client_id: Number(e.target.value) }))}>
              <option value="">Select client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Subject" required><Input value={form.subject || ""} onChange={(e) => setForm((p: any) => ({ ...p, subject: e.target.value }))} placeholder="Brief subject of your query" /></FormField>
          <FormField label="Query Description" required><Textarea value={form.description || ""} onChange={(e) => setForm((p: any) => ({ ...p, description: e.target.value }))} placeholder="Describe your question in detail..." /></FormField>
          {error && <div className="mb-3"><ErrorMessage message={error} /></div>}
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={submitQuery} disabled={saving}>{saving ? "Submitting..." : "Submit Query"}</Button>
          </div>
        </Modal>
      )}

      {viewItem && (
        <Modal title="Query Details" onClose={() => setViewItem(null)}>
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-gray-900">{viewItem.subject}</h4>
              <Badge label={viewItem.status} />
            </div>
            <p className="text-xs text-gray-500 mb-3">{viewItem.client?.name} &middot; {format(new Date(viewItem.created_at), "dd MMM yyyy")}</p>
            <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-700 mb-4">{viewItem.description}</div>
            {viewItem.reply && (
              <div>
                <p className="text-xs font-medium text-blue-700 mb-1">Reply from CA team:</p>
                <div className="bg-blue-50 rounded-lg p-3 text-sm text-blue-900">{viewItem.reply}</div>
              </div>
            )}
          </div>
          {(isAdmin || isStaff) && viewItem.status !== "Resolved" && (
            <div>
              <FormField label="Your Reply">
                <div className="flex justify-end mb-1">
                  <Button size="sm" variant="ghost" onClick={suggestReply} disabled={suggestingReply}>
                    {suggestingReply ? "Generating..." : "✨ Suggest Reply"}
                  </Button>
                </div>
                <Textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Type your reply to the client..." />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => resolve(viewItem.id)}>Mark as Resolved</Button>
                <Button onClick={sendReply}>Send Reply</Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

// ── TeamPage ───────────────────────────────────────────────────────────────────
export function TeamPage() {
  const { user: currentUser } = useAuth();
  const confirm = useConfirm();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [resetTarget, setResetTarget] = useState<any>(null);
  const [resetPw, setResetPw] = useState("");
  const [resetPwConfirm, setResetPwConfirm] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSaving, setResetSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try { const r = await usersApi.list(); setUsers(r.data); } catch { setUsers([]); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openAdd = () => { setForm({ role: "staff" }); setEditing(null); setError(""); setShowModal(true); };
  const openEdit = (u: any) => { setForm({ name: u.name, phone: u.phone, role: u.role, is_active: u.is_active }); setEditing(u); setError(""); setShowModal(true); };
  const set = (f: string) => (e: any) => setForm((p: any) => ({ ...p, [f]: e.target.value }));

  const save = async () => {
    if (!form.name?.trim()) { setError("Name is required."); return; }
    if (!editing && !form.email?.trim()) { setError("Email is required."); return; }
    if (!editing && (!form.password || form.password.length < 8)) { setError("Password must be at least 8 characters."); return; }
    setSaving(true); setError("");
    try {
      if (editing) await usersApi.update(editing.id, form);
      else await usersApi.create(form);
      setShowModal(false); load();
    } catch (e: any) { setError(e?.response?.data?.detail || "Failed to save."); }
    finally { setSaving(false); }
  };

  const deactivate = async (u: any) => {
    if (!(await confirm(`Deactivate ${u.name}? They will not be able to log in.`))) return;
    try { await usersApi.deactivate(u.id); load(); } catch (e: any) { alert(e?.response?.data?.detail || "Failed."); }
  };

  const openResetPw = (u: any) => { setResetTarget(u); setResetPw(""); setResetPwConfirm(""); setResetError(""); };

  const doResetPw = async () => {
    if (resetPw.length < 8) { setResetError("Password must be at least 8 characters."); return; }
    if (resetPw !== resetPwConfirm) { setResetError("Passwords do not match."); return; }
    setResetSaving(true); setResetError("");
    try {
      await usersApi.resetPassword(resetTarget.id, resetPw);
      setResetTarget(null);
      alert(`Password reset successfully for ${resetTarget.name}.`);
    } catch (e: any) { setResetError(e?.response?.data?.detail || "Failed to reset password."); }
    finally { setResetSaving(false); }
  };

  const ROLE_LABELS: Record<string, string> = { firm_admin: "Firm Admin", staff: "Staff", client: "Client", super_admin: "Super Admin" };

  const columns = [
    { key: "name", label: "Name", render: (v: string) => <span className="font-medium text-gray-900">{v}</span> },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "role", label: "Role", render: (v: string) => <span className="text-xs font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-800">{ROLE_LABELS[v] || v}</span> },
    { key: "is_active", label: "Status", render: (v: boolean) => <Badge label={v ? "Active" : "Inactive"} /> },
    {
      key: "id", label: "Actions",
      render: (_: any, r: any) => (
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>Edit</Button>
          {r.id !== currentUser?.id && (
            <Button size="sm" variant="ghost" onClick={() => openResetPw(r)}>Reset Password</Button>
          )}
          {r.is_active && r.id !== currentUser?.id && (
            <Button size="sm" variant="danger" onClick={() => deactivate(r)}>Deactivate</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Team Members" action={<Button onClick={openAdd}>Add Member</Button>} />
      <p className="text-sm text-gray-500 mb-3">Manage who has access to your firm's tracker. Firm Admins have full access. Staff have limited access. Clients can only see their own data.</p>
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 mb-4 text-xs text-amber-800">
        To give a client access to their own portal, add them here with the <span className="font-semibold">Client</span> role and share their login credentials with them.
      </div>
      <Card>{loading ? <LoadingSpinner /> : <Table columns={columns} data={users} emptyText="No team members found." />}</Card>

      {showModal && (
        <Modal title={editing ? "Edit Team Member" : "Add New Team Member"} onClose={() => setShowModal(false)}>
          <FormField label="Full Name" required><Input value={form.name || ""} onChange={set("name")} placeholder="e.g. Priya Mehta" /></FormField>
          {!editing && (
            <>
              <FormField label="Email Address" required><Input type="email" value={form.email || ""} onChange={set("email")} placeholder="staff@yourfirm.com" /></FormField>
              <FormField label="Password" required><Input type="password" value={form.password || ""} onChange={set("password")} placeholder="Min 8 characters" /></FormField>
            </>
          )}
          <FormField label="Phone Number"><Input value={form.phone || ""} onChange={set("phone")} placeholder="Mobile number" /></FormField>
          <FormField label="Role">
            <Select value={form.role || "staff"} onChange={set("role")}>
              <option value="firm_admin">Firm Admin — Full access to all features</option>
              <option value="staff">Staff — Can view and update assigned work</option>
              <option value="client">Client — Can see only their own filings</option>
            </Select>
          </FormField>
          {editing && (
            <FormField label="Account Status">
              <Select value={form.is_active ? "true" : "false"} onChange={(e) => setForm((p: any) => ({ ...p, is_active: e.target.value === "true" }))}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Select>
            </FormField>
          )}
          {error && <div className="mb-3"><ErrorMessage message={error} /></div>}
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </Modal>
      )}

      {resetTarget && (
        <Modal title={`Reset Password — ${resetTarget.name}`} onClose={() => setResetTarget(null)}>
          <p className="text-sm text-gray-500 mb-4">
            Set a new password for <span className="font-medium text-gray-800">{resetTarget.name}</span>.
            Share it with them securely after resetting.
          </p>
          <FormField label="New Password" required>
            <Input type="password" value={resetPw} onChange={(e) => setResetPw(e.target.value)} placeholder="Minimum 8 characters" autoFocus />
          </FormField>
          <FormField label="Confirm New Password" required>
            <Input type="password" value={resetPwConfirm} onChange={(e) => setResetPwConfirm(e.target.value)} placeholder="Re-enter new password" />
          </FormField>
          {resetError && <div className="mb-3"><ErrorMessage message={resetError} /></div>}
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setResetTarget(null)}>Cancel</Button>
            <Button onClick={doResetPw} disabled={resetSaving}>{resetSaving ? "Resetting..." : "Reset Password"}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── DocumentsPage ──────────────────────────────────────────────────────────────
export function DocumentsPage() {
  const { isAdmin, isStaff } = useAuth();
  const confirm = useConfirm();
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClient, setSelectedClient] = useState<number | "">("");
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState("General");
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => { clientsApi.list({ page_size: 100 }).then((r) => setClients(r.data.items || [])); }, []);

  const loadDocs = async (clientId: number) => {
    setLoading(true);
    try { const r = await documentsApi.list(clientId); setDocs(r.data); } catch { setDocs([]); }
    finally { setLoading(false); }
  };

  const handleClientChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = Number(e.target.value);
    setSelectedClient(id || "");
    if (id) loadDocs(id);
    else setDocs([]);
  };

  const upload = async () => {
    if (!file || !selectedClient) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category);
      fd.append("description", description);
      await documentsApi.upload(selectedClient as number, fd);
      setShowUpload(false); setFile(null); setDescription("");
      loadDocs(selectedClient as number);
    } catch (e: any) { alert(e?.response?.data?.detail || "Upload failed."); }
    finally { setUploading(false); }
  };

  const del = async (doc: any) => {
    if (!(await confirm(`Delete "${doc.file_name}"?`))) return;
    try { await documentsApi.delete(doc.id); loadDocs(selectedClient as number); } catch { alert("Delete failed."); }
  };

  const CATEGORIES = ["General", "GST", "TDS", "Income Tax", "ROC", "Audit", "Bank Statement", "Balance Sheet", "Other"];

  return (
    <div>
      <PageHeader title="Documents" action={(isAdmin || isStaff) && selectedClient && <Button onClick={() => setShowUpload(true)}>Upload Document</Button>} />
      <p className="text-sm text-gray-500 mb-4">Securely store and access client documents.</p>

      <div className="mb-4">
        <Select value={selectedClient} onChange={handleClientChange} className="w-80">
          <option value="">Select a client to view documents</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.pan})</option>)}
        </Select>
      </div>

      {selectedClient && (
        <Card>
          {loading ? <LoadingSpinner /> : (
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">File Name</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Category</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Size</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Uploaded By</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Date</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {docs.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400 text-sm">No documents uploaded yet.</td></tr>}
                {docs.map((d) => (
                  <tr key={d.id} className="border-b border-gray-50">
                    <td className="px-4 py-3 font-medium text-blue-700">{d.file_name}</td>
                    <td className="px-4 py-3 text-gray-600">{d.category}</td>
                    <td className="px-4 py-3 text-gray-500">{d.file_size_kb ? `${d.file_size_kb} KB` : "—"}</td>
                    <td className="px-4 py-3 text-gray-600">{d.uploaded_by?.name || "—"}</td>
                    <td className="px-4 py-3 text-gray-500">{format(new Date(d.created_at), "dd MMM yyyy")}</td>
                    <td className="px-4 py-3">
                      {(isAdmin || isStaff) && <Button size="sm" variant="danger" onClick={() => del(d)}>Delete</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {showUpload && (
        <Modal title="Upload Document" onClose={() => setShowUpload(false)}>
          <FormField label="Select File" required>
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm text-gray-700" />
            <p className="text-xs text-gray-400 mt-1">Allowed: PDF, Excel, Word, JPG, PNG, ZIP. Max 10 MB.</p>
          </FormField>
          <FormField label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </FormField>
          <FormField label="Description (optional)">
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. GST return Apr 2026" />
          </FormField>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setShowUpload(false)}>Cancel</Button>
            <Button onClick={upload} disabled={!file || uploading}>{uploading ? "Uploading..." : "Upload"}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── AuditPage ──────────────────────────────────────────────────────────────────
export function AuditPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    auditApi.list(100).then((r) => setLogs(r.data)).catch(() => setLogs([])).finally(() => setLoading(false));
  }, []);

  const ACTION_LABELS: Record<string, string> = {
    login: "Logged in", create_client: "Added client", update_client: "Updated client",
    delete_client: "Deleted client", create_compliance: "Added filing", update_compliance: "Updated filing",
    create_task: "Created task", upload_document: "Uploaded document", create_user: "Added team member",
    change_password: "Changed password",
  };

  return (
    <div>
      <PageHeader title="Activity Log" />
      <p className="text-sm text-gray-500 mb-4">A record of all actions taken in the system.</p>
      <Card>
        {loading ? <LoadingSpinner /> : (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Date & Time</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">User</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Action</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 && <tr><td colSpan={4} className="text-center py-8 text-gray-400">No activity recorded yet.</td></tr>}
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-gray-50">
                  <td className="px-4 py-2.5 text-gray-500 whitespace-nowrap">{format(new Date(l.created_at), "dd MMM yyyy, HH:mm")}</td>
                  <td className="px-4 py-2.5 font-medium text-gray-800">{l.user?.name || "System"}</td>
                  <td className="px-4 py-2.5 text-gray-700">{ACTION_LABELS[l.action] || l.action}</td>
                  <td className="px-4 py-2.5 text-gray-500 text-xs">{l.details || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
