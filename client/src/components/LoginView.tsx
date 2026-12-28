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
    <div className="relative min-h-screen w-full bg-[#09090B] text-[#FAFAFA] flex items-center justify-center p-6 sm:p-10 lg:p-16 overflow-hidden">
      <InteractiveBackground />

      <div className="relative z-10 w-full max-w-[1440px] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Editorial Showcase */}
        <div className="lg:col-span-7 space-y-8">
          <div className="animate-fade-up inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-[#121216]/90 px-4 py-1.5 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-[#F0643E] animate-pulse" />
            <span className="font-mono text-[11px] font-medium text-[#A1A1AA]">
              @apex_jee_academy · Official Meta Graph API
            </span>
          </div>

          <div className="space-y-4">
            <h1 className="animate-text-reveal font-display text-5xl sm:text-6xl xl:text-7xl leading-[0.97] tracking-tight text-[#FAFAFA]">
              Turn every comment into a{' '}
              <span className="italic text-shimmer">counseling conversation.</span>
            </h1>
            <p
              className="animate-fade-up max-w-2xl text-sm sm:text-base text-[#A1A1AA] leading-relaxed"
              style={{ animationDelay: '110ms' }}
            >
              Comment-to-DM keyword triggers, grounded AI admissions assistant, human takeover inbox,
              Ice Breakers, spam shield, and scheduled Reels &amp; Carousels—all inside one dark
              command studio.
            </p>
          </div>

          {/* 3-Card Automation Matrix (Strictly 3 colors: Carbon, White/Zinc, Copper-Amber) */}
          <div className="hidden sm:grid grid-cols-3 gap-4 pt-2">
            <div className="animate-float-slow studio-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-[10px] text-[#71717A]">
                <span className="font-mono uppercase tracking-wider">01 · Trigger</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[#F4F4F5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F0643E]" />
                  Auto DM
                </span>
              </div>
              <p className="mt-3 text-xs text-[#A1A1AA]">
                Comment <span className="font-mono font-semibold text-[#FAFAFA]">“DETAILS”</span>
              </p>
              <div className="mt-2.5 rounded-xl bg-[#09090B] border border-white/5 p-2.5 text-[11px] text-[#D4D4D8] leading-snug">
                “Sent JEE Target Batch fees &amp; timings to your DM!”
              </div>
            </div>

            <div className="animate-float-delayed studio-card rounded-2xl p-4 mt-3">
              <div className="flex items-center justify-between text-[10px] text-[#71717A]">
                <span className="font-mono uppercase tracking-wider">02 · Lead CRM</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[#F4F4F5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                  Saved
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-[#FAFAFA]">Rohan Kulkarni</p>
              <p className="font-mono text-[11px] text-[#71717A]">+91 98765 01234</p>
              <p className="mt-2 text-[11px] font-medium text-[#F0643E]">
                JEE Target · Morning
              </p>
            </div>

            <div className="animate-float-slow studio-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-[10px] text-[#71717A]">
                <span className="font-mono uppercase tracking-wider">03 · Studio</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[#F4F4F5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  Live
                </span>
              </div>
              <p className="mt-3 text-xs font-semibold text-[#FAFAFA]">Reels &amp; Carousel</p>
              <p className="mt-1 text-[11px] text-[#A1A1AA]">
                Cloudinary CDN → Container Poll → Publish
              </p>
              <p className="mt-2.5 font-mono text-[10px] text-[#F59E0B]">200 OK · Graph API</p>
            </div>
          </div>
        </div>

        {/* Right Sign-in Panel */}
        <div className="lg:col-span-5 animate-fade-up" style={{ animationDelay: '130ms' }}>
          <div className="studio-card rounded-3xl p-8 sm:p-10">
            <div className="flex items-center gap-3.5 mb-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#F0643E] to-[#F59E0B] text-white font-display text-2xl italic shadow-lg shadow-[#F0643E]/20">
                A
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#FAFAFA] tracking-tight">
                  Apex Studio Console
                </h2>
                <p className="text-xs text-[#71717A]">Sign in with your admin credentials</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#09090B] px-4 py-3 text-sm text-[#FAFAFA] placeholder-[#52525B] transition-all duration-200 focus:border-[#F0643E] focus:outline-none"
                  placeholder="admin"
                  required
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#09090B] px-4 py-3 text-sm text-[#FAFAFA] placeholder-[#52525B] transition-all duration-200 focus:border-[#F0643E] focus:outline-none"
                  placeholder="ADMIN_PASSWORD from .env"
                  required
                />
              </div>

              {error && (
                <div className="animate-fade-in rounded-xl border border-[#F0643E]/40 bg-[#18181D] px-4 py-2.5 text-xs font-medium text-[#F0643E]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-[#F0643E] to-[#F59E0B] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#F0643E]/20 transition-all duration-200 hover:brightness-110 active:scale-[0.985] disabled:opacity-50"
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
