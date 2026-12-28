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
    <div className="w-full px-5 sm:px-8 py-4 pb-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-studio">
          {(['all', 'matched', 'spam', 'hidden'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition ${
                filter === f ? 'hero-indigo text-white' : 'text-[#646787] hover:text-[#181833]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <button
          onClick={() => void handleSync()}
          disabled={syncing}
          className="rounded-xl hero-indigo px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50 transition"
        >
          {syncing ? 'Syncing...' : 'Sync from Instagram'}
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold shadow-studio ${
            banner.type === 'ok'
              ? 'bg-[#EEF0FB] text-[#5246AD]'
              : 'bg-[#FFF1F4] text-[#E11D48]'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="studio-card rounded-[22px] overflow-hidden divide-y divide-[#EEF1F8]">
        {comments.length === 0 ? (
          <div className="p-14 text-center text-xs font-medium text-[#6A6C8E]">
            No comments recorded for this filter yet.
          </div>
        ) : (
          comments.map((c) => (
            <div
              key={c._id}
              className="p-5 sm:px-6 transition-colors hover:bg-[#F9FAFD] space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="h-8 w-8 rounded-full bg-[#EEF0FB] text-[#5246AD] flex items-center justify-center text-xs font-bold">
                    {(c.fromUsername || c.fromId || 'U').slice(0, 1).toUpperCase()}
                  </div>
                  <span className="font-bold text-sm text-[#181833]">
                    {c.fromUsername ? `@${c.fromUsername}` : c.fromId}
                  </span>

                  {c.matchedRuleId && (
                    <span className="rounded-full bg-[#EEF0FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#5246AD]">
                      {c.matchedRuleId.name}
                    </span>
                  )}

                  {c.spamFlagged && (
                    <span className="rounded-full bg-[#FFF1F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                      Spam Shield
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                      c.moderationStatus === 'visible'
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : c.moderationStatus === 'hidden'
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#FFF1F4] text-[#E11D48]'
                    }`}
                  >
                    {c.moderationStatus}
                  </span>
                  <span className="text-[11px] font-medium text-[#6A6C8E]">
                    {new Date(c.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pl-10">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#181833]">{c.text}</p>
                  <p className="text-xs text-[#646787]">
                    Public Reply: <strong className="text-[#181833]">{c.publicReplyStatus}</strong> ·
                    Private DM: <strong className="text-[#181833]">{c.privateReplyStatus}</strong>
                  </p>
                </div>

                {c.moderationStatus !== 'deleted' && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      onClick={() => {
                        setReplyTarget(replyTarget === c.commentId ? null : c.commentId);
                        setReplyText('');
                      }}
                      className="rounded-lg bg-[#EEF0FB] px-3 py-1.5 font-semibold text-[#5246AD] hover:bg-[#5246AD] hover:text-white transition"
                    >
                      Reply
                    </button>
                    <button
                      onClick={() => void handleToggleHide(c)}
                      className="rounded-lg bg-[#F4F6FB] px-3 py-1.5 font-semibold text-[#4A4C6E] hover:bg-[#FFE8EE] hover:text-[#E11D48] transition"
                    >
                      {c.moderationStatus === 'hidden' ? 'Unhide' : 'Hide'}
                    </button>
                    <button
                      onClick={() => void handleDelete(c)}
                      className="rounded-lg bg-[#FFF1F4] px-3 py-1.5 font-semibold text-[#E11D48] hover:bg-[#FF6384] hover:text-white transition"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>

              {replyTarget === c.commentId && (
                <div className="flex gap-2 pt-2 pl-10 animate-fade-in max-w-xl">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write public reply..."
                    className="flex-1 rounded-xl bg-[#F4F6FB] px-3.5 py-2 text-xs text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                  />
                  <button
                    onClick={() => void handleReplySubmit(c.commentId)}
                    className="rounded-xl hero-indigo px-4 py-2 text-xs font-semibold text-white"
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
