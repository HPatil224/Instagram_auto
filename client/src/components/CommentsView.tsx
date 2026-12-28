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
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#FAFAFA]">
            Comments &amp; <span className="italic text-shimmer">Moderation</span>
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Inspect post &amp; Reel comments, reply publicly, or hide/delete spam directly on Instagram.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full border border-white/10 bg-[#121216] p-1">
            {(['all', 'matched', 'spam', 'hidden'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === f
                    ? 'bg-gradient-to-r from-[#F0643E] to-[#F59E0B] text-white shadow-sm'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            onClick={() => void handleSync()}
            disabled={syncing}
            className="rounded-full bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-white/90 disabled:opacity-50 transition active:scale-[0.97]"
          >
            {syncing ? 'Syncing...' : 'Sync from Instagram'}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium bg-[#16161B] ${
            banner.type === 'ok'
              ? 'border-white/15 text-[#FAFAFA]'
              : 'border-[#F0643E]/40 text-[#F0643E]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Clean Structured Moderation Feed */}
      <div className="studio-card rounded-3xl overflow-hidden divide-y divide-white/5">
        {comments.length === 0 ? (
          <div className="p-14 text-center text-xs text-[#71717A]">
            No comments recorded for this filter yet.
          </div>
        ) : (
          comments.map((c) => (
            <div
              key={c._id}
              className="p-5 sm:px-6 transition-colors hover:bg-white/[0.02] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-sm text-[#FAFAFA]">
                    {c.fromUsername ? `@${c.fromUsername}` : c.fromId}
                  </span>

                  {c.matchedRuleId && (
                    <span className="font-mono text-[11px] text-[#F0643E]">
                      · {c.matchedRuleId.name}
                    </span>
                  )}

                  {c.spamFlagged && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#F59E0B]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                      Spam Shield
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#09090B] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4D4D8] capitalize">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        c.moderationStatus === 'visible'
                          ? 'bg-white'
                          : c.moderationStatus === 'hidden'
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#F0643E]'
                      }`}
                    />
                    {c.moderationStatus}
                  </span>
                  <span className="font-mono text-[11px] text-[#71717A]">
                    {new Date(c.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-[#E4E4E7]">{c.text}</p>
                  <p className="font-mono text-[11px] text-[#71717A]">
                    Public Reply: <span className="text-[#D4D4D8]">{c.publicReplyStatus}</span> ·
                    Private DM: <span className="text-[#D4D4D8]">{c.privateReplyStatus}</span>
                  </p>
                </div>

                {c.moderationStatus !== 'deleted' && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      onClick={() => {
                        setReplyTarget(replyTarget === c.commentId ? null : c.commentId);
                        setReplyText('');
                      }}
                      className="rounded-full border border-white/15 bg-[#18181D] px-3.5 py-1.5 font-semibold text-[#FAFAFA] transition hover:border-white/35"
                    >
                      Reply
                    </button>
                    <button
                      onClick={() => void handleToggleHide(c)}
                      className="rounded-full border border-white/15 bg-[#18181D] px-3.5 py-1.5 font-semibold text-[#D4D4D8] transition hover:border-[#F59E0B] hover:text-[#F59E0B]"
                    >
                      {c.moderationStatus === 'hidden' ? 'Unhide' : 'Hide'}
                    </button>
                    <button
                      onClick={() => void handleDelete(c)}
                      className="rounded-full border border-white/15 bg-[#18181D] px-3.5 py-1.5 font-semibold text-[#A1A1AA] transition hover:border-[#F0643E] hover:text-[#F0643E]"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>

              {replyTarget === c.commentId && (
                <div className="flex gap-2 pt-2 animate-fade-in max-w-xl">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write public reply..."
                    className="flex-1 rounded-xl border border-white/15 bg-[#09090B] px-3.5 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#F0643E]"
                  />
                  <button
                    onClick={() => void handleReplySubmit(c.commentId)}
                    className="rounded-xl bg-gradient-to-r from-[#F0643E] to-[#F59E0B] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Post
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
