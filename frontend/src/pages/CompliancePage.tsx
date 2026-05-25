import { useState, useEffect, useCallback } from "react";
import { complianceApi, clientsApi, exportApi, assistantApi } from "@/services/api";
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
  const [reminderText, setReminderText] = useState<string | null>(null);
  const [reminderLoading, setReminderLoading] = useState(false);
  const [penaltyModal, setPenaltyModal] = useState(false);
  const [penaltyForm, setPenaltyForm] = useState({ filing_type: "", days_late: "", tax_amount: "", turnover_lakh: "", income_above_5_lakh: "true" });
  const [penaltyResult, setPenaltyResult] = useState<any>(null);
  const [penaltyLoading, setPenaltyLoading] = useState(false);
  const [penaltyError, setPenaltyError] = useState("");
  const [noticeModal, setNoticeModal] = useState(false);
  const [noticeText, setNoticeText] = useState("");
  const [noticeResult, setNoticeResult] = useState<any>(null);
  const [noticeLoading, setNoticeLoading] = useState(false);
  const [sendingEmails, setSendingEmails] = useState(false);
  const [emailResult, setEmailResult] = useState<any>(null);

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

  const openPenaltyCalc = (row?: any) => {
    setPenaltyForm({
      filing_type: row?.compliance_type || "",
      days_late: row ? String(Math.max(0, -Math.floor((new Date(row.due_date).getTime() - Date.now()) / 86400000))) : "",
      tax_amount: "", turnover_lakh: "", income_above_5_lakh: "true",
    });
    setPenaltyResult(null);
    setPenaltyError("");
    setPenaltyModal(true);
  };

  const calcPenalty = async () => {
    if (!penaltyForm.filing_type) { setPenaltyError("Select a filing type."); return; }
    const days = parseInt(penaltyForm.days_late);
    if (isNaN(days) || days < 0) { setPenaltyError("Enter valid days late (0 or more)."); return; }
    setPenaltyLoading(true); setPenaltyError("");
    try {
      const res = await assistantApi.calculatePenalty({
        filing_type: penaltyForm.filing_type,
        days_late: days,
        tax_amount: penaltyForm.tax_amount ? parseFloat(penaltyForm.tax_amount) : undefined,
        turnover_lakh: penaltyForm.turnover_lakh ? parseFloat(penaltyForm.turnover_lakh) : undefined,
        income_above_5_lakh: penaltyForm.income_above_5_lakh === "true",
      });
      setPenaltyResult(res.data);
    } catch (e: any) {
      setPenaltyError(e?.response?.data?.detail || "Calculation failed.");
    } finally {
      setPenaltyLoading(false);
    }
  };

  const explainNotice = async () => {
    if (!noticeText.trim() || noticeText.trim().length < 20) { alert("Please paste the full notice text."); return; }
    setNoticeLoading(true); setNoticeResult(null);
    try {
      const res = await assistantApi.explainNotice(noticeText);
      setNoticeResult(res.data);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Could not analyse notice.");
    } finally {
      setNoticeLoading(false);
    }
  };

  const sendEmailReminders = async () => {
    setSendingEmails(true); setEmailResult(null);
    try {
      const res = await assistantApi.sendReminders();
      setEmailResult(res.data);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Failed to send reminders.");
    } finally {
      setSendingEmails(false);
    }
  };

  const generateReminder = async (id: number) => {
    setReminderLoading(true);
    try {
      const res = await assistantApi.generateReminder(id);
      setReminderText(res.data.message);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Could not generate reminder.");
    } finally {
      setReminderLoading(false);
    }
  };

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
      key: "id", label: "Actions",
      render: (_: any, row: any) => (
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="secondary" onClick={() => openEdit(row)}>Update</Button>
          {row.status !== "Completed" && (
            <Button size="sm" variant="ghost" onClick={() => generateReminder(row.id)}>Remind</Button>
          )}
          {row.status === "Overdue" && (
            <Button size="sm" variant="ghost" onClick={() => openPenaltyCalc(row)}>Penalty</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Compliance Tracker"
        action={
          <div className="flex gap-2 flex-wrap">
            <Button variant="ghost" onClick={() => { setNoticeText(""); setNoticeResult(null); setNoticeModal(true); }}>
              Notice Explainer
            </Button>
            <Button variant="ghost" onClick={() => openPenaltyCalc()}>
              Penalty Calculator
            </Button>
            {(isAdmin || isStaff) && (
              <Button variant="secondary" onClick={sendEmailReminders} disabled={sendingEmails}>
                {sendingEmails ? "Sending..." : "Send Email Reminders"}
              </Button>
            )}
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

      {reminderLoading && (
        <Modal title="Generating Reminder..." onClose={() => {}}>
          <div className="flex justify-center py-8"><LoadingSpinner /></div>
        </Modal>
      )}

      {reminderText && (
        <Modal title="AI Reminder Message" onClose={() => setReminderText(null)}>
          <p className="text-xs text-gray-500 mb-3">Copy and send this via WhatsApp, SMS, or email to your client.</p>
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-800 leading-relaxed mb-4 whitespace-pre-wrap">
            {reminderText}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(reminderText!); alert("Copied!"); }}>
              Copy to Clipboard
            </Button>
            <Button variant="secondary" onClick={() => setReminderText(null)}>Close</Button>
          </div>
        </Modal>
      )}

      {/* Email reminders result */}
      {emailResult && (
        <Modal title="Email Reminders Sent" onClose={() => setEmailResult(null)}>
          {!emailResult.email_configured && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4 text-sm text-amber-800">
              SMTP not configured in .env — emails were not actually sent. Configure SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, EMAIL_FROM to enable real emails.
            </div>
          )}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[["Sent", emailResult.sent, "text-green-600"], ["Skipped", emailResult.skipped, "text-amber-600"], ["No Email", emailResult.no_email, "text-gray-500"]].map(([label, val, cls]) => (
              <div key={String(label)} className="bg-gray-50 rounded-lg p-3 text-center">
                <div className={`text-2xl font-semibold ${cls}`}>{val}</div>
                <div className="text-xs text-gray-500">{label}</div>
              </div>
            ))}
          </div>
          {/* Show first error reason if all failed */}
          {emailResult.sent === 0 && emailResult.skipped > 0 && emailResult.results[0]?.error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3 text-xs text-red-800">
              <strong>Error:</strong> {emailResult.results[0].error}
            </div>
          )}
          <div className="max-h-48 overflow-y-auto">
            {emailResult.results.map((r: any, i: number) => (
              <div key={i} className="py-1.5 border-b border-gray-50">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-700 font-medium">{r.client}</span>
                  <span className="text-gray-500 mx-2 flex-1 truncate">{r.filing}</span>
                  <span className={r.status === "sent" ? "text-green-600" : r.status === "no_email" ? "text-gray-400" : "text-red-600 font-medium"}>{r.status}</span>
                </div>
                {r.error && <div className="text-xs text-red-500 mt-0.5 pl-0 truncate">{r.error}</div>}
              </div>
            ))}
          </div>
          <div className="flex justify-end mt-4">
            <Button variant="secondary" onClick={() => setEmailResult(null)}>Close</Button>
          </div>
        </Modal>
      )}

      {/* Penalty Calculator */}
      {penaltyModal && (
        <Modal title="Penalty Calculator" onClose={() => setPenaltyModal(false)}>
          <p className="text-xs text-gray-500 mb-4">Calculate estimated late filing penalties under Indian tax laws.</p>
          <FormField label="Filing Type" required>
            <Select value={penaltyForm.filing_type} onChange={(e) => setPenaltyForm(p => ({ ...p, filing_type: e.target.value }))}>
              <option value="">Select filing type</option>
              {COMPLIANCE_TYPES.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </FormField>
          <FormField label="Days Late" required>
            <Input type="number" value={penaltyForm.days_late} onChange={(e) => setPenaltyForm(p => ({ ...p, days_late: e.target.value }))} placeholder="e.g. 30" />
          </FormField>
          <FormField label="Tax / TDS Amount (Rs.)">
            <Input type="number" value={penaltyForm.tax_amount} onChange={(e) => setPenaltyForm(p => ({ ...p, tax_amount: e.target.value }))} placeholder="For interest calculation (optional)" />
          </FormField>
          <FormField label="Annual Turnover (Lakh Rs.)">
            <Input type="number" value={penaltyForm.turnover_lakh} onChange={(e) => setPenaltyForm(p => ({ ...p, turnover_lakh: e.target.value }))} placeholder="For GST Annual Return cap (optional)" />
          </FormField>
          {penaltyForm.filing_type.toLowerCase().includes("itr") && (
            <FormField label="Income above Rs.5 Lakh?">
              <Select value={penaltyForm.income_above_5_lakh} onChange={(e) => setPenaltyForm(p => ({ ...p, income_above_5_lakh: e.target.value }))}>
                <option value="true">Yes (Rs.5,000 fee)</option>
                <option value="false">No (Rs.1,000 fee)</option>
              </Select>
            </FormField>
          )}
          {penaltyError && <div className="mb-3"><ErrorMessage message={penaltyError} /></div>}
          <div className="flex justify-end gap-2 mb-4">
            <Button variant="secondary" onClick={() => setPenaltyModal(false)}>Cancel</Button>
            <Button onClick={calcPenalty} disabled={penaltyLoading}>{penaltyLoading ? "Calculating..." : "Calculate"}</Button>
          </div>

          {penaltyResult && (
            <div className="border-t border-gray-100 pt-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3">
                <div className="text-xs text-red-600 mb-1">Total Estimated Penalty</div>
                <div className="text-2xl font-bold text-red-700">Rs. {penaltyResult.total_penalty.toLocaleString("en-IN")}</div>
              </div>
              <div className="space-y-2 mb-3">
                {penaltyResult.breakdown.map((b: any, i: number) => (
                  <div key={i} className="bg-gray-50 rounded-lg p-3">
                    <div className="flex justify-between items-start">
                      <div className="text-xs font-medium text-gray-800">{b.item}</div>
                      <div className="text-sm font-semibold text-gray-900 ml-2">Rs. {b.amount.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">{b.note}</div>
                  </div>
                ))}
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800">
                <span className="font-medium">AI Note: </span>{penaltyResult.ai_note}
              </div>
              <p className="text-xs text-gray-400 mt-2">Note: These are estimates. Actual penalties may vary. Please verify with your CA.</p>
            </div>
          )}
        </Modal>
      )}

      {/* Notice Explainer */}
      {noticeModal && (
        <Modal title="Notice Explainer" onClose={() => setNoticeModal(false)}>
          <p className="text-xs text-gray-500 mb-3">Paste the full text of a government notice (GST, Income Tax, TDS, ROC, etc.) and get a plain-English explanation.</p>
          {!noticeResult ? (
            <>
              <FormField label="Notice Text" required>
                <textarea
                  className="w-full border border-gray-200 rounded-lg p-3 text-sm text-gray-800 h-40 resize-none focus:outline-none focus:ring-2 focus:ring-brand-300"
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value)}
                  placeholder="Paste the complete notice text here..."
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setNoticeModal(false)}>Cancel</Button>
                <Button onClick={explainNotice} disabled={noticeLoading}>{noticeLoading ? "Analysing..." : "Explain Notice"}</Button>
              </div>
            </>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-xs text-gray-500">Notice Type</span>
                  <div className="font-semibold text-gray-900">{noticeResult.notice_type}</div>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                  noticeResult.urgency === "Critical" ? "bg-red-100 text-red-700" :
                  noticeResult.urgency === "High" ? "bg-orange-100 text-orange-700" :
                  noticeResult.urgency === "Medium" ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
                }`}>{noticeResult.urgency} Urgency</span>
              </div>
              <div className="bg-blue-50 rounded-lg p-3 mb-3 text-sm text-blue-900">{noticeResult.plain_explanation}</div>
              {noticeResult.key_points?.length > 0 && (
                <div className="mb-3">
                  <div className="text-xs font-medium text-gray-600 mb-2">Key Points</div>
                  <ul className="space-y-1">
                    {noticeResult.key_points.map((p: string, i: number) => (
                      <li key={i} className="text-xs text-gray-700 flex gap-2"><span className="text-brand-500">•</span>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="bg-red-50 rounded-lg p-3">
                  <div className="text-xs text-red-600 font-medium mb-1">Reply Deadline</div>
                  <div className="text-sm text-red-800">{noticeResult.reply_deadline}</div>
                </div>
                <div className="bg-green-50 rounded-lg p-3">
                  <div className="text-xs text-green-600 font-medium mb-1">Recommended Action</div>
                  <div className="text-sm text-green-800">{noticeResult.recommended_action}</div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setNoticeResult(null)}>Analyse Another</Button>
                <Button variant="secondary" onClick={() => setNoticeModal(false)}>Close</Button>
              </div>
            </div>
          )}
        </Modal>
      )}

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
