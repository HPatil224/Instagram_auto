import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { CommentEventItem } from '../types';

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
    const nextHide = c.moderationStatus !== 'hidden';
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

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#F4F1EA]">
            Comments &amp; <span className="italic text-shimmer">Moderation</span>
          </h1>
          <p className="text-xs text-[#8A867C] mt-1">
            Inspect post &amp; Reel comments, reply publicly, or hide/delete spam directly on Instagram.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full border border-white/10 bg-[#16161B] p-1">
            {(['all', 'matched', 'spam', 'hidden'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === f ? 'bg-[#F0643E] text-white shadow-sm' : 'text-[#8A867C] hover:text-[#F4F1EA]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            onClick={() => void handleSync()}
            disabled={syncing}
            className="rounded-full bg-[#1D1D24] border border-white/15 px-4 py-2 text-xs font-semibold text-[#F4F1EA] hover:border-[#F0643E] disabled:opacity-50 transition"
          >
            {syncing ? 'Syncing...' : 'Sync from Instagram'}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            banner.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {comments.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 rounded-2xl border border-dashed border-white/15 bg-[#16161B] p-12 text-center text-xs text-[#8A867C]">
            No comments recorded for this filter yet.
          </div>
        ) : (
          comments.map((c) => (
            <div
              key={c._id}
              className="studio-card rounded-2xl p-5 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#F4F1EA]">
                    {c.fromUsername ? `@${c.fromUsername}` : c.fromId}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      c.moderationStatus === 'visible'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : c.moderationStatus === 'hidden'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {c.moderationStatus}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {c.matchedRuleId && (
                    <span className="rounded-full bg-[#F0643E]/15 border border-[#F0643E]/30 px-2.5 py-0.5 text-[10px] font-semibold text-[#F0643E]">
                      Rule: {c.matchedRuleId.name}
                    </span>
                  )}
                  {c.spamFlagged && (
                    <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                      Spam Shield
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#E8E4DA] leading-relaxed">{c.text}</p>
              </div>

              <div className="space-y-3 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#8A867C]">
                  <span>
                    Public: {c.publicReplyStatus} · DM: {c.privateReplyStatus}
                  </span>
                  <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                </div>

                {c.moderationStatus !== 'deleted' && (
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <button
                      onClick={() => {
                        setReplyTarget(replyTarget === c.commentId ? null : c.commentId);
                        setReplyText('');
                      }}
                      className="rounded-full border border-white/15 bg-[#1D1D24] px-3 py-1 font-semibold text-[#F4F1EA] hover:border-[#F0643E]"
                    >
                      Reply
                    </button>
                    <button
                      onClick={() => void handleToggleHide(c)}
                      className="rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 font-semibold text-amber-300 hover:bg-amber-500/25"
                    >
                      {c.moderationStatus === 'hidden' ? 'Unhide' : 'Hide'}
                    </button>
                    <button
                      onClick={() => void handleDelete(c)}
                      className="rounded-full border border-rose-500/30 bg-rose-500/15 px-3 py-1 font-semibold text-rose-300 hover:bg-rose-500/25"
                    >
                      Delete
                    </button>
                  </div>
                )}

                {replyTarget === c.commentId && (
                  <div className="flex gap-2 pt-1 animate-fade-in">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write public reply..."
                      className="flex-1 rounded-xl border border-white/15 bg-[#0D0D10] px-3 py-1.5 text-xs text-[#F4F1EA] focus:outline-none focus:border-[#F0643E]"
                    />
                    <button
                      onClick={() => void handleReplySubmit(c.commentId)}
                      className="rounded-xl bg-[#F0643E] px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      Post
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
