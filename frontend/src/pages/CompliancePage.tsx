import { useState, useEffect, useCallback } from "react";
import { complianceApi, clientsApi, exportApi } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import {
  PageHeader, Button, Card, Table, Badge, SearchBar, Modal,
  FormField, Input, Select, Textarea, LoadingSpinner, ErrorMessage, Pagination,
} from "@/components/ui";
import { format, differenceInDays } from "date-fns";

const COMPLIANCE_TYPES = [
  "GST Return - GSTR-1",
  "GST Return - GSTR-3B",
  "GST Return - GSTR-9 (Annual)",
  "GST Return - GSTR-9C (Reconciliation)",
  "TDS Return - 24Q (Salary)",
  "TDS Return - 26Q (Non-salary)",
  "TDS Return - 27Q (NRI payments)",
  "Income Tax Return - ITR-1",
  "Income Tax Return - ITR-2",
  "Income Tax Return - ITR-3",
  "Income Tax Return - ITR-4",
  "Income Tax Return - ITR-5",
  "Income Tax Return - ITR-6",
  "Advance Tax - Q1 (15 Jun)",
  "Advance Tax - Q2 (15 Sep)",
  "Advance Tax - Q3 (15 Dec)",
  "Advance Tax - Q4 (15 Mar)",
  "ROC Filing - Annual Return",
  "ROC Filing - Financial Statements",
  "Statutory Audit",
  "Tax Audit - 44AB",
  "Transfer Pricing Audit - 92E",
  "PF Return - Monthly",
  "ESI Return - Monthly",
  "PT Return",
  "Other",
];

export default function CompliancePage() {
  const { isAdmin, isStaff } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [clients, setClients] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const PAGE_SIZE = 25;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await complianceApi.list({
        search, status: statusFilter || undefined,
        compliance_type: typeFilter || undefined,
        page, page_size: PAGE_SIZE,
      });
      setItems(res.data.items);
      setTotal(res.data.total);
    } catch { setItems([]); }
    finally { setLoading(false); }
  }, [search, statusFilter, typeFilter, page]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (isAdmin || isStaff) {
      clientsApi.list({ page_size: 100 }).then((r) => setClients(r.data.items || []));
    }
  }, [isAdmin, isStaff]);

  const openAdd = () => {
    setForm({ status: "Pending", is_recurring: false });
    setEditing(null);
    setError("");
    setShowModal(true);
  };

  const openEdit = (item: any) => {
    setForm({
      ...item,
      due_date: item.due_date ? item.due_date.slice(0, 10) : "",
      filing_date: item.filing_date ? item.filing_date.slice(0, 10) : "",
    });
    setEditing(item);
    setError("");
    setShowModal(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await complianceApi.update(editing.id, form);
      } else {
        if (!form.client_id) { setError("Please select a client."); setSaving(false); return; }
        if (!form.compliance_type) { setError("Please select compliance type."); setSaving(false); return; }
        if (!form.due_date) { setError("Due date is required."); setSaving(false); return; }
        await complianceApi.create(form);
      }
      setShowModal(false);
      load();
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await exportApi.complianceExcel({ status: statusFilter || undefined });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `compliance_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
    } catch { alert("Export failed."); }
    finally { setExporting(false); }
  };

  const set = (field: string) => (e: any) => setForm((p: any) => ({ ...p, [field]: e.target.value }));

  const columns = [
    {
      key: "client", label: "Client",
      render: (_: any, row: any) => <span className="font-medium text-gray-900">{row.client?.name || "—"}</span>,
    },
    { key: "compliance_type", label: "Filing Type" },
    { key: "period", label: "Period" },
    {
      key: "due_date", label: "Due Date",
      render: (v: string, row: any) => {
        if (!v) return "—";
        const d = differenceInDays(new Date(v), new Date());
        const color = row.status === "Completed" ? "text-gray-400" : d < 0 ? "text-red-600 font-medium" : d <= 7 ? "text-amber-600 font-medium" : "text-gray-700";
        return <span className={color}>{format(new Date(v), "dd MMM yyyy")}</span>;
      },
    },
    {
      key: "filing_date", label: "Filed On",
      render: (v: string) => v ? <span className="text-green-700">{format(new Date(v), "dd MMM yyyy")}</span> : <span className="text-gray-400">Not yet filed</span>,
    },
    { key: "status", label: "Status", render: (v: string) => <Badge label={v} /> },
    {
      key: "remarks", label: "Remarks", wrap: true,
      render: (v: string) => <span className="text-xs text-gray-500">{v || "—"}</span>,
    },
    {
      key: "id", label: "Action",
      render: (_: any, row: any) => (
        <Button size="sm" variant="secondary" onClick={() => openEdit(row)}>Update</Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Compliance Tracker"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={handleExport} disabled={exporting}>
              {exporting ? "Downloading..." : "Download Excel"}
            </Button>
            {isAdmin && <Button onClick={openAdd}>Add Filing</Button>}
          </div>
        }
      />

      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 mb-4 text-sm text-amber-800">
        Overdue filings are automatically marked in red. Keep this list updated to avoid penalties.
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search client or filing type..." />
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-36">
          <option value="">All Status</option>
          <option>Pending</option>
          <option>In Progress</option>
          <option>Completed</option>
          <option>Overdue</option>
        </Select>
        <Select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="w-56">
          <option value="">All Filing Types</option>
          {COMPLIANCE_TYPES.map((t) => <option key={t}>{t}</option>)}
        </Select>
        <span className="text-xs text-gray-400 ml-auto">{total} record{total !== 1 ? "s" : ""}</span>
      </div>

      <Card>
        {loading ? <LoadingSpinner /> : <Table columns={columns} data={items} emptyText="No compliance records found." />}
        <Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={setPage} />
      </Card>

      {showModal && (
        <Modal title={editing ? "Update Filing Status" : "Add New Filing"} onClose={() => setShowModal(false)}>
          {!editing && (
            <>
              <FormField label="Client" required>
                <Select value={form.client_id || ""} onChange={(e) => setForm((p: any) => ({ ...p, client_id: Number(e.target.value) }))}>
                  <option value="">Select client</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.pan})</option>)}
                </Select>
              </FormField>
              <FormField label="Filing Type" required>
                <Select value={form.compliance_type || ""} onChange={set("compliance_type")}>
                  <option value="">Select filing type</option>
                  {COMPLIANCE_TYPES.map((t) => <option key={t}>{t}</option>)}
                </Select>
              </FormField>
              <FormField label="Period" required>
                <Input value={form.period || ""} onChange={set("period")} placeholder="e.g. Apr 2026 or Q4 FY2025-26" />
              </FormField>
              <FormField label="Due Date" required>
                <Input type="date" value={form.due_date || ""} onChange={set("due_date")} />
              </FormField>
              <FormField label="Fees (Rs.)">
                <Input type="number" value={form.fees || ""} onChange={set("fees")} placeholder="0" />
              </FormField>
            </>
          )}

          <FormField label="Current Status">
            <Select value={form.status || "Pending"} onChange={set("status")}>
              <option>Pending</option>
              <option>In Progress</option>
              <option>Completed</option>
              <option>Overdue</option>
            </Select>
          </FormField>

          {(form.status === "Completed") && (
            <FormField label="Date Filed">
              <Input type="date" value={form.filing_date || ""} onChange={set("filing_date")} />
            </FormField>
          )}

          <FormField label="Remarks / Notes">
            <Textarea value={form.remarks || ""} onChange={set("remarks")} placeholder="Any notes, pending items, or client instructions..." />
          </FormField>

          {error && <div className="mb-3"><ErrorMessage message={error} /></div>}
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
