import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AnalyticsResponse } from '../types';

export function AnalyticsView() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAnalytics();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading && !data) {
    return <div className="p-8 text-center text-xs text-[#8A867C]">Loading Instagram analytics...</div>;
  }

  if (error || !data) {
    return (
      <div className="p-6 w-full">
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
          {error ?? 'No analytics available.'}
        </div>
      </div>
    );
  }

  const { instagram, funnel } = data;
  const maxFunnel = Math.max(1, funnel.commentsTotal, funnel.dmsInbound, funnel.dmsOutboundSent);

  const funnelStages = [
    { label: 'Comments Captured', value: funnel.commentsTotal, color: 'bg-[#F4F1EA]' },
    { label: 'Keyword Triggers Matched', value: funnel.commentsMatched, color: 'bg-[#F0643E]' },
    { label: 'Spam Auto-Hidden', value: funnel.commentsSpamHidden, color: 'bg-amber-400' },
    { label: 'Automated DMs Delivered', value: funnel.dmsOutboundSent, color: 'bg-sky-400' },
    { label: 'Student Leads Captured', value: funnel.leadsTotal, color: 'bg-emerald-400' },
    { label: 'Enrolled Students', value: funnel.leadsEnrolled, color: 'bg-teal-400' },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#F4F1EA]">
            Insights &amp; <span className="italic text-shimmer">Conversion Funnel</span>
          </h1>
          <p className="text-xs text-[#8A867C] mt-1">
            Live account metrics from Meta Graph API paired with Apex JEE automation tracking.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="rounded-full border border-white/15 bg-[#16161B] px-4 py-2 text-xs font-semibold text-[#F4F1EA] hover:border-[#F0643E] transition"
        >
          Refresh Live Data
        </button>
      </div>

      {/* Live IG Profile KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'IG Followers',
            value: instagram.profile?.followers_count ?? '—',
            accent: 'border-t-[#F0643E]',
          },
          {
            label: 'Published Media',
            value: instagram.profile?.media_count ?? instagram.media.length,
            accent: 'border-t-amber-400',
          },
          {
            label: 'Active Conversations',
            value: funnel.conversationsTotal,
            accent: 'border-t-sky-400',
          },
          {
            label: 'Leads Captured',
            value: funnel.leadsTotal,
            accent: 'border-t-emerald-400',
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`studio-card rounded-2xl border-t-4 ${card.accent} p-5`}
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#8A867C]">
              {card.label}
            </p>
            <p className="mt-2 font-display text-4xl text-[#F4F1EA]">{card.value}</p>
          </div>
        ))}
      </div>

      {!instagram.accountInsights && (
        <div className="rounded-2xl border border-white/10 bg-[#16161B] px-4 py-3 text-xs text-[#A4A096]">
          <strong className="text-[#F4F1EA]">Note on Profile Reach/Views:</strong> Live profile &amp;
          per-post likes/comments are active below. Account-level daily{' '}
          <code className="font-mono text-[#F0643E]">reach</code> /{' '}
          <code className="font-mono text-[#F0643E]">profile_views</code> requires{' '}
          <code className="font-mono text-[#F0643E]">instagram_manage_insights</code>.
        </div>
      )}

      {/* Bento Grid: Funnel + Stories/Tags */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 studio-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-[#F4F1EA]">Automation Conversion Funnel</h2>
            <span className="font-mono text-[11px] text-[#8A867C]">
              Studio Published: {funnel.postsPublished}
            </span>
          </div>

          <div className="space-y-3.5">
            {funnelStages.map((stage) => {
              const pct = Math.min(100, Math.round((stage.value / maxFunnel) * 100));
              return (
                <div key={stage.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#D8D4CA]">{stage.label}</span>
                    <span className="font-mono font-bold text-[#F4F1EA]">{stage.value}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${stage.color} transition-all duration-500`}
                      style={{ width: `${Math.max(stage.value > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="lg:col-span-5 grid grid-cols-1 gap-4">
          <section className="studio-card rounded-2xl p-5 space-y-3">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8A867C]">
              Active 24h Stories ({instagram.stories.length})
            </h3>
            {instagram.stories.length === 0 ? (
              <p className="text-xs text-[#6E6B64]">No active stories right now.</p>
            ) : (
              <div className="space-y-2">
                {instagram.stories.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between rounded-xl bg-[#0D0D10] border border-white/5 p-3 text-xs"
                  >
                    <span className="font-mono font-semibold text-[#F4F1EA]">{st.media_type}</span>
                    <span className="font-mono text-[11px] text-[#8A867C]">
                      {st.timestamp ? new Date(st.timestamp).toLocaleString() : st.id}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="studio-card rounded-2xl p-5 space-y-3">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8A867C]">
              Tagged Posts &amp; Mentions ({instagram.tags.length})
            </h3>
            {instagram.tags.length === 0 ? (
              <p className="text-xs text-[#6E6B64]">No tagged posts or story mentions yet.</p>
            ) : (
              <div className="space-y-2">
                {instagram.tags.map((tg) => (
                  <div
                    key={tg.id}
                    className="rounded-xl bg-[#0D0D10] border border-white/5 p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between">
                      <span className="font-bold text-[#F4F1EA]">@{tg.username ?? 'user'}</span>
                      {tg.permalink && (
                        <a
                          href={tg.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#F0643E] hover:underline"
                        >
                          View ↗
                        </a>
                      )}
                    </div>
                    {tg.caption && <p className="text-[#A4A096] line-clamp-2">{tg.caption}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Live Posts & Engagement */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl text-[#F4F1EA]">Recent Posts &amp; Engagement</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {instagram.media.map((m) => (
            <div
              key={m.id}
              className="studio-card rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="aspect-video bg-[#0D0D10] overflow-hidden">
                {(m.thumbnail_url || m.media_url) && (
                  <img
                    src={m.thumbnail_url || m.media_url}
                    alt={m.caption || 'Instagram post'}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <p className="text-xs text-[#D8D4CA] line-clamp-2">
                  {m.caption || '(No caption)'}
                </p>
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/10">
                  <div className="flex gap-3 font-mono text-[#F4F1EA]">
                    <span>♥ {m.like_count ?? 0}</span>
                    <span>💬 {m.comments_count ?? 0}</span>
                  </div>
                  {m.permalink && (
                    <a
                      href={m.permalink}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#F0643E] hover:underline"
                    >
                      Open Post ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
