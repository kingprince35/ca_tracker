import { ReactNode, useState } from "react";

// ── Badge ──────────────────────────────────────────────────────────────────────
const STATUS_STYLES: Record<string, string> = {
  Active: "bg-green-50 text-green-800 border border-green-200",
  Inactive: "bg-gray-100 text-gray-600 border border-gray-200",
  Completed: "bg-green-50 text-green-800 border border-green-200",
  "In Progress": "bg-blue-50 text-blue-800 border border-blue-200",
  Pending: "bg-amber-50 text-amber-800 border border-amber-200",
  Overdue: "bg-red-50 text-red-800 border border-red-200",
  Open: "bg-amber-50 text-amber-800 border border-amber-200",
  Resolved: "bg-green-50 text-green-800 border border-green-200",
  Replied: "bg-blue-50 text-blue-800 border border-blue-200",
  Cancelled: "bg-gray-100 text-gray-600 border border-gray-200",
  High: "bg-red-50 text-red-800 border border-red-200",
  Medium: "bg-amber-50 text-amber-800 border border-amber-200",
  Low: "bg-green-50 text-green-800 border border-green-200",
};

export function Badge({ label }: { label: string }) {
  const cls = STATUS_STYLES[label] || "bg-gray-100 text-gray-600 border border-gray-200";
  return (
    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${cls}`}>
      {label}
    </span>
  );
}

// ── Button ─────────────────────────────────────────────────────────────────────
type BtnVariant = "primary" | "secondary" | "danger" | "ghost";

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  size?: "sm" | "md";
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  className?: string;
}

const BTN_VARIANTS: Record<BtnVariant, string> = {
  primary: "bg-brand-500 text-white border border-brand-500 hover:bg-brand-600",
  secondary: "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50",
  danger: "bg-red-50 text-red-700 border border-red-300 hover:bg-red-100",
  ghost: "bg-transparent text-gray-500 border border-transparent hover:bg-gray-100",
};

export function Button({ children, onClick, variant = "primary", size = "md", disabled, type = "button", className = "" }: ButtonProps) {
  const sizeClass = size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm";
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 font-medium rounded-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${sizeClass} ${BTN_VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

// ── Card ───────────────────────────────────────────────────────────────────────
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white border border-gray-200 rounded-xl ${className}`}>
      {children}
    </div>
  );
}

// ── Metric Card ────────────────────────────────────────────────────────────────
export function MetricCard({ label, value, color = "" }: { label: string; value: number | string; color?: string }) {
  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className={`text-2xl font-semibold ${color}`}>{value}</div>
    </div>
  );
}

// ── Modal ──────────────────────────────────────────────────────────────────────
interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  width?: string;
}

export function Modal({ title, onClose, children, width = "max-w-lg" }: ModalProps) {
  return (
    <div
      className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`bg-white rounded-xl border border-gray-200 w-full ${width} max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none cursor-pointer bg-transparent border-none">
            x
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ── Form Field ─────────────────────────────────────────────────────────────────
export function FormField({ label, required, children, error }: { label: string; required?: boolean; children: ReactNode; error?: string }) {
  return (
    <div className="mb-3.5">
      <label className="block text-xs font-medium text-gray-600 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}

// ── Input ──────────────────────────────────────────────────────────────────────
export function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent ${className}`}
    />
  );
}

// ── Select ─────────────────────────────────────────────────────────────────────
export function Select({ className = "", children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select
      {...props}
      className={`w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500 ${className}`}
    >
      {children}
    </select>
  );
}

// ── Textarea ───────────────────────────────────────────────────────────────────
export function Textarea({ className = "", ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-y min-h-[80px] ${className}`}
    />
  );
}

// ── Search Bar ─────────────────────────────────────────────────────────────────
export function SearchBar({ value, onChange, placeholder = "Search..." }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
      </svg>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500 w-64"
      />
    </div>
  );
}

// ── Table ──────────────────────────────────────────────────────────────────────
interface Column<T> {
  key: string;
  label: string;
  render?: (value: any, row: T) => ReactNode;
  wrap?: boolean;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  onRowClick?: (row: T) => void;
  emptyText?: string;
}

export function Table<T extends { id?: number | string }>({ columns, data, onRowClick, emptyText = "No records found." }: TableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b border-gray-100">
            {columns.map((col) => (
              <th key={col.key} className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 whitespace-nowrap">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="text-center py-10 text-gray-400 text-sm">
                {emptyText}
              </td>
            </tr>
          )}
          {data.map((row, i) => (
            <tr
              key={(row as any).id ?? i}
              onClick={() => onRowClick?.(row)}
              className={`border-b border-gray-50 ${onRowClick ? "cursor-pointer hover:bg-gray-50" : ""}`}
            >
              {columns.map((col) => (
                <td key={col.key} className={`px-4 py-3 ${col.wrap ? "" : "whitespace-nowrap"}`}>
                  {col.render ? col.render((row as any)[col.key], row) : (row as any)[col.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Page Header ────────────────────────────────────────────────────────────────
export function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {action}
    </div>
  );
}

// ── Loading ────────────────────────────────────────────────────────────────────
export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      <span className="ml-2 text-sm text-gray-500">Loading...</span>
    </div>
  );
}

// ── Error Message ──────────────────────────────────────────────────────────────
export function ErrorMessage({ message }: { message: any }) {
  const text = Array.isArray(message)
    ? message.map((e: any) => e?.msg || JSON.stringify(e)).join(", ")
    : typeof message === "object" && message !== null
    ? JSON.stringify(message)
    : String(message ?? "An error occurred.");
  return (
    <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
      {text}
    </div>
  );
}

// ── Confirm Dialog ─────────────────────────────────────────────────────────────
export function useConfirm() {
  return (message: string): Promise<boolean> => {
    return new Promise((resolve) => {
      resolve(window.confirm(message));
    });
  };
}

// ── Pagination ─────────────────────────────────────────────────────────────────
export function Pagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-gray-100">
      <Button variant="secondary" size="sm" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
        Previous
      </Button>
      <span className="text-sm text-gray-500">
        Page {page} of {totalPages}
      </span>
      <Button variant="secondary" size="sm" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>
        Next
      </Button>
    </div>
  );
}
