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
    <div className="min-h-screen w-full bg-[#0D0D10] studio-grid-bg text-[#F4F1EA] flex items-center justify-center p-6 sm:p-10 lg:p-14">
      <div className="w-full max-w-[1400px] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Editorial Showcase */}
        <div className="lg:col-span-7 space-y-8">
          <div className="animate-fade-up inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-[#16161B] px-4 py-1.5 shadow-studio">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-[11px] font-medium text-[#A4A096]">
              @apex_jee_academy · Official Instagram Graph API
            </span>
          </div>

          <div className="space-y-4">
            <h1 className="animate-text-reveal font-display text-5xl sm:text-6xl xl:text-7xl leading-[0.98] tracking-tight text-[#F4F1EA]">
              Turn every comment into a{' '}
              <span className="italic text-shimmer">counseling conversation.</span>
            </h1>
            <p
              className="animate-fade-up max-w-2xl text-sm sm:text-base text-[#A4A096] leading-relaxed"
              style={{ animationDelay: '110ms' }}
            >
              Comment-to-DM keyword triggers, grounded AI admissions assistant, human takeover inbox,
              Ice Breakers, spam shield, and scheduled Reels &amp; Carousels—all inside one rich dark
              command studio.
            </p>
          </div>

          {/* 3-Card Automation Matrix */}
          <div className="hidden sm:grid grid-cols-3 gap-4 pt-2">
            <div className="animate-float-slow studio-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-[10px] text-[#8A867C]">
                <span className="font-mono uppercase tracking-wider">Trigger</span>
                <span className="rounded-full bg-[#F0643E]/15 border border-[#F0643E]/30 px-2 py-0.5 font-semibold text-[#F0643E]">
                  Auto DM
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#A4A096]">
                Comment <span className="font-mono font-semibold text-[#F4F1EA]">“DETAILS”</span>
              </p>
              <div className="mt-2 rounded-xl bg-[#0D0D10] border border-white/5 p-2.5 text-[11px] text-[#D8D4CA] leading-snug">
                “Sent JEE Target Batch fees &amp; timings to your DM!”
              </div>
            </div>

            <div className="animate-float-delayed studio-card rounded-2xl p-4 mt-3">
              <div className="flex items-center justify-between text-[10px] text-[#8A867C]">
                <span className="font-mono uppercase tracking-wider">Lead CRM</span>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-semibold text-emerald-300">
                  Captured
                </span>
              </div>
              <p className="mt-2.5 text-sm font-bold text-[#F4F1EA]">Rohan Kulkarni</p>
              <p className="font-mono text-[11px] text-[#8A867C]">+91 98765 01234</p>
              <p className="mt-1.5 text-[11px] font-medium text-amber-300">
                JEE Target · Morning
              </p>
            </div>

            <div className="animate-float-slow studio-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-[10px] text-[#8A867C]">
                <span className="font-mono uppercase tracking-wider">Studio</span>
                <span className="rounded-full bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 font-semibold text-sky-300">
                  Scheduled
                </span>
              </div>
              <p className="mt-2.5 text-xs font-semibold text-[#F4F1EA]">Reels + Carousel</p>
              <p className="mt-1 text-[11px] text-[#A4A096]">
                Cloudinary CDN → Container Poll → Publish
              </p>
              <p className="mt-2 font-mono text-[10px] text-emerald-400">200 OK · Live API</p>
            </div>
          </div>
        </div>

        {/* Right Sign-in Panel */}
        <div className="lg:col-span-5 animate-fade-up" style={{ animationDelay: '130ms' }}>
          <div className="rounded-3xl border border-white/10 bg-[#16161B]/95 p-8 sm:p-10 shadow-float backdrop-blur">
            <div className="flex items-center gap-3.5 mb-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#F0643E] to-[#D97706] text-white font-display text-2xl italic shadow-lg shadow-[#F0643E]/25">
                A
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#F4F1EA] tracking-tight">
                  Apex Studio Console
                </h2>
                <p className="text-xs text-[#8A867C]">Sign in with your admin credentials</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A4A096] mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D10] px-4 py-3 text-sm text-[#F4F1EA] placeholder-[#6E6B64] transition-all duration-200 focus:border-[#F0643E] focus:outline-none focus:ring-2 focus:ring-[#F0643E]/20"
                  placeholder="admin"
                  required
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A4A096] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D10] px-4 py-3 text-sm text-[#F4F1EA] placeholder-[#6E6B64] transition-all duration-200 focus:border-[#F0643E] focus:outline-none focus:ring-2 focus:ring-[#F0643E]/20"
                  placeholder="ADMIN_PASSWORD from .env"
                  required
                />
              </div>

              {error && (
                <div className="animate-fade-in rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-[#F0643E] to-[#E8502C] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#F0643E]/25 transition-all duration-200 hover:brightness-110 active:scale-[0.985] disabled:opacity-50"
              >
                {loading ? 'Entering Studio...' : 'Enter Apex Studio →'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
