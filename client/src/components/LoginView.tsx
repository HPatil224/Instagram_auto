import { useState, type FormEvent } from 'react';
import { api, setStoredToken } from '../api/client';
import { InteractiveBackground } from './InteractiveBackground';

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
    <div className="relative min-h-screen w-full bg-[#F6F7FB] text-slate-900 flex items-center justify-center p-5 sm:p-10 overflow-hidden">
      <InteractiveBackground />

      <div className="relative z-10 w-full max-w-5xl studio-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Instagram Gradient Brand Showcase */}
        <div className="lg:col-span-6 ig-gradient p-8 sm:p-11 text-white flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3.5 py-1.5 text-xs font-bold backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              <span>@apex_jee_academy · Meta Graph API</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                Instagram Automation &amp; Student Counseling Studio
              </h1>
              <p className="text-sm text-white/90 leading-relaxed">
                Comment-to-DM workflows, grounded AI counseling assistant, human takeover inbox,
                and Reels/Carousel publishing in one Instagram-native console.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/15 p-4 backdrop-blur-sm space-y-2.5 text-xs">
            <p className="font-extrabold uppercase tracking-wider text-white/80 text-[10px]">
              Automated Flow
            </p>
            <div className="flex flex-wrap items-center gap-2 font-bold">
              <span className="rounded-lg bg-white/20 px-2.5 py-1">Comment “DETAILS”</span>
              <span>&rarr;</span>
              <span className="rounded-lg bg-white/20 px-2.5 py-1">Private DM + AI</span>
              <span>&rarr;</span>
              <span className="rounded-lg bg-white text-[#C13584] px-2.5 py-1">Saved Lead</span>
            </div>
          </div>
        </div>

        {/* Right Crisp White Login Form */}
        <div className="lg:col-span-6 bg-white p-8 sm:p-11 flex flex-col justify-center">
          <div className="flex items-center gap-3.5 mb-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl ig-gradient-diag text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Apex Instagram Studio</h2>
              <p className="text-xs font-medium text-slate-500">
                Sign in with your administrator credentials
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:border-[#E1306C] focus:bg-white focus:outline-none"
                placeholder="admin"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:border-[#E1306C] focus:bg-white focus:outline-none"
                placeholder="ADMIN_PASSWORD"
                required
              />
            </div>

            {error && (
              <div className="animate-fade-in rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl ig-gradient px-4 py-3.5 text-sm font-bold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In to Instagram Studio →'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
