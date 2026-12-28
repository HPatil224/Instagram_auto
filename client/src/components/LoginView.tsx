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
    <div className="relative min-h-screen w-full bg-[#EEF1F8] text-[#181833] flex items-center justify-center p-5 sm:p-10 overflow-hidden">
      <InteractiveBackground />

      <div className="relative z-10 w-full max-w-5xl studio-card rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Royal Indigo Showcase */}
        <div className="lg:col-span-6 hero-indigo p-8 sm:p-11 text-white flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold">
              <span className="h-2 w-2 rounded-full bg-[#FF6B8B]" />
              <span>@apex_jee_academy · Meta Graph API</span>
            </div>

            <div className="space-y-3">
              <h1 className="animate-text-reveal text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                Instagram Automation &amp; Student CRM
              </h1>
              <p className="text-sm text-white/80 leading-relaxed">
                Comment-to-DM keyword workflows, grounded AI counseling assistant, human inbox
                takeover, and scheduled Reels &amp; Carousels in one clean workspace.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-white/15 p-4 backdrop-blur-sm">
              <p className="text-[11px] font-semibold text-white/75">Comment Triggers</p>
              <p className="mt-1 text-lg font-bold">Auto Public + DM</p>
              <p className="mt-0.5 text-[11px] text-white/75">Deduplicated &amp; Spam Shield</p>
            </div>
            <div className="hero-coral rounded-2xl p-4">
              <p className="text-[11px] font-semibold text-white/85">AI + Human Inbox</p>
              <p className="mt-1 text-lg font-bold">Lead Capture</p>
              <p className="mt-0.5 text-[11px] text-white/85">24h window &amp; takeover</p>
            </div>
          </div>
        </div>

        {/* Right Crisp White Sign-in Panel */}
        <div className="lg:col-span-6 bg-white p-8 sm:p-11 flex flex-col justify-center">
          <div className="flex items-center gap-3.5 mb-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl hero-indigo text-white text-xl font-extrabold">
              A
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#181833]">Apex Studio Console</h2>
              <p className="text-xs font-medium text-[#6A6C8E]">
                Sign in with your administrator credentials
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-[#363858] mb-1.5">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl bg-[#F4F6FB] px-4 py-3 text-sm font-medium text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/35"
                placeholder="admin"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#363858] mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-[#F4F6FB] px-4 py-3 text-sm font-medium text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/35"
                placeholder="ADMIN_PASSWORD"
                required
              />
            </div>

            {error && (
              <div className="animate-fade-in rounded-xl bg-[#FFF1F4] px-4 py-2.5 text-xs font-semibold text-[#E11D48]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl hero-indigo px-4 py-3.5 text-sm font-bold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In to Dashboard →'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
