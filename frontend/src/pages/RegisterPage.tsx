import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { Button, FormField, Input, ErrorMessage } from "@/components/ui";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ firm_name: "", name: "", email: "", password: "", confirm: "", registration_code: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (f: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [f]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.registration_code.trim()) { setError("Registration code is required."); return; }
    if (!form.firm_name.trim()) { setError("Firm name is required."); return; }
    if (!form.name.trim()) { setError("Your name is required."); return; }
    if (!form.email.trim()) { setError("Email is required."); return; }
    if (form.password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (form.password !== form.confirm) { setError("Passwords do not match."); return; }

    setError("");
    setLoading(true);
    try {
      const res = await authApi.register({
        firm_name: form.firm_name.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        registration_code: form.registration_code.trim(),
      });
      localStorage.setItem("token", res.data.access_token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      navigate("/dashboard");
      window.location.reload();
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(Array.isArray(detail) ? detail.map((d: any) => d?.msg || d).join(", ") : detail || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">CA Tracker</h1>
          <p className="text-sm text-gray-500 mt-1">Create your firm account</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="bg-brand-50 border border-brand-200 rounded-lg px-4 py-3 mb-5">
            <p className="text-sm font-medium text-brand-800 mb-1">This creates a Firm Admin account</p>
            <p className="text-xs text-brand-600">
              A registration code is required. Contact the platform administrator to get one.
              Staff and clients are added by the Admin from Team Members — they do not register here.
            </p>
          </div>
          <form onSubmit={handleSubmit}>
            <FormField label="Registration Code" required>
              <Input
                value={form.registration_code}
                onChange={set("registration_code")}
                placeholder="Enter the code provided by your administrator"
                autoFocus
              />
              <p className="text-xs text-gray-400 mt-1">Ask your system administrator for this code.</p>
            </FormField>

            <FormField label="CA Firm Name" required>
              <Input
                value={form.firm_name}
                onChange={set("firm_name")}
                placeholder="e.g. Sharma & Associates"
                autoFocus
              />
            </FormField>

            <FormField label="Your Full Name" required>
              <Input
                value={form.name}
                onChange={set("name")}
                placeholder="e.g. Rajesh Sharma"
              />
            </FormField>

            <FormField label="Email Address" required>
              <Input
                type="email"
                value={form.email}
                onChange={set("email")}
                placeholder="you@yourfirm.com"
              />
            </FormField>

            <FormField label="Password" required>
              <Input
                type="password"
                value={form.password}
                onChange={set("password")}
                placeholder="Minimum 8 characters"
              />
            </FormField>

            <FormField label="Confirm Password" required>
              <Input
                type="password"
                value={form.confirm}
                onChange={set("confirm")}
                placeholder="Re-enter your password"
              />
            </FormField>

            {error && <div className="mb-3"><ErrorMessage message={error} /></div>}

            <Button type="submit" disabled={loading} className="w-full justify-center">
              {loading ? "Creating account..." : "Create Account"}
            </Button>
          </form>

          <p className="text-xs text-gray-400 text-center mt-4">
            Already have an account?{" "}
            <Link to="/login" className="text-brand-500 hover:underline">Sign in</Link>
          </p>
        </div>

        <p className="text-xs text-gray-400 text-center mt-4">
          You will be registered as Firm Admin with full access.
        </p>
      </div>
    </div>
  );
}
