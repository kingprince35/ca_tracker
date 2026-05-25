import { useState } from "react";
import { Link } from "react-router-dom";
import { authApi } from "@/services/api";
import { Button, FormField, Input, ErrorMessage } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ message: string; reset_url: string | null; expires_in?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError("Please enter your email address."); return; }
    setError("");
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setResult(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    if (result?.reset_url) {
      navigator.clipboard.writeText(result.reset_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">CA Tracker</h1>
          <p className="text-sm text-gray-500 mt-1">Reset your password</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          {!result ? (
            <form onSubmit={handleSubmit}>
              <p className="text-sm text-gray-600 mb-4">
                Enter your registered email. We'll generate a password reset link for you.
              </p>
              <FormField label="Email Address" required>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourfirm.com"
                  autoFocus
                />
              </FormField>
              {error && <div className="mb-3"><ErrorMessage message={error} /></div>}
              <Button type="submit" disabled={loading} className="w-full justify-center">
                {loading ? "Generating link..." : "Generate Reset Link"}
              </Button>
            </form>
          ) : (
            <div>
              {result.reset_url ? (
                <>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                      <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className="text-sm font-medium text-gray-800">Reset link generated!</p>
                  </div>

                  <p className="text-xs text-gray-500 mb-3">
                    Copy this link and open it in a browser to reset the password.
                    {result.expires_in && <span className="text-amber-600 font-medium"> Expires in {result.expires_in}.</span>}
                  </p>

                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-700 break-all mb-3 font-mono">
                    {result.reset_url}
                  </div>

                  <Button onClick={copyLink} className="w-full justify-center mb-3">
                    {copied ? "Copied!" : "Copy Reset Link"}
                  </Button>

                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
                    Share this link only with the account holder. Do not share publicly.
                  </p>
                </>
              ) : (
                <p className="text-sm text-gray-600">{result.message}</p>
              )}
            </div>
          )}

          <p className="text-xs text-gray-400 text-center mt-4">
            <Link to="/login" className="text-brand-500 hover:underline">Back to Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
