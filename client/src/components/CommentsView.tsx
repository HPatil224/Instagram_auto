import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { CommentEventItem } from '../types';

function FlowStep({
  label,
  status,
}: {
  label: string;
  status: 'ok' | 'pending' | 'failed' | 'skipped';
}) {
  const styles = {
    ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
    skipped: 'bg-slate-100 text-slate-500 border-slate-200',
  }[status];

  const dot = {
    ok: 'bg-emerald-500',
    pending: 'bg-amber-500',
    failed: 'bg-rose-500',
    skipped: 'bg-slate-400',
  }[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${styles}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function mapReplyState(raw?: string): 'ok' | 'pending' | 'failed' | 'skipped' {
  if (raw === 'sent') return 'ok';
  if (raw === 'failed') return 'failed';
  if (raw === 'skipped') return 'skipped';
  return 'pending';
}

export function CommentsView() {
  const [comments, setComments] = useState<CommentEventItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'matched' | 'spam' | 'hidden'>('all');
  const [syncing, setSyncing] = useState(false);
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadComments() {
    const res = await api.getComments(filter);
    setComments(res.comments);
  }

  useEffect(() => {
    void loadComments();
  }, [filter]);

  async function handleSync() {
    setSyncing(true);
    setBanner(null);
    try {
      const res = await api.syncComments();
      await loadComments();
      setBanner({
        type: 'ok',
        text: `Synced comments from Instagram (${res.enqueued} new queued).`,
      });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Sync failed' });
    } finally {
      setSyncing(false);
    }
  }

  async function handleToggleHide(c: CommentEventItem) {
    setBanner(null);
    const currentStatus = c.moderationStatus ?? 'visible';
    const nextHide = currentStatus !== 'hidden';
    try {
      const res = await api.hideComment(c.commentId, nextHide);
      if (res.comment) {
        setComments((prev) => prev.map((x) => (x._id === c._id ? res.comment! : x)));
      }
      setBanner({
        type: 'ok',
        text: nextHide ? 'Comment hidden on Instagram.' : 'Comment unhidden on Instagram.',
      });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Moderation failed' });
    }
  }

  async function handleDelete(c: CommentEventItem) {
    setBanner(null);
    try {
      const res = await api.deleteComment(c.commentId);
      if (res.comment) {
        setComments((prev) => prev.map((x) => (x._id === c._id ? res.comment! : x)));
      }
      setBanner({ type: 'ok', text: 'Comment deleted on Instagram.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed' });
    }
  }

  async function handleReplySubmit(commentId: string) {
    if (!replyText.trim()) return;
    setBanner(null);
    try {
      await api.replyToComment(commentId, replyText.trim());
      setReplyTarget(null);
      setReplyText('');
      await loadComments();
      setBanner({ type: 'ok', text: 'Public reply posted on Instagram.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Reply failed' });
    }
  }

  const matchedCount = comments.filter((c) => Boolean(c.matchedRuleId)).length;
  const dmSentCount = comments.filter((c) => c.privateReplyStatus === 'sent').length;
  const spamCount = comments.filter((c) => c.spamFlagged).length;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Interactive Summary Header & Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Comment-to-DM <span className="ig-text-gradient">Flow &amp; Moderation</span>
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Track each comment through rule matching, public reply, private DM, or spam moderation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-white p-1 studio-card">
            {(['all', 'matched', 'spam', 'hidden'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                  filter === f ? 'ig-gradient text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            onClick={() => void handleSync()}
            disabled={syncing}
            className="rounded-xl ig-gradient px-4 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50 transition"
          >
            {syncing ? 'Syncing...' : 'Sync from Instagram'}
          </button>
        </div>
      </div>

      {/* Quick Interactive Flow KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          { label: 'Visible in View', val: comments.length, filterKey: 'all' as const, color: 'bg-[#833AB4]' },
          { label: 'Rules Matched', val: matchedCount, filterKey: 'matched' as const, color: 'bg-[#C13584]' },
          { label: 'Private DMs Sent', val: dmSentCount, filterKey: 'matched' as const, color: 'bg-[#E1306C]' },
          { label: 'Spam Flagged', val: spamCount, filterKey: 'spam' as const, color: 'bg-[#F77737]' },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => setFilter(stat.filterKey)}
            className="studio-card studio-card-hover rounded-2xl p-4 flex items-center gap-3.5 text-left"
          >
            <div
              className={`h-10 w-10 shrink-0 rounded-full ${stat.color} text-white flex items-center justify-center text-sm font-extrabold`}
            >
              {stat.val}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {stat.label}
              </p>
              <p className="text-xs font-semibold text-slate-700 mt-0.5">Click to filter</p>
            </div>
          </button>
        ))}
      </div>

      {banner && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm ${
            banner.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Visual Comment Automation Flow List */}
      <div className="space-y-3">
        {comments.length === 0 ? (
          <div className="studio-card rounded-2xl p-14 text-center text-xs font-medium text-slate-500">
            No comments recorded for this filter yet.
          </div>
        ) : (
          comments.map((c) => {
            const modStatus = c.moderationStatus ?? 'visible';
            const modBadgeStyle =
              modStatus === 'visible'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : modStatus === 'hidden'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200';

            return (
              <div
                key={c._id}
                className="studio-card studio-card-hover rounded-2xl p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full ig-gradient-diag p-[2px]">
                      <div className="h-full w-full rounded-full bg-white flex items-center justify-center text-xs font-extrabold text-[#833AB4]">
                        {(c.fromUsername || c.fromId || 'U').slice(0, 1).toUpperCase()}
                      </div>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">
                          {c.fromUsername ? `@${c.fromUsername}` : c.fromId}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          via {c.source}
                        </span>
                        {c.spamFlagged && (
                          <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                            Spam Shield
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-800 mt-0.5">“{c.text}”</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${modBadgeStyle}`}
                    >
                      {modStatus}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {new Date(c.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Visual 3-Step Automation Pipeline + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <FlowStep
                      label={c.matchedRuleId ? `Rule: ${c.matchedRuleId.name}` : 'No Rule Match'}
                      status={c.matchedRuleId ? 'ok' : 'skipped'}
                    />
                    <span className="text-slate-300 font-bold">&rarr;</span>
                    <FlowStep
                      label={`Public Reply: ${c.publicReplyStatus || 'pending'}`}
                      status={mapReplyState(c.publicReplyStatus)}
                    />
                    <span className="text-slate-300 font-bold">&rarr;</span>
                    <FlowStep
                      label={`Private DM: ${c.privateReplyStatus || 'pending'}`}
                      status={mapReplyState(c.privateReplyStatus)}
                    />
                  </div>

                  {modStatus !== 'deleted' && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        onClick={() => {
                          setReplyTarget(replyTarget === c.commentId ? null : c.commentId);
                          setReplyText('');
                        }}
                        className="rounded-lg bg-purple-50 px-3 py-1.5 font-bold text-[#833AB4] hover:bg-[#833AB4] hover:text-white transition"
                      >
                        Reply
                      </button>
                      <button
                        onClick={() => void handleToggleHide(c)}
                        className="rounded-lg bg-slate-100 px-3 py-1.5 font-bold text-slate-700 hover:bg-amber-50 hover:text-amber-700 transition"
                      >
                        {modStatus === 'hidden' ? 'Unhide' : 'Hide'}
                      </button>
                      <button
                        onClick={() => void handleDelete(c)}
                        className="rounded-lg bg-rose-50 px-3 py-1.5 font-bold text-[#E1306C] hover:bg-[#E1306C] hover:text-white transition"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {replyTarget === c.commentId && (
                  <div className="flex gap-2 pt-1 animate-fade-in max-w-xl">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a public Instagram reply..."
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#E1306C] focus:bg-white focus:outline-none"
                    />
                    <button
                      onClick={() => void handleReplySubmit(c.commentId)}
                      className="rounded-xl ig-gradient px-4 py-2 text-xs font-bold text-white"
                    >
                      Post Reply
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
