import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { api } from '../api/client';
import type { PostMediaItem, PublishPostType, ScheduledPostItem } from '../types';

const POST_TYPE_INFO: Record<PublishPostType, { label: string; hint: string }> = {
  IMAGE: { label: 'Image', hint: '1 JPG/PNG feed post (1:1 or 4:5)' },
  CAROUSEL: { label: 'Carousel', hint: '2 to 10 swipeable images/videos' },
  REELS: { label: 'Reels', hint: '1 vertical MP4/MOV video (9:16)' },
  STORIES: { label: 'Story', hint: '1 vertical 24h frame (no API caption)' },
};

const STATUS_DOT: Record<ScheduledPostItem['status'], string> = {
  draft: 'bg-[#71717A]',
  scheduled: 'bg-[#F59E0B]',
  processing: 'bg-[#F0643E] animate-pulse',
  published: 'bg-white',
  failed: 'bg-[#F0643E]',
};

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function PublishView() {
  const [postType, setPostType] = useState<PublishPostType>('IMAGE');
  const [mediaItems, setMediaItems] = useState<PostMediaItem[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [urlInput, setUrlInput] = useState('');
  const [urlMediaType, setUrlMediaType] = useState<'IMAGE' | 'VIDEO'>('IMAGE');
  const [caption, setCaption] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [scheduledFor, setScheduledFor] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [posts, setPosts] = useState<ScheduledPostItem[]>([]);
  const [quota, setQuota] = useState<{ quotaUsage: number; quotaTotal: number } | null>(null);

  async function loadPosts() {
    const res = await api.getPosts();
    setPosts(res.posts);
  }

  async function loadQuota() {
    try {
      const q = await api.getPublishQuota();
      setQuota(q);
    } catch {
      // Optional if Meta quota endpoint unavailable
    }
  }

  useEffect(() => {
    void loadPosts();
    void loadQuota();
    const timer = setInterval(() => {
      void loadPosts();
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (previewIdx >= mediaItems.length) {
      setPreviewIdx(Math.max(0, mediaItems.length - 1));
    }
  }, [mediaItems.length, previewIdx]);

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setBanner(null);
    try {
      const uploaded: PostMediaItem[] = [];
      for (const file of Array.from(files)) {
        const base64 = await readFileAsBase64(file);
        const res = await api.uploadMedia({
          filename: file.name,
          mimeType: file.type || 'image/jpeg',
          base64,
        });
        uploaded.push({ url: res.url, mediaType: res.mediaType });
      }
      setMediaItems((prev) => [...prev, ...uploaded].slice(0, 10));
      setBanner({ type: 'ok', text: `Uploaded ${uploaded.length} asset(s) to Cloudinary.` });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function handleAddUrl() {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('https://')) {
      setBanner({ type: 'err', text: 'Media URL must start with https://' });
      return;
    }
    setMediaItems((prev) => [...prev, { url: trimmed, mediaType: urlMediaType }].slice(0, 10));
    setUrlInput('');
    setBanner(null);
  }

  function removeMedia(idx: number) {
    setMediaItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (mediaItems.length === 0) {
      setBanner({ type: 'err', text: 'Add or upload at least one media item first.' });
      return;
    }
    if (!publishNow && !scheduledFor) {
      setBanner({ type: 'err', text: 'Select a date & time to schedule.' });
      return;
    }

    setSubmitting(true);
    try {
      const isoSchedule = publishNow ? undefined : new Date(scheduledFor).toISOString();
      const res = await api.createPost({
        type: postType,
        mediaItems,
        caption: postType === 'STORIES' ? undefined : caption,
        publishNow,
        scheduledFor: isoSchedule,
      });
      setPosts((prev) => [res.post, ...prev]);
      setMediaItems([]);
      setCaption('');
      setBanner({
        type: 'ok',
        text: publishNow
          ? 'Post queued for immediate publishing to @apex_jee_academy!'
          : 'Post scheduled successfully!',
      });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create post' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetry(id: string) {
    setRetryingId(id);
    setBanner(null);
    try {
      const res = await api.retryPost(id);
      setPosts((prev) => prev.map((p) => (p._id === id ? res.post : p)));
      setBanner({ type: 'ok', text: 'Post re-queued for publishing.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Retry failed' });
    } finally {
      setRetryingId(null);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deletePost(id);
      setPosts((prev) => prev.filter((p) => p._id !== id));
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed' });
    }
  }

  const activeMedia = mediaItems[previewIdx];
  const isVertical = postType === 'REELS' || postType === 'STORIES';

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#FAFAFA]">
            Content <span className="italic text-shimmer">Studio</span>
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Compose, preview, and publish Images, Carousels, Reels, and Stories via Cloudinary + Meta.
          </p>
        </div>
        {quota && (
          <div className="rounded-full border border-white/10 bg-[#141418] px-4 py-1.5 text-xs text-[#A1A1AA]">
            24h Publishing Quota:{' '}
            <span className="font-mono font-bold text-[#FAFAFA]">
              {quota.quotaUsage} / {quota.quotaTotal}
            </span>
          </div>
        )}
      </div>

      {/* 3-Column Full-Canvas Grid: Composer + Phone Preview + Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Composer */}
        <section className="lg:col-span-5 studio-card rounded-3xl p-6 space-y-5">
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#09090B] p-1 border border-white/10">
            {(Object.keys(POST_TYPE_INFO) as PublishPostType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPostType(t)}
                className={`rounded-xl py-2 text-xs font-semibold transition-all duration-200 ${
                  postType === t
                    ? 'bg-gradient-to-r from-[#F0643E] to-[#F59E0B] text-white shadow-sm'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {POST_TYPE_INFO[t].label}
              </button>
            ))}
          </div>

          <p className="font-mono text-[11px] text-[#F59E0B]">{POST_TYPE_INFO[postType].hint}</p>

          <div className="rounded-2xl border border-dashed border-white/15 bg-[#09090B] p-4 space-y-3 transition-colors hover:border-[#F0643E]/60">
            <label className="block cursor-pointer">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#FAFAFA]">
                  Upload from Computer (Cloudinary)
                </span>
                <span className="font-mono text-[10px] text-[#71717A]">folder: apex-jee-ig</span>
              </div>
              <input
                type="file"
                accept="image/*,video/*"
                multiple={postType === 'CAROUSEL'}
                disabled={uploading}
                onChange={(e) => void handleFileSelect(e)}
                className="mt-2.5 block w-full text-xs text-[#71717A] file:mr-3 file:rounded-full file:border-0 file:bg-[#FAFAFA] file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-[#09090B] hover:file:bg-white/90 file:cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-2 pt-3 border-t border-white/10">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Or paste public https://... URL"
                className="flex-1 rounded-xl border border-white/10 bg-[#141418] px-3 py-1.5 text-xs text-[#FAFAFA] placeholder-[#52525B] focus:border-[#F0643E] focus:outline-none"
              />
              <select
                value={urlMediaType}
                onChange={(e) => setUrlMediaType(e.target.value as 'IMAGE' | 'VIDEO')}
                className="rounded-xl border border-white/10 bg-[#141418] px-2.5 py-1.5 text-xs font-semibold text-[#FAFAFA]"
              >
                <option value="IMAGE">IMG</option>
                <option value="VIDEO">VID</option>
              </select>
              <button
                type="button"
                onClick={handleAddUrl}
                className="rounded-xl bg-[#18181D] border border-white/15 hover:border-white/30 px-3.5 py-1.5 text-xs font-semibold text-[#FAFAFA] transition"
              >
                Add
              </button>
            </div>

            {mediaItems.length > 0 && (
              <div className="space-y-1.5 pt-2">
                {mediaItems.map((m, idx) => (
                  <div
                    key={`${m.url}-${idx}`}
                    onClick={() => setPreviewIdx(idx)}
                    className={`cursor-pointer flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                      previewIdx === idx
                        ? 'border-[#F0643E] bg-[#16161B]'
                        : 'border-white/10 bg-[#121216]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0 font-mono text-[10px] font-bold text-[#F0643E]">
                        {m.mediaType}
                      </span>
                      <span className="truncate font-mono text-[11px] text-[#A1A1AA]">{m.url}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        removeMedia(idx);
                      }}
                      className="text-[#A1A1AA] hover:text-[#F0643E] text-[11px] font-semibold shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {postType !== 'STORIES' && (
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#71717A] mb-1.5">
                  Caption
                </label>
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a caption (e.g. Comment 'DETAILS' for Apex JEE batch fees & timings)..."
                  className="w-full rounded-2xl border border-white/10 bg-[#09090B] px-4 py-3 text-xs text-[#FAFAFA] placeholder-[#52525B] focus:border-[#F0643E] focus:outline-none transition"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#09090B] p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setPublishNow(true)}
                className={`rounded-xl py-2 text-xs font-semibold transition-all duration-200 ${
                  publishNow
                    ? 'bg-[#1D1D22] text-[#FAFAFA] shadow-sm'
                    : 'text-[#71717A] hover:text-[#FAFAFA]'
                }`}
              >
                Publish Immediately
              </button>
              <button
                type="button"
                onClick={() => setPublishNow(false)}
                className={`rounded-xl py-2 text-xs font-semibold transition-all duration-200 ${
                  !publishNow
                    ? 'bg-[#1D1D22] text-[#FAFAFA] shadow-sm'
                    : 'text-[#71717A] hover:text-[#FAFAFA]'
                }`}
              >
                Schedule Date &amp; Time
              </button>
            </div>

            {!publishNow && (
              <div className="animate-fade-in">
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-[#FAFAFA] focus:border-[#F0643E] focus:outline-none"
                  required
                />
              </div>
            )}

            {banner && (
              <div
                className={`animate-fade-in rounded-xl border px-4 py-2.5 text-xs font-medium bg-[#141418] ${
                  banner.type === 'ok'
                    ? 'border-white/15 text-[#FAFAFA]'
                    : 'border-[#F0643E]/40 text-[#F0643E]'
                }`}
              >
                {banner.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploading}
              className="w-full rounded-xl bg-gradient-to-r from-[#F0643E] to-[#F59E0B] py-3 text-sm font-semibold text-white shadow-lg shadow-[#F0643E]/20 transition-all duration-200 hover:brightness-110 active:scale-[0.985] disabled:opacity-45"
            >
              {uploading
                ? 'Uploading to Cloudinary...'
                : submitting
                  ? 'Queueing...'
                  : publishNow
                    ? 'Publish to Instagram →'
                    : 'Schedule Post →'}
            </button>
          </form>
        </section>

        {/* Live Phone Preview */}
        <aside className="lg:col-span-3 studio-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
              Live Preview
            </span>
            <span className="rounded-full bg-[#09090B] border border-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#FAFAFA]">
              {POST_TYPE_INFO[postType].label}
            </span>
          </div>

          <div className="mx-auto rounded-[28px] border border-white/15 bg-[#09090B] overflow-hidden shadow-float">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#121216] border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-full bg-gradient-to-tr from-[#F0643E] to-[#F59E0B] p-[1.5px]">
                  <div className="h-full w-full rounded-full bg-[#121216] flex items-center justify-center text-[10px] font-bold text-[#FAFAFA]">
                    A
                  </div>
                </div>
                <span className="text-[11px] font-bold text-[#FAFAFA]">apex_jee_academy</span>
              </div>
              <span className="font-mono text-[10px] text-[#71717A]">•••</span>
            </div>

            <div
              className={`relative bg-[#050507] flex items-center justify-center overflow-hidden ${
                isVertical ? 'aspect-[9/14]' : 'aspect-square'
              }`}
            >
              {activeMedia ? (
                activeMedia.mediaType === 'VIDEO' ? (
                  <video src={activeMedia.url} controls className="h-full w-full object-cover" />
                ) : (
                  <img
                    src={activeMedia.url}
                    alt="Preview"
                    className="h-full w-full object-cover transition-all duration-300"
                  />
                )
              ) : (
                <div className="text-center px-6">
                  <p className="font-display text-2xl italic text-white/45">Apex Studio</p>
                  <p className="mt-1 text-[11px] text-white/25">Upload or paste URL to preview</p>
                </div>
              )}

              {postType === 'CAROUSEL' && mediaItems.length > 1 && (
                <div className="absolute bottom-2.5 inset-x-0 flex justify-center gap-1.5">
                  {mediaItems.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPreviewIdx(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === previewIdx ? 'w-4 bg-[#F0643E]' : 'w-1.5 bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {postType !== 'STORIES' && (
              <div className="bg-[#121216] p-3.5 text-[11px] leading-relaxed text-[#FAFAFA]">
                <span className="font-bold mr-1.5">apex_jee_academy</span>
                <span className="text-[#A1A1AA] whitespace-pre-line">
                  {caption || 'Your caption appears right here...'}
                </span>
              </div>
            )}
          </div>
        </aside>

        {/* Queue & History */}
        <section className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-[#FAFAFA]">Publishing Queue</h2>
            <span className="font-mono text-[11px] text-[#71717A]">{posts.length} posts</span>
          </div>

          <div className="space-y-3 max-h-[75vh] overflow-y-auto pr-1">
            {posts.length === 0 ? (
              <div className="studio-card rounded-2xl border-dashed p-8 text-center text-xs text-[#71717A]">
                No scheduled or published posts yet.
              </div>
            ) : (
              posts.map((post) => (
                <div
                  key={post._id}
                  className="studio-card studio-card-hover rounded-2xl p-4 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[11px] font-bold text-[#F0643E]">
                        {post.type}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#09090B] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4D4D8] capitalize">
                        <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[post.status]}`} />
                        {post.status}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#71717A]">
                      {new Date(post.scheduledFor).toLocaleString()}
                    </span>
                  </div>

                  {post.caption && (
                    <p className="text-xs text-[#D4D4D8] line-clamp-2 whitespace-pre-line">
                      {post.caption}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-[#71717A] pt-1.5 border-t border-white/10">
                    <span>
                      {post.mediaItems.length} asset(s)
                      {post.igMediaId && (
                        <span className="font-mono text-[#FAFAFA] ml-2">ID: {post.igMediaId}</span>
                      )}
                    </span>
                    <div className="flex items-center gap-3">
                      {post.status === 'failed' && (
                        <button
                          type="button"
                          disabled={retryingId === post._id}
                          onClick={() => void handleRetry(post._id)}
                          className="rounded-lg border border-[#F0643E]/40 bg-[#141418] px-2.5 py-0.5 text-[11px] font-semibold text-[#F0643E] hover:bg-[#F0643E] hover:text-white transition disabled:opacity-45"
                        >
                          {retryingId === post._id ? 'Retrying...' : 'Retry'}
                        </button>
                      )}
                      {(post.status === 'scheduled' ||
                        post.status === 'failed' ||
                        post.status === 'draft') && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(post._id)}
                          className="text-[#A1A1AA] hover:text-[#F0643E] font-semibold transition"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>

                  {post.error && (
                    <div className="rounded-xl border border-[#F0643E]/35 bg-[#09090B] px-3 py-2 text-[11px] text-[#F0643E]">
                      {post.error}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
