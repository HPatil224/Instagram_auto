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
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-[#141413]">Comments &amp; Moderation</h1>
          <p className="text-xs text-[#6B6960] mt-1">
            Inspect post/Reel comments, reply publicly, or hide/delete spam directly on Instagram.
          </p>
        </div>

        <button
          onClick={() => void handleSync()}
          disabled={syncing}
          className="rounded-full bg-[#141413] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A27] disabled:opacity-50 transition"
        >
          {syncing ? 'Syncing...' : 'Sync from Instagram'}
        </button>
      </div>

      <div className="inline-flex rounded-full border border-[#E6E4DC] bg-[#EFEDE6] p-1">
        {(['all', 'matched', 'spam', 'hidden'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
              filter === f ? 'bg-white text-[#141413] shadow-sm' : 'text-[#6B6960] hover:text-[#141413]'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="space-y-3">
        {comments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8D5CB] bg-white/60 p-10 text-center text-xs text-[#7A786F]">
            No comments recorded for this filter yet.
          </div>
        ) : (
          comments.map((c) => (
            <div
              key={c._id}
              className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-[#141413]">
                    {c.fromUsername ? `@${c.fromUsername}` : c.fromId}
                  </span>
                  {c.matchedRuleId && (
                    <span className="rounded-full bg-[#FFF0EC] border border-[#FCD5B5] px-2.5 py-0.5 text-[10px] font-semibold text-[#E8502C]">
                      Rule: {c.matchedRuleId.name}
                    </span>
                  )}
                  {c.spamFlagged && (
                    <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700">
                      Spam Shield
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      c.moderationStatus === 'visible'
                        ? 'bg-emerald-50 text-emerald-700'
                        : c.moderationStatus === 'hidden'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {c.moderationStatus}
                  </span>
                </div>

                <span className="font-mono text-[10px] text-[#7A786F]">
                  {new Date(c.createdAt).toLocaleString()}
                </span>
              </div>

              <p className="text-sm text-[#141413]">{c.text}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F2F1EC] text-[11px]">
                <div className="flex gap-3 font-mono text-[#7A786F]">
                  <span>Public: {c.publicReplyStatus}</span>
                  <span>Private DM: {c.privateReplyStatus}</span>
                </div>

                {c.moderationStatus !== 'deleted' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setReplyTarget(replyTarget === c.commentId ? null : c.commentId);
                        setReplyText('');
                      }}
                      className="rounded-full border border-[#E2E0D8] bg-white px-3 py-1 font-semibold text-[#141413] hover:border-[#141413]"
                    >
                      Reply
                    </button>
                    <button
                      onClick={() => void handleToggleHide(c)}
                      className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      {c.moderationStatus === 'hidden' ? 'Unhide' : 'Hide'}
                    </button>
                    <button
                      onClick={() => void handleDelete(c)}
                      className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>

              {replyTarget === c.commentId && (
                <div className="flex gap-2 pt-1 animate-fade-in">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write public reply..."
                    className="flex-1 rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-1.5 text-xs focus:outline-none focus:border-[#141413]"
                  />
                  <button
                    onClick={() => void handleReplySubmit(c.commentId)}
                    className="rounded-xl bg-[#E8502C] px-4 py-1.5 text-xs font-semibold text-white"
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
