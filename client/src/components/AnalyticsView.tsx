import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AnalyticsResponse } from '../types';

function buildWaveChart(values: number[], width: number, height: number) {
  const padX = 22;
  const padTop = 34;
  const padBottom = 18;
  const maxVal = Math.max(1, ...values);
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBottom;

  const pts = values.map((v, i) => {
    const x = padX + (values.length === 1 ? usableW / 2 : (i / (values.length - 1)) * usableW);
    const ratio = v / maxVal;
    const y = padTop + (1 - ratio) * usableH;
    return { x, y, v };
  });

  if (pts.length === 0) {
    return { linePath: '', areaPath: '', pts, peakIdx: 0 };
  }

  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const curr = pts[i];
    const next = pts[i + 1];
    const midX = (curr.x + next.x) / 2;
    linePath += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }

  const last = pts[pts.length - 1];
  const first = pts[0];
  const areaPath = `${linePath} L ${last.x} ${height} L ${first.x} ${height} Z`;

  let peakIdx = 0;
  for (let i = 1; i < pts.length; i += 1) {
    if (pts[i].v >= pts[peakIdx].v) peakIdx = i;
  }

  return { linePath, areaPath, pts, peakIdx };
}

export function AnalyticsView() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'posts' | 'stories'>('posts');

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
    return (
      <div className="p-10 text-center text-sm font-medium text-[#646787]">
        Loading Instagram analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="px-5 sm:px-8 py-4">
        <div className="studio-card rounded-2xl p-5 text-sm font-medium text-[#E11D48]">
          {error ?? 'No analytics available.'}
        </div>
      </div>
    );
  }

  const { instagram, funnel } = data;
  const chartStages = [
    { label: 'Comments', value: funnel.commentsTotal },
    { label: 'Matched', value: funnel.commentsMatched },
    { label: 'Inbound DMs', value: funnel.dmsInbound },
    { label: 'Auto Sent', value: funnel.dmsOutboundSent },
    { label: 'Leads', value: funnel.leadsTotal },
    { label: 'Enrolled', value: funnel.leadsEnrolled },
  ];

  const { linePath, areaPath, pts, peakIdx } = buildWaveChart(
    chartStages.map((s) => s.value),
    520,
    170
  );
  const peakPt = pts[peakIdx] ?? { x: 260, y: 80, v: 0 };

  const commentMatchPct =
    funnel.commentsTotal > 0
      ? Math.min(100, Math.round((funnel.commentsMatched / funnel.commentsTotal) * 100))
      : 0;
  const leadCapturePct =
    funnel.conversationsTotal > 0
      ? Math.min(100, Math.round((funnel.leadsTotal / funnel.conversationsTotal) * 100))
      : 0;
  const enrollPct =
    funnel.leadsTotal > 0
      ? Math.min(100, Math.round((funnel.leadsEnrolled / funnel.leadsTotal) * 100))
      : 0;

  return (
    <div className="w-full px-5 sm:px-8 py-4 pb-8">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Center Main Bento */}
        <div className="xl:col-span-8 space-y-7">
          {/* Top Row: Overview Indigo Hero + 2 Right Metric Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Hero Indigo Overview Card */}
            <section className="lg:col-span-8 hero-indigo rounded-[22px] p-6 text-white flex flex-col justify-between overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold tracking-tight">Overview</h2>
                <button
                  onClick={() => void load()}
                  className="rounded-full bg-white/15 hover:bg-white/25 px-3.5 py-1 text-xs font-semibold text-white transition"
                >
                  Refresh Live
                </button>
              </div>

              {/* Smooth Curved Funnel Chart */}
              <div className="relative my-3">
                <svg viewBox="0 0 520 170" className="w-full h-40 overflow-visible">
                  <defs>
                    <linearGradient id="indigoWaveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  <path d={areaPath} fill="url(#indigoWaveFill)" />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="rgba(255,255,255,0.88)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Peak highlight column + coral node */}
                  <rect
                    x={peakPt.x - 16}
                    y={peakPt.y}
                    width="32"
                    height={170 - peakPt.y}
                    rx="12"
                    fill="rgba(255,255,255,0.14)"
                  />
                  <circle cx={peakPt.x} cy={peakPt.y} r="7" fill="#FFFFFF" />
                  <circle cx={peakPt.x} cy={peakPt.y} r="4" fill="#FF6B8B" />
                </svg>

                {/* Floating Peak Tooltip */}
                <div
                  style={{
                    left: `${Math.min(82, Math.max(18, (peakPt.x / 520) * 100))}%`,
                    top: '4px',
                  }}
                  className="absolute -translate-x-1/2 rounded-xl bg-[#2E2578] px-3 py-1.5 text-center shadow-lg"
                >
                  <p className="text-xs font-bold leading-tight text-white">
                    {peakPt.v} {chartStages[peakIdx]?.label}
                  </p>
                </div>

                {/* X-Axis Stage Pills */}
                <div className="grid grid-cols-6 gap-1 text-center pt-1">
                  {chartStages.map((s, idx) => (
                    <span
                      key={s.label}
                      className={`mx-auto rounded-lg px-2 py-0.5 text-[11px] font-semibold transition ${
                        idx === peakIdx
                          ? 'bg-white text-[#4A3F9F]'
                          : 'text-white/75'
                      }`}
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Bottom 3 Metrics Strip */}
              <div className="grid grid-cols-3 gap-3 pt-3 text-center items-end">
                <div className="pb-2">
                  <p className="text-[11px] font-medium text-white/75">Total Comments</p>
                  <p className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                    {funnel.commentsTotal}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/15 py-2.5 px-2 backdrop-blur-sm">
                  <p className="text-[11px] font-medium text-white/85">Automated DMs</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
                    {funnel.dmsOutboundSent}
                  </p>
                </div>
                <div className="pb-2">
                  <p className="text-[11px] font-medium text-white/75">Leads Saved</p>
                  <p className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                    {funnel.leadsTotal}
                  </p>
                </div>
              </div>
            </section>

            {/* Right Stack: Secondary Indigo Card + Coral Hero Card */}
            <div className="lg:col-span-4 flex flex-col gap-5">
              <div className="hero-indigo rounded-[20px] p-5 text-white flex items-center gap-4">
                <div className="h-12 w-12 shrink-0 rounded-2xl bg-white/20 flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4 7a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs font-medium text-white/80">IG Followers</p>
                  <p className="text-2xl font-extrabold tracking-tight">
                    {instagram.profile?.followers_count ?? '—'}
                  </p>
                </div>
              </div>

              <div className="hero-coral relative flex-1 rounded-[22px] p-5 text-white flex flex-col justify-between overflow-hidden min-h-[168px]">
                <svg
                  viewBox="0 0 200 90"
                  className="pointer-events-none absolute inset-x-0 bottom-0 w-full opacity-25"
                >
                  <path
                    d="M0 65 Q 55 20, 110 55 T 200 35 L 200 90 L 0 90 Z"
                    fill="#FFFFFF"
                  />
                </svg>

                <div className="relative z-10 flex items-center gap-3.5">
                  <div className="h-11 w-11 rounded-2xl bg-white/25 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8-8 8-4-4-6 6" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-bold">Student Leads</p>
                    <p className="text-[11px] text-white/85">Multi-turn DM capture</p>
                  </div>
                </div>

                <div className="relative z-10 flex items-end justify-between mt-4">
                  <div>
                    <p className="text-[11px] font-medium text-white/85">Total Captured</p>
                    <p className="text-3xl font-extrabold leading-none mt-1">
                      {funnel.leadsTotal}
                    </p>
                    <p className="text-[11px] font-medium text-white/85 mt-1">
                      {funnel.conversationsTotal} active chats
                    </p>
                  </div>
                  <button
                    onClick={() => void load()}
                    title="Refresh metrics"
                    className="h-9 w-9 rounded-full bg-white/25 hover:bg-white/35 flex items-center justify-center text-white transition"
                  >
                    &rsaquo;
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 3 White Cards with Floating Indigo Badges & Progress Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-3">
            {[
              {
                title: 'Comment Triggers',
                subtitle: `${funnel.commentsMatched} of ${funnel.commentsTotal} matched`,
                pct: commentMatchPct,
                pill: `${funnel.commentsSpamHidden} spam hidden`,
                icon: (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z" />
                  </svg>
                ),
              },
              {
                title: 'DM Lead Capture',
                subtitle: `${funnel.leadsTotal} leads from ${funnel.conversationsTotal} chats`,
                pct: leadCapturePct,
                pill: `${funnel.dmsInbound} inbound DMs`,
                icon: (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h6m-7 8 3.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1v3Z" />
                  </svg>
                ),
              },
              {
                title: 'Enrollment & Media',
                subtitle: `${funnel.leadsEnrolled} enrolled · ${instagram.profile?.media_count ?? instagram.media.length} IG posts`,
                pct: enrollPct,
                pill: `${funnel.postsPublished} published`,
                icon: (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                ),
              },
            ].map((item) => (
              <div
                key={item.title}
                className="studio-card studio-card-hover relative rounded-[20px] px-5 pt-8 pb-5 text-center"
              >
                <div className="mx-auto -mt-12 mb-3 flex h-12 w-12 items-center justify-center rounded-2xl hero-indigo">
                  {item.icon}
                </div>
                <h3 className="text-sm font-bold text-[#181833]">{item.title}</h3>
                <p className="text-[11px] font-medium text-[#6A6C8E] mt-0.5">{item.subtitle}</p>

                <div className="mt-4 space-y-2 text-left">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-[#6A6C8E]">Progress</span>
                    <span className="text-[#181833]">{item.pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EEF1F8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#22C55E] transition-all duration-500"
                      style={{ width: `${Math.max(item.pct > 0 ? 8 : 0, item.pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-medium text-[#6A6C8E]">Conversion</span>
                    <span className="rounded-full bg-[#FFE8EE] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48]">
                      {item.pill}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Activity Rail (Styled like reference Friends + Live panel) */}
        <aside className="xl:col-span-4 space-y-5">
          <div className="studio-card rounded-[22px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#181833]">Instagram Feed</h2>
              <span className="text-xs font-semibold text-[#5246AD]">
                {instagram.media.length} posts
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EEF1F8] p-1">
              <button
                onClick={() => setRightTab('posts')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  rightTab === 'posts'
                    ? 'bg-[#5246AD] text-white shadow-sm'
                    : 'text-[#646787] hover:text-[#181833]'
                }`}
              >
                Recent Posts
              </button>
              <button
                onClick={() => setRightTab('stories')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  rightTab === 'stories'
                    ? 'bg-[#5246AD] text-white shadow-sm'
                    : 'text-[#646787] hover:text-[#181833]'
                }`}
              >
                Stories &amp; Tags
              </button>
            </div>

            {rightTab === 'posts' ? (
              <div className="space-y-3 max-h-[370px] overflow-y-auto pr-1">
                {instagram.media.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#6A6C8E]">
                    No published media found yet.
                  </p>
                ) : (
                  instagram.media.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-3 rounded-xl p-2 hover:bg-[#F6F7FC] transition"
                    >
                      <div className="h-11 w-11 shrink-0 rounded-xl bg-[#EEF1F8] overflow-hidden">
                        {(m.thumbnail_url || m.media_url) && (
                          <img
                            src={m.thumbnail_url || m.media_url}
                            alt={m.caption || 'Instagram post'}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#181833] truncate">
                          {m.caption || '(No caption)'}
                        </p>
                        <p className="text-[11px] font-medium text-[#6A6C8E] mt-0.5">
                          ♥ {m.like_count ?? 0} · 💬 {m.comments_count ?? 0}
                        </p>
                      </div>
                      {m.permalink && (
                        <a
                          href={m.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="h-8 w-8 shrink-0 rounded-lg bg-[#EEF1F8] text-[#5246AD] hover:bg-[#5246AD] hover:text-white flex items-center justify-center text-xs font-bold transition"
                          title="Open on Instagram"
                        >
                          ↗
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-3 max-h-[370px] overflow-y-auto pr-1">
                {instagram.stories.length === 0 && instagram.tags.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#6A6C8E]">
                    No active 24h stories or @mentions yet.
                  </p>
                ) : (
                  <>
                    {instagram.stories.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between rounded-xl bg-[#F6F7FC] px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-bold text-[#181833]">Story · {st.media_type}</span>
                        <span className="font-mono text-[11px] text-[#6A6C8E]">
                          {st.timestamp ? new Date(st.timestamp).toLocaleTimeString() : st.id}
                        </span>
                      </div>
                    ))}
                    {instagram.tags.map((tg) => (
                      <div
                        key={tg.id}
                        className="rounded-xl bg-[#F6F7FC] px-3.5 py-2.5 text-xs space-y-1"
                      >
                        <div className="flex justify-between">
                          <span className="font-bold text-[#181833]">@{tg.username ?? 'user'}</span>
                          {tg.permalink && (
                            <a
                              href={tg.permalink}
                              target="_blank"
                              rel="noreferrer"
                              className="font-semibold text-[#5246AD] hover:underline"
                            >
                              View ↗
                            </a>
                          )}
                        </div>
                        {tg.caption && <p className="text-[#5B5E7D] line-clamp-2">{tg.caption}</p>}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="studio-card rounded-[22px] p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#181833]">Meta Graph Sync</h3>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                Connected
              </span>
            </div>
            <p className="text-xs text-[#5B5E7D] leading-relaxed">
              {instagram.accountInsights
                ? 'Account-level insights, live posts, comments, and DM metrics are streaming.'
                : 'Live profile, media likes, and comments active. Account reach/views requires instagram_manage_insights.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
