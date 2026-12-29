import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AnalyticsResponse } from '../types';

function buildLineChart(values: number[], width: number, height: number) {
  const padX = 16;
  const padTop = 22;
  const padBottom = 14;
  const maxVal = Math.max(1, ...values);
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBottom;

  const pts = values.map((v, i) => ({
    x: padX + (values.length === 1 ? usableW / 2 : (i / (values.length - 1)) * usableW),
    y: padTop + (1 - v / maxVal) * usableH,
    v,
  }));

  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    linePath += ` L ${pts[i + 1].x} ${pts[i + 1].y}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${height} L ${pts[0].x} ${height} Z`;
  return { linePath, areaPath, pts };
}

let cachedAnalytics: AnalyticsResponse | null = null;

export function AnalyticsView() {
  const [data, setData] = useState<AnalyticsResponse | null>(cachedAnalytics);
  const [loading, setLoading] = useState(!cachedAnalytics);
  const [error, setError] = useState<string | null>(null);
  const [hoveredPt, setHoveredPt] = useState<number | null>(null);
  const [selectedSegment, setSelectedSegment] = useState<number | null>(null);

  async function load() {
    setLoading(!cachedAnalytics);
    setError(null);
    try {
      const res = await api.getAnalytics();
      cachedAnalytics = res;
      setData(res);
    } catch (err) {
      if (!cachedAnalytics) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading && !data) {
    return (
      <div className="p-12 text-center text-sm font-semibold text-slate-500">
        Loading Instagram Analytics Report...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        <div className="studio-card rounded-2xl p-5 text-sm font-semibold text-rose-600">
          {error ?? 'No analytics available.'}
        </div>
      </div>
    );
  }

  const { instagram, funnel } = data;

  const totalLikes = instagram.media.reduce((acc, m) => acc + (m.like_count ?? 0), 0);
  const totalIgComments = instagram.media.reduce((acc, m) => acc + (m.comments_count ?? 0), 0);

  const growthStages = [
    { label: 'Comments', value: funnel.commentsTotal },
    { label: 'Matched', value: funnel.commentsMatched },
    { label: 'DMs In', value: funnel.dmsInbound },
    { label: 'DMs Out', value: funnel.dmsOutboundSent },
    { label: 'Leads', value: funnel.leadsTotal },
    { label: 'Enrolled', value: funnel.leadsEnrolled },
  ];

  const { linePath, areaPath, pts } = buildLineChart(
    growthStages.map((s) => s.value),
    360,
    145
  );

  // Donut Ring Breakdown
  const donutSegments = [
    { label: 'Post Likes', value: totalLikes, color: '#833AB4' },
    { label: 'Comments', value: Math.max(funnel.commentsTotal, totalIgComments), color: '#C13584' },
    { label: 'Auto DMs Sent', value: funnel.dmsOutboundSent, color: '#E1306C' },
    { label: 'Leads Saved', value: funnel.leadsTotal, color: '#F77737' },
  ];
  const donutSum = Math.max(1, donutSegments.reduce((s, d) => s + d.value, 0));
  const convRate =
    funnel.conversationsTotal > 0
      ? Math.round((funnel.leadsTotal / funnel.conversationsTotal) * 100)
      : 0;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const topPosts = [...instagram.media]
    .sort(
      (a, b) =>
        (b.like_count ?? 0) + (b.comments_count ?? 0) - ((a.like_count ?? 0) + (a.comments_count ?? 0))
    )
    .slice(0, 4);

  const maxPipeline = Math.max(
    1,
    funnel.commentsTotal,
    funnel.dmsInbound,
    funnel.dmsOutboundSent,
    funnel.leadsTotal
  );

  const barStages = [
    { label: 'Comments Captured', value: funnel.commentsTotal, color: 'from-[#833AB4] to-[#C13584]' },
    { label: 'Rules Matched', value: funnel.commentsMatched, color: 'from-[#C13584] to-[#E1306C]' },
    { label: 'DMs Delivered', value: funnel.dmsOutboundSent, color: 'from-[#E1306C] to-[#F77737]' },
    { label: 'Student Leads', value: funnel.leadsTotal, color: 'from-[#F77737] to-[#FCAF45]' },
    { label: 'Enrolled Students', value: funnel.leadsEnrolled, color: 'from-emerald-500 to-teal-500' },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Report Header + Instagram Gradient Followers Banner + 4 Colored Metric Tiles */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-4 studio-card rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-12 w-12 shrink-0 rounded-2xl ig-gradient-diag flex items-center justify-center text-white shadow-md">
              <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight leading-none">
                <span className="ig-text-gradient">INSTAGRAM</span>
              </h1>
              <p className="text-lg font-extrabold text-slate-900 tracking-tight mt-0.5">
                ANALYTICS REPORT
              </p>
              <div className="mt-2 h-1 w-24 rounded-full ig-gradient" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-slate-600">
              @{instagram.profile?.username ?? 'apex_jee_academy'} · Live Graph API
            </span>
            <button
              onClick={() => void load()}
              className="font-bold text-[#E1306C] hover:underline shrink-0"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Instagram Gradient Hero Banner */}
          <div className="ig-gradient rounded-2xl px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm12 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <p className="text-xs font-semibold text-white/85">Total Followers</p>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-3xl font-extrabold tracking-tight">
                    {instagram.profile?.followers_count ?? '—'}
                  </span>
                  <span className="rounded-lg bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-600">
                    Live Sync
                  </span>
                </div>
              </div>
            </div>

            {/* White Sparkline SVG */}
            <svg viewBox="0 0 220 55" className="w-48 h-12 shrink-0 hidden sm:block">
              <path
                d="M 8 44 L 42 36 L 78 26 L 112 32 L 148 16 L 182 22 L 212 8"
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {[
                [8, 44],
                [42, 36],
                [78, 26],
                [112, 32],
                [148, 16],
                [182, 22],
                [212, 8],
              ].map(([cx, cy], idx) => (
                <circle key={idx} cx={cx} cy={cy} r="3" fill="#FFFFFF" />
              ))}
            </svg>
          </div>

          {/* 4 Metric Cards with Colored Circular Instagram Icons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 flex-1">
            {[
              {
                label: 'Active Chats',
                value: funnel.conversationsTotal,
                sub: `${funnel.dmsInbound} inbound`,
                bg: 'bg-[#E1306C]',
                icon: '💬',
              },
              {
                label: 'Comments',
                value: funnel.commentsTotal,
                sub: `${funnel.commentsMatched} matched`,
                bg: 'bg-[#F77737]',
                icon: '✦',
              },
              {
                label: 'Auto DMs Sent',
                value: funnel.dmsOutboundSent,
                sub: '24h window',
                bg: 'bg-[#833AB4]',
                icon: '➤',
              },
              {
                label: 'Leads Saved',
                value: funnel.leadsTotal,
                sub: `${funnel.leadsEnrolled} enrolled`,
                bg: 'bg-[#C13584]',
                icon: '★',
              },
            ].map((m) => (
              <div
                key={m.label}
                className="studio-card studio-card-hover rounded-2xl p-4 flex flex-col items-center text-center justify-center"
              >
                <div
                  className={`h-10 w-10 rounded-full ${m.bg} text-white flex items-center justify-center text-sm font-bold shadow-sm`}
                >
                  {m.icon}
                </div>
                <p className="mt-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {m.label}
                </p>
                <p className="mt-0.5 text-2xl font-extrabold text-slate-900">{m.value}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-emerald-600">{m.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Middle Row: Overview List + Growth Line Area Chart + Engagement Donut Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Overview List */}
        <section className="lg:col-span-4 studio-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Overview
            </h2>
            <span className="text-[11px] font-semibold text-[#833AB4]">Account + Bot</span>
          </div>

          <div className="space-y-3">
            {[
              {
                label: 'Followers',
                val: instagram.profile?.followers_count ?? '—',
                tag: 'IG',
                color: 'bg-[#833AB4]',
              },
              {
                label: 'Following',
                val: instagram.profile?.follows_count ?? '—',
                tag: 'Profile',
                color: 'bg-[#E1306C]',
              },
              {
                label: 'Published Media',
                val: instagram.profile?.media_count ?? instagram.media.length,
                tag: `${funnel.postsPublished} studio`,
                color: 'bg-[#F77737]',
              },
              {
                label: '24h Stories Active',
                val: instagram.stories.length,
                tag: 'Live',
                color: 'bg-[#C13584]',
              },
              {
                label: 'Tagged Mentions',
                val: instagram.tags.length,
                tag: 'Mentions',
                color: 'bg-[#FCAF45]',
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-3">
                  <span className={`h-7 w-7 rounded-full ${row.color} text-white flex items-center justify-center text-[10px] font-bold`}>
                    ●
                  </span>
                  <span className="text-xs font-semibold text-slate-700">{row.label}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-extrabold text-slate-900">{row.val}</span>
                  <span className="text-[11px] font-semibold text-emerald-600">{row.tag}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Automation Flow Curve */}
        <section className="lg:col-span-4 studio-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Automation Flow Curve
            </h2>
            <span className="text-[11px] font-bold text-[#833AB4]">
              {hoveredPt !== null
                ? `${growthStages[hoveredPt].label}: ${growthStages[hoveredPt].value}`
                : 'Hover points'}
            </span>
          </div>

          <div className="my-3">
            <svg viewBox="0 0 360 145" className="w-full h-36 overflow-visible">
              <defs>
                <linearGradient id="igPurpleArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#833AB4" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#E1306C" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              <path d={areaPath} fill="url(#igPurpleArea)" />
              <path
                d={linePath}
                fill="none"
                stroke="#833AB4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {pts.map((p, idx) => (
                <g
                  key={idx}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredPt(idx)}
                  onMouseLeave={() => setHoveredPt(null)}
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredPt === idx ? 6 : 4}
                    fill={hoveredPt === idx ? '#E1306C' : '#833AB4'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              ))}
            </svg>

            <div className="grid grid-cols-6 text-center pt-1">
              {growthStages.map((s, idx) => (
                <button
                  key={s.label}
                  onMouseEnter={() => setHoveredPt(idx)}
                  onMouseLeave={() => setHoveredPt(null)}
                  className={`text-[10px] font-bold transition ${
                    hoveredPt === idx ? 'text-[#E1306C]' : 'text-slate-500'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] font-medium text-slate-500">
            Tracks comment capture &rarr; keyword match &rarr; DM reply &rarr; lead enrollment.
          </p>
        </section>

        {/* Interactive Conversion Donut Ring */}
        <section className="lg:col-span-4 studio-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Engagement &amp; Lead Ring
            </h2>
            <span className="text-[11px] font-semibold text-[#E1306C]">Interactive</span>
          </div>

          <div className="flex items-center justify-between gap-4 my-2">
            <div className="relative h-36 w-36 shrink-0">
              <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
                <circle
                  cx="65"
                  cy="65"
                  r={radius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="14"
                />
                {donutSegments.map((seg, idx) => {
                  const len = (seg.value / donutSum) * circumference;
                  const dashArray = `${Math.max(2, len)} ${circumference}`;
                  const dashOffset = -runningOffset;
                  runningOffset += len;
                  const highlighted = selectedSegment === idx;
                  return (
                    <circle
                      key={seg.label}
                      cx="65"
                      cy="65"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={highlighted ? 17 : 14}
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setSelectedSegment(idx)}
                      onMouseLeave={() => setSelectedSegment(null)}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-2xl font-extrabold text-slate-900">
                  {selectedSegment !== null ? donutSegments[selectedSegment].value : `${convRate}%`}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 max-w-[70px] leading-tight">
                  {selectedSegment !== null
                    ? donutSegments[selectedSegment].label
                    : 'Lead Conv.'}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              {donutSegments.map((seg, idx) => (
                <div
                  key={seg.label}
                  onMouseEnter={() => setSelectedSegment(idx)}
                  onMouseLeave={() => setSelectedSegment(null)}
                  className={`flex items-center justify-between text-xs rounded-lg px-2 py-1 cursor-pointer transition ${
                    selectedSegment === idx ? 'bg-slate-100' : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="font-semibold text-slate-600">{seg.label}</span>
                  </div>
                  <span className="font-extrabold text-slate-900">{seg.value}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] font-medium text-slate-500">
            {instagram.accountInsights
              ? 'Account insights streaming live.'
              : 'Account reach/impressions need instagram_manage_insights; post & bot metrics active.'}
          </p>
        </section>
      </div>

      {/* Bottom Row: Horizontal Pipeline Breakdown + Top Performing Posts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 studio-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Conversion Pipeline Breakdown
            </h2>
            <span className="text-[11px] font-semibold text-slate-500">
              Spam Auto-Hidden: {funnel.commentsSpamHidden}
            </span>
          </div>

          <div className="space-y-3.5">
            {barStages.map((stage) => {
              const pct = Math.min(100, Math.round((stage.value / maxPipeline) * 100));
              return (
                <div key={stage.label} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <span className="col-span-4 font-semibold text-slate-700 truncate">
                    {stage.label}
                  </span>
                  <div className="col-span-6 h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${stage.color} transition-all duration-500`}
                      style={{ width: `${Math.max(stage.value > 0 ? 8 : 0, pct)}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-extrabold text-slate-900">
                    {stage.value}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 studio-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Top Performing Posts
            </h2>
            <span className="text-[11px] font-semibold text-[#E1306C]">
              {instagram.media.length} total media
            </span>
          </div>

          {topPosts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No published Instagram posts yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {topPosts.map((post, i) => (
                <div
                  key={post.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/80 px-3 py-2.5 hover:bg-slate-100/70 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 shrink-0 rounded-xl bg-slate-200 overflow-hidden">
                      {(post.thumbnail_url || post.media_url) && (
                        <img
                          src={post.thumbnail_url || post.media_url}
                          alt={post.caption || 'Post'}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        Post #{i + 1} · {post.caption || '(No caption)'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {post.timestamp ? new Date(post.timestamp).toLocaleDateString() : 'Instagram'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-xs font-bold text-slate-800">
                    <span>♥ {post.like_count ?? 0}</span>
                    <span>💬 {post.comments_count ?? 0}</span>
                    {post.permalink && (
                      <a
                        href={post.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#E1306C] shadow-sm hover:bg-[#E1306C] hover:text-white transition"
                      >
                        ↗
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
