import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { api } from '../api/client';
import type { PostMediaItem, PublishPostType, ScheduledPostItem } from '../types';

const POST_TYPE_INFO: Record<PublishPostType, { label: string; hint: string }> = {
  IMAGE: { label: 'Image', hint: '1 JPG/PNG feed post (1:1 or 4:5)' },
  CAROUSEL: { label: 'Carousel', hint: '2 to 10 swipeable images/videos' },
  REELS: { label: 'Reels', hint: '1 vertical MP4/MOV video (9:16)' },
  STORIES: { label: 'Story', hint: '1 vertical 24h frame (no API caption)' },
};

const STATUS_STYLE: Record<ScheduledPostItem['status'], { bg: string; text: string; dot: string }> = {
  draft: { bg: 'bg-[#EEF1F8]', text: 'text-[#646787]', dot: 'bg-[#94A3B8]' },
  scheduled: { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', dot: 'bg-[#F59E0B]' },
  processing: { bg: 'bg-[#EEF0FB]', text: 'text-[#5246AD]', dot: 'bg-[#5246AD] animate-pulse' },
  published: { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', dot: 'bg-[#22C55E]' },
  failed: { bg: 'bg-[#FFF1F4]', text: 'text-[#E11D48]', dot: 'bg-[#FF6384]' },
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
    <div className="w-full px-5 sm:px-8 py-4 pb-8 space-y-5">
      {quota && (
        <div className="flex justify-end">
          <div className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#5B5E7D] shadow-studio">
            24h Publishing Quota:{' '}
            <span className="font-mono font-bold text-[#5246AD]">
              {quota.quotaUsage} / {quota.quotaTotal}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Composer */}
        <section className="lg:col-span-5 studio-card rounded-[22px] p-6 space-y-5">
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#EEF1F8] p-1">
            {(Object.keys(POST_TYPE_INFO) as PublishPostType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPostType(t)}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  postType === t
                    ? 'hero-indigo text-white'
                    : 'text-[#646787] hover:text-[#181833]'
                }`}
              >
                {POST_TYPE_INFO[t].label}
              </button>
            ))}
          </div>

          <p className="text-xs font-semibold text-[#5246AD]">{POST_TYPE_INFO[postType].hint}</p>

          <div className="rounded-2xl border-2 border-dashed border-[#D6DBEE] bg-[#F7F8FC] p-4 space-y-3 transition-colors hover:border-[#5246AD]">
            <label className="block cursor-pointer">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#181833]">
                  Upload from Computer (Cloudinary)
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#6A6C8E]">
                  folder: apex-jee-ig
                </span>
              </div>
              <input
                type="file"
                accept="image/*,video/*"
                multiple={postType === 'CAROUSEL'}
                disabled={uploading}
                onChange={(e) => void handleFileSelect(e)}
                className="mt-2.5 block w-full text-xs text-[#5B5E7D] file:mr-3 file:rounded-lg file:border-0 file:bg-[#5246AD] file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:brightness-110 file:cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-2 pt-3 border-t border-[#E3E7F4]">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Or paste public https://... URL"
                className="flex-1 rounded-xl bg-white px-3 py-2 text-xs text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
              />
              <select
                value={urlMediaType}
                onChange={(e) => setUrlMediaType(e.target.value as 'IMAGE' | 'VIDEO')}
                className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-[#181833] focus:outline-none"
              >
                <option value="IMAGE">IMG</option>
                <option value="VIDEO">VID</option>
              </select>
              <button
                type="button"
                onClick={handleAddUrl}
                className="rounded-xl bg-[#EEF0FB] hover:bg-[#5246AD] hover:text-white px-3.5 py-2 text-xs font-bold text-[#5246AD] transition"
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
                    className={`cursor-pointer flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition ${
                      previewIdx === idx
                        ? 'bg-[#EEF0FB] ring-1 ring-[#5246AD]'
                        : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0 font-mono text-[10px] font-bold text-[#5246AD]">
                        {m.mediaType}
                      </span>
                      <span className="truncate font-mono text-[11px] text-[#4A4C6E]">{m.url}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        removeMedia(idx);
                      }}
                      className="text-[#E11D48] hover:underline text-[11px] font-bold shrink-0"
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
                <label className="block text-xs font-bold text-[#363858] mb-1.5">Caption</label>
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a caption (e.g. Comment 'DETAILS' for Apex JEE batch fees & timings)..."
                  className="w-full rounded-xl bg-[#F4F6FB] px-4 py-3 text-xs text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EEF1F8] p-1">
              <button
                type="button"
                onClick={() => setPublishNow(true)}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  publishNow ? 'bg-white text-[#5246AD] shadow-sm' : 'text-[#646787]'
                }`}
              >
                Publish Immediately
              </button>
              <button
                type="button"
                onClick={() => setPublishNow(false)}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  !publishNow ? 'bg-white text-[#5246AD] shadow-sm' : 'text-[#646787]'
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
                  className="w-full rounded-xl bg-[#F4F6FB] px-3.5 py-2.5 text-xs font-medium text-[#181833] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                  required
                />
              </div>
            )}

            {banner && (
              <div
                className={`animate-fade-in rounded-xl px-4 py-2.5 text-xs font-semibold ${
                  banner.type === 'ok'
                    ? 'bg-[#EEF0FB] text-[#5246AD]'
                    : 'bg-[#FFF1F4] text-[#E11D48]'
                }`}
              >
                {banner.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploading}
              className="w-full rounded-xl hero-indigo py-3 text-sm font-semibold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-45"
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

        {/* Live Instagram Phone Preview */}
        <aside className="lg:col-span-3 studio-card rounded-[22px] p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#181833]">Live Preview</span>
            <span className="rounded-full bg-[#EEF0FB] px-2.5 py-0.5 text-[10px] font-bold text-[#5246AD]">
              {POST_TYPE_INFO[postType].label}
            </span>
          </div>

          <div className="mx-auto rounded-[24px] border border-[#E3E7F4] bg-white overflow-hidden shadow-studio">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-white border-b border-[#EEF1F8]">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-full hero-coral flex items-center justify-center text-[10px] font-bold text-white">
                  A
                </div>
                <span className="text-[11px] font-bold text-[#181833]">apex_jee_academy</span>
              </div>
              <span className="text-xs font-bold text-[#6A6C8E]">•••</span>
            </div>

            <div
              className={`relative bg-[#F4F6FB] flex items-center justify-center overflow-hidden ${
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
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <div className="text-center px-6">
                  <p className="text-base font-bold text-[#5246AD]">Apex Studio</p>
                  <p className="mt-1 text-[11px] font-medium text-[#6A6C8E]">
                    Upload or paste URL to preview
                  </p>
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
                        idx === previewIdx ? 'w-4 bg-[#5246AD]' : 'w-1.5 bg-[#CBD5E1]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {postType !== 'STORIES' && (
              <div className="bg-white p-3.5 text-[11px] leading-relaxed text-[#181833] border-t border-[#EEF1F8]">
                <span className="font-bold mr-1.5">apex_jee_academy</span>
                <span className="text-[#4A4C6E] whitespace-pre-line">
                  {caption || 'Your caption appears right here...'}
                </span>
              </div>
            )}
          </div>
        </aside>

        {/* Publishing Queue */}
        <section className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-[#181833]">Publishing Queue</h2>
            <span className="text-xs font-semibold text-[#5246AD]">{posts.length} posts</span>
          </div>

          <div className="space-y-3 max-h-[74vh] overflow-y-auto pr-1">
            {posts.length === 0 ? (
              <div className="studio-card rounded-2xl p-8 text-center text-xs font-medium text-[#6A6C8E]">
                No scheduled or published posts yet.
              </div>
            ) : (
              posts.map((post) => {
                const st = STATUS_STYLE[post.status];
                return (
                  <div
                    key={post._id}
                    className="studio-card studio-card-hover rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#5246AD]">
                          {post.type}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${st.bg} ${st.text}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {post.status}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-[#6A6C8E]">
                        {new Date(post.scheduledFor).toLocaleString()}
                      </span>
                    </div>

                    {post.caption && (
                      <p className="text-xs text-[#363858] line-clamp-2 whitespace-pre-line">
                        {post.caption}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-[#646787] pt-2 border-t border-[#EEF1F8]">
                      <span>
                        {post.mediaItems.length} asset(s)
                        {post.igMediaId && (
                          <span className="font-mono font-semibold text-[#181833] ml-2">
                            ID: {post.igMediaId}
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2.5">
                        {post.status === 'failed' && (
                          <button
                            type="button"
                            disabled={retryingId === post._id}
                            onClick={() => void handleRetry(post._id)}
                            className="rounded-lg bg-[#EEF0FB] px-2.5 py-1 text-[11px] font-bold text-[#5246AD] hover:bg-[#5246AD] hover:text-white transition disabled:opacity-45"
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
                            className="text-[#E11D48] hover:underline font-bold transition"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {post.error && (
                      <div className="rounded-xl bg-[#FFF1F4] px-3 py-2 text-[11px] font-medium text-[#E11D48]">
                        {post.error}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
