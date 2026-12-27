import { useState, type FormEvent } from 'react';
import { api, setStoredToken } from '../api/client';

interface LoginViewProps {
  onSuccess: (username: string) => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(username, password);
      setStoredToken(res.token);
      onSuccess(res.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F5F0] studio-grid-bg text-[#141413] flex items-center justify-center p-6 lg:p-12">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Editorial Showcase */}
        <div className="lg:col-span-7 space-y-8 animate-fade-up">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E6E4DC] bg-white px-3.5 py-1.5 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-mono text-[11px] font-medium text-[#57564F]">
              @apex_jee_academy · Official Graph API
            </span>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-5xl sm:text-6xl leading-[1.02] tracking-tight text-[#141413]">
              Turn every comment into a{' '}
              <span className="italic text-[#E8502C]">counseling conversation.</span>
            </h1>
            <p className="max-w-lg text-sm sm:text-base text-[#57564F] leading-relaxed">
              Manage keyword DM triggers, AI-grounded student inquiries, human takeovers, and
              scheduled Reels &amp; Carousels from one editorial command studio.
            </p>
          </div>

          {/* Floating Creative Preview Cards */}
          <div className="hidden sm:grid grid-cols-2 gap-4 pt-2 max-w-xl">
            <div className="animate-float-slow rounded-2xl border border-[#E6E4DC] bg-white p-4 shadow-studio">
              <div className="flex items-center justify-between text-[11px] text-[#7A786F]">
                <span className="font-mono uppercase tracking-wider">Trigger Rule</span>
                <span className="rounded-full bg-[#FFF0EC] px-2 py-0.5 font-semibold text-[#E8502C]">
                  Auto DM
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#57564F]">
                Comment <span className="font-mono font-semibold text-[#141413]">“DETAILS”</span>
              </p>
              <div className="mt-2 rounded-xl bg-[#F6F5F0] p-2.5 text-[11px] text-[#141413] leading-snug">
                “Sent you our JEE Target Batch timings &amp; scholarship guide in DM!”
              </div>
            </div>

            <div className="animate-float-delayed rounded-2xl border border-[#E6E4DC] bg-white p-4 shadow-studio mt-4">
              <div className="flex items-center justify-between text-[11px] text-[#7A786F]">
                <span className="font-mono uppercase tracking-wider">Captured Lead</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  Enrolled
                </span>
              </div>
              <p className="mt-2.5 text-sm font-bold text-[#141413]">Aarav Deshmukh</p>
              <p className="font-mono text-[11px] text-[#7A786F]">+91 98765 43210</p>
              <p className="mt-1.5 text-[11px] font-medium text-[#E8502C]">
                JEE Target Batch · Morning
              </p>
            </div>
          </div>
        </div>

        {/* Right Sign-in Card */}
        <div
          className="lg:col-span-5 animate-fade-up"
          style={{ animationDelay: '90ms' }}
        >
          <div className="rounded-3xl border border-[#E6E4DC] bg-white p-8 shadow-float">
            <div className="flex items-center gap-3 mb-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#141413] text-white font-display text-2xl italic">
                A
              </div>
              <div>
                <h2 className="text-base font-bold text-[#141413] tracking-tight">
                  Apex Studio Console
                </h2>
                <p className="text-xs text-[#7A786F]">Sign in with your admin credentials</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A786F] mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-4 py-2.5 text-sm text-[#141413] placeholder-[#A3A096] transition-all duration-200 focus:bg-white focus:border-[#141413] focus:outline-none focus:ring-2 focus:ring-[#141413]/10"
                  placeholder="admin"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A786F] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-4 py-2.5 text-sm text-[#141413] placeholder-[#A3A096] transition-all duration-200 focus:bg-white focus:border-[#141413] focus:outline-none focus:ring-2 focus:ring-[#141413]/10"
                  placeholder="ADMIN_PASSWORD from .env"
                  required
                />
              </div>

              {error && (
                <div className="animate-fade-in rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#141413] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#2A2A27] active:scale-[0.985] disabled:opacity-50"
              >
                {loading ? 'Entering Studio...' : 'Sign In to Studio →'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
