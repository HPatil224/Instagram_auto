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
    return <div className="p-8 text-center text-xs text-[#7A786F]">Loading Instagram analytics...</div>;
  }

  if (error || !data) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error ?? 'No analytics available.'}
        </div>
      </div>
    );
  }

  const { instagram, funnel } = data;
  const maxFunnel = Math.max(1, funnel.commentsTotal, funnel.dmsInbound, funnel.dmsOutboundSent);

  const funnelStages = [
    { label: 'Comments Captured', value: funnel.commentsTotal, color: 'bg-[#141413]' },
    { label: 'Keyword Triggers Matched', value: funnel.commentsMatched, color: 'bg-[#E8502C]' },
    { label: 'Spam Auto-Hidden', value: funnel.commentsSpamHidden, color: 'bg-amber-500' },
    { label: 'Automated DMs Delivered', value: funnel.dmsOutboundSent, color: 'bg-sky-600' },
    { label: 'Student Leads Captured', value: funnel.leadsTotal, color: 'bg-emerald-600' },
    { label: 'Enrolled Students', value: funnel.leadsEnrolled, color: 'bg-teal-700' },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-[#141413]">Instagram Insights &amp; Funnel</h1>
          <p className="text-xs text-[#6B6960] mt-1">
            Live account metrics from Meta Graph API combined with Apex JEE conversion tracking.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="rounded-full border border-[#E2E0D8] bg-white px-4 py-1.5 text-xs font-semibold text-[#141413] shadow-sm hover:border-[#141413] transition"
        >
          Refresh Live Data
        </button>
      </div>

      {/* Live IG Profile KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          {
            label: 'IG Followers',
            value: instagram.profile?.followers_count ?? '—',
            accent: 'border-t-[#E8502C]',
          },
          {
            label: 'Total Media Posts',
            value: instagram.profile?.media_count ?? instagram.media.length,
            accent: 'border-t-[#141413]',
          },
          {
            label: 'Active Conversations',
            value: funnel.conversationsTotal,
            accent: 'border-t-sky-600',
          },
          {
            label: 'Leads Captured',
            value: funnel.leadsTotal,
            accent: 'border-t-emerald-600',
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border border-[#E6E4DC] border-t-4 ${card.accent} bg-white p-5 shadow-studio`}
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#7A786F]">
              {card.label}
            </p>
            <p className="mt-2 font-display text-4xl text-[#141413]">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Account Insights Banner (or Graceful Note if instagram_manage_insights not granted) */}
      {instagram.accountInsights ? (
        <div className="grid grid-cols-3 gap-4">
          {Object.entries(instagram.accountInsights).map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-[#E6E4DC] bg-white p-4 shadow-sm">
              <span className="font-mono text-[10px] uppercase text-[#7A786F]">{k} (24h)</span>
              <p className="mt-1 font-display text-3xl text-[#141413]">{v}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E6E4DC] bg-[#FAF9F5] px-4 py-3 text-xs text-[#6B6960]">
          <strong className="text-[#141413]">Note on Profile Reach/Views:</strong> Live profile &amp;
          per-post likes/comments are active below. Account-level daily `reach`/`profile_views` requires
          adding <code className="font-mono text-[#E8502C]">instagram_manage_insights</code> in Meta App
          Review/Explorer.
        </div>
      )}

      {/* Automation Conversion Funnel */}
      <section className="rounded-3xl border border-[#E6E4DC] bg-white p-6 shadow-studio space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-[#141413]">Automation Conversion Funnel</h2>
          <span className="font-mono text-[11px] text-[#7A786F]">
            Published via Studio: {funnel.postsPublished}
          </span>
        </div>

        <div className="space-y-3">
          {funnelStages.map((stage) => {
            const pct = Math.min(100, Math.round((stage.value / maxFunnel) * 100));
            return (
              <div key={stage.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#3F3E38]">{stage.label}</span>
                  <span className="font-mono font-bold text-[#141413]">{stage.value}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#F0EFEA] overflow-hidden">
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

      {/* Live Posts & Engagement */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl text-[#141413]">Recent Posts &amp; Engagement</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {instagram.media.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-[#E6E4DC] bg-white overflow-hidden shadow-studio flex flex-col"
            >
              <div className="aspect-video bg-[#141413] overflow-hidden">
                {(m.thumbnail_url || m.media_url) && (
                  <img
                    src={m.thumbnail_url || m.media_url}
                    alt={m.caption || 'Instagram post'}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <p className="text-xs text-[#3F3E38] line-clamp-2">
                  {m.caption || '(No caption)'}
                </p>
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[#F2F1EC]">
                  <div className="flex gap-3 font-mono text-[#141413]">
                    <span>♥ {m.like_count ?? 0}</span>
                    <span>💬 {m.comments_count ?? 0}</span>
                  </div>
                  {m.permalink && (
                    <a
                      href={m.permalink}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#E8502C] hover:underline"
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

      {/* Active Stories & Tagged Mentions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-3">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7A786F]">
            Active 24h Stories ({instagram.stories.length})
          </h3>
          {instagram.stories.length === 0 ? (
            <p className="text-xs text-[#8C897E]">No active stories right now.</p>
          ) : (
            <div className="space-y-2">
              {instagram.stories.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between rounded-xl bg-[#FAF9F5] p-3 text-xs"
                >
                  <span className="font-mono font-semibold text-[#141413]">{st.media_type}</span>
                  <span className="font-mono text-[11px] text-[#7A786F]">
                    {st.timestamp ? new Date(st.timestamp).toLocaleString() : st.id}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-3">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7A786F]">
            Tagged Posts &amp; Mentions ({instagram.tags.length})
          </h3>
          {instagram.tags.length === 0 ? (
            <p className="text-xs text-[#8C897E]">No tagged posts or story mentions yet.</p>
          ) : (
            <div className="space-y-2">
              {instagram.tags.map((tg) => (
                <div key={tg.id} className="rounded-xl bg-[#FAF9F5] p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="font-bold text-[#141413]">@{tg.username ?? 'user'}</span>
                    {tg.permalink && (
                      <a
                        href={tg.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#E8502C] hover:underline"
                      >
                        View ↗
                      </a>
                    )}
                  </div>
                  {tg.caption && <p className="text-[#57564F] line-clamp-2">{tg.caption}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
