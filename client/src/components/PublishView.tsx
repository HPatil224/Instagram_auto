import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { api } from '../api/client';
import type { PostMediaItem, PublishPostType, ScheduledPostItem } from '../types';

const POST_TYPE_INFO: Record<PublishPostType, { label: string; hint: string }> = {
  IMAGE: { label: 'Single Image', hint: '1 JPG/PNG image (public HTTPS URL)' },
  CAROUSEL: { label: 'Carousel', hint: '2 to 10 images or videos' },
  REELS: { label: 'Reels', hint: '1 MP4/MOV video (9:16 recommended)' },
  STORIES: { label: 'Story', hint: '1 image or video (captions ignored by Meta)' },
};

const STATUS_BADGE: Record<ScheduledPostItem['status'], string> = {
  draft: 'bg-slate-800 text-slate-300 border-slate-700',
  scheduled: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  processing: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  published: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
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
  const [urlInput, setUrlInput] = useState('');
  const [urlMediaType, setUrlMediaType] = useState<'IMAGE' | 'VIDEO'>('IMAGE');
  const [caption, setCaption] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [scheduledFor, setScheduledFor] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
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
      // Quota is optional if token/network isn't ready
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
      setBanner({ type: 'ok', text: `Uploaded ${uploaded.length} file(s) to Cloudinary.` });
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
          ? 'Post queued for immediate publishing to Instagram!'
          : 'Post scheduled successfully!',
      });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create post' });
    } finally {
      setSubmitting(false);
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

  return (
    <div className="p-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Composer */}
      <section className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-5 h-fit">
        <div>
          <h2 className="text-base font-bold text-white">Create Instagram Post</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Upload to Cloudinary or paste public HTTPS media URLs.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(Object.keys(POST_TYPE_INFO) as PublishPostType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setPostType(t)}
              className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition border ${
                postType === t
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {POST_TYPE_INFO[t].label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-indigo-300">{POST_TYPE_INFO[postType].hint}</p>

        {/* Upload or URL */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
          <label className="block">
            <span className="block text-xs font-medium text-slate-300 mb-1.5">
              Upload Media (Cloudinary)
            </span>
            <input
              type="file"
              accept="image/*,video/*"
              multiple={postType === 'CAROUSEL'}
              disabled={uploading}
              onChange={(e) => void handleFileSelect(e)}
              className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500"
            />
          </label>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Or paste https://... media URL"
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={urlMediaType}
              onChange={(e) => setUrlMediaType(e.target.value as 'IMAGE' | 'VIDEO')}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
            >
              <option value="IMAGE">IMG</option>
              <option value="VIDEO">VID</option>
            </select>
            <button
              type="button"
              onClick={handleAddUrl}
              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Add
            </button>
          </div>

          {mediaItems.length > 0 && (
            <div className="space-y-1.5 pt-2">
              {mediaItems.map((m, idx) => (
                <div
                  key={`${m.url}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-indigo-300">
                      {m.mediaType}
                    </span>
                    <span className="truncate text-slate-300">{m.url}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeMedia(idx)}
                    className="text-rose-400 hover:text-rose-300 text-[11px] font-semibold shrink-0"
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
              <label className="block text-xs font-medium text-slate-400 mb-1">Caption</label>
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write a caption (e.g. Comment 'DETAILS' for Apex JEE batch fees & timings)..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPublishNow(true)}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold border ${
                publishNow
                  ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              Publish Now
            </button>
            <button
              type="button"
              onClick={() => setPublishNow(false)}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold border ${
                !publishNow
                  ? 'bg-sky-600/20 border-sky-500/40 text-sky-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              Schedule Later
            </button>
          </div>

          {!publishNow && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Schedule Date & Time</label>
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                required
              />
            </div>
          )}

          {banner && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                banner.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {banner.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || uploading}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
          >
            {uploading
              ? 'Uploading media...'
              : submitting
                ? 'Queueing...'
                : publishNow
                  ? 'Publish to Instagram'
                  : 'Schedule Post'}
          </button>
        </form>
      </section>

      {/* Right: Queue & Published Posts */}
      <section className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Publishing Queue & History</h2>
            <p className="text-xs text-slate-400">
              Auto-refreshes every 5s as containers transcode and publish.
            </p>
          </div>
          {quota && (
            <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
              24h Meta Quota: <strong>{quota.quotaUsage}</strong> / {quota.quotaTotal}
            </span>
          )}
        </div>

        <div className="space-y-3">
          {posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              No scheduled or published posts yet.
            </div>
          ) : (
            posts.map((post) => (
              <div
                key={post._id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[11px] font-bold text-indigo-300">
                      {post.type}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[post.status]}`}
                    >
                      {post.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>{new Date(post.scheduledFor).toLocaleString()}</span>
                    {(post.status === 'scheduled' || post.status === 'failed' || post.status === 'draft') && (
                      <button
                        onClick={() => void handleDelete(post._id)}
                        className="text-rose-400 hover:text-rose-300 font-medium"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {post.caption && (
                  <p className="text-xs text-slate-200 whitespace-pre-line">{post.caption}</p>
                )}

                <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                  <span>{post.mediaItems.length} media item(s)</span>
                  {post.igMediaId && (
                    <span className="text-emerald-400">· IG Media ID: {post.igMediaId}</span>
                  )}
                </div>

                {post.error && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {post.error}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
