import type {
  AnalyticsResponse,
  ChatItem,
  CommentEventItem,
  DeliveryActionType,
  DeliveryLogItem,
  FollowGateConfig,
  IceBreakerItem,
  JobItem,
  KeywordRuleItem,
  KnowledgeEntryItem,
  LeadItem,
  LeadStatus,
  MessageItem,
  PersistentMenuItem,
  PostMediaItem,
  PublishPostType,
  ScheduledPostItem,
  SpamShieldConfig,
} from '../types';

const TOKEN_KEY = 'apex_admin_jwt';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  onUnauthorized = fn;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...init, headers });
  if (res.status === 401 && path !== '/api/auth/login') {
    setStoredToken(null);
    onUnauthorized?.();
    throw new Error('Session expired. Please sign in again.');
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login(username: string, password: string) {
    return apiFetch<{ token: string; username: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  me() {
    return apiFetch<{ username: string }>('/api/auth/me');
  },
  getChats() {
    return apiFetch<{ chats: ChatItem[] }>('/api/chats');
  },
  getChatDetail(id: string) {
    return apiFetch<{ chat: ChatItem; messages: MessageItem[]; lead: LeadItem | null }>(
      `/api/chats/${id}`
    );
  },
  togglePause(id: string, paused: boolean) {
    return apiFetch<{ chat: ChatItem }>(`/api/chats/${id}/pause`, {
      method: 'PATCH',
      body: JSON.stringify({ paused }),
    });
  },
  sendManualReply(id: string, text: string) {
    return apiFetch<{
      ok: boolean;
      message: MessageItem;
      chat: ChatItem;
      deliveryError?: string;
    }>(`/api/chats/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },
  getLeads(status?: LeadStatus | 'all') {
    const q = status && status !== 'all' ? `?status=${status}` : '';
    return apiFetch<{ leads: LeadItem[] }>(`/api/leads${q}`);
  },
  updateLead(
    id: string,
    patch: Partial<Pick<LeadItem, 'name' | 'phone' | 'email' | 'interest' | 'status' | 'notes'>>
  ) {
    return apiFetch<{ lead: LeadItem }>(`/api/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  getRules() {
    return apiFetch<{ rules: KeywordRuleItem[] }>('/api/rules');
  },
  toggleRule(id: string, isActive: boolean) {
    return apiFetch<{ rule: KeywordRuleItem }>(`/api/rules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  },
  createRule(payload: Omit<KeywordRuleItem, '_id' | 'isActive'>) {
    return apiFetch<{ rule: KeywordRuleItem }>('/api/rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getKnowledge() {
    return apiFetch<{ entries: KnowledgeEntryItem[] }>('/api/knowledge');
  },
  toggleKnowledge(id: string, isActive: boolean) {
    return apiFetch<{ entry: KnowledgeEntryItem }>(`/api/knowledge/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  },
  createKnowledge(payload: Omit<KnowledgeEntryItem, '_id' | 'isActive'>) {
    return apiFetch<{ entry: KnowledgeEntryItem }>('/api/knowledge', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getPosts() {
    return apiFetch<{ posts: ScheduledPostItem[] }>('/api/posts');
  },
  getPublishQuota() {
    return apiFetch<{ quotaUsage: number; quotaTotal: number }>('/api/posts/quota');
  },
  uploadMedia(payload: { filename: string; mimeType: string; base64: string }) {
    return apiFetch<{ url: string; publicId: string; mediaType: 'IMAGE' | 'VIDEO' }>(
      '/api/media/upload',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  createPost(payload: {
    type: PublishPostType;
    mediaItems: PostMediaItem[];
    caption?: string;
    publishNow: boolean;
    scheduledFor?: string;
  }) {
    return apiFetch<{ post: ScheduledPostItem }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  retryPost(id: string) {
    return apiFetch<{ post: ScheduledPostItem }>(`/api/posts/${id}/retry`, {
      method: 'POST',
    });
  },
  deletePost(id: string) {
    return apiFetch<{ deleted: boolean }>(`/api/posts/${id}`, {
      method: 'DELETE',
    });
  },
  getLogs(params: { actionType?: DeliveryActionType | 'ALL'; status?: 'all' | 'success' | 'failed' } = {}) {
    const sp = new URLSearchParams();
    if (params.actionType && params.actionType !== 'ALL') sp.set('actionType', params.actionType);
    if (params.status && params.status !== 'all') sp.set('status', params.status);
    const qs = sp.toString();
    return apiFetch<{
      logs: DeliveryLogItem[];
      summary: { total: number; success: number; failed: number };
    }>(`/api/logs${qs ? `?${qs}` : ''}`);
  },
  getJobs() {
    return apiFetch<{ jobs: JobItem[] }>('/api/jobs');
  },
  retryJob(id: string) {
    return apiFetch<{ job: JobItem }>(`/api/jobs/${id}/retry`, {
      method: 'POST',
    });
  },
  getAnalytics() {
    return apiFetch<AnalyticsResponse>('/api/analytics');
  },
  getComments(filter: 'all' | 'matched' | 'spam' | 'hidden' = 'all') {
    return apiFetch<{ comments: CommentEventItem[] }>(`/api/comments?filter=${filter}`);
  },
  syncComments() {
    return apiFetch<{ synced: boolean; enqueued: number }>('/api/comments/sync', {
      method: 'POST',
    });
  },
  hideComment(commentId: string, hide: boolean) {
    return apiFetch<{ ok: boolean; comment: CommentEventItem | null }>(
      `/api/comments/${commentId}/hide`,
      { method: 'POST', body: JSON.stringify({ hide }) }
    );
  },
  deleteComment(commentId: string) {
    return apiFetch<{ ok: boolean; comment: CommentEventItem | null }>(`/api/comments/${commentId}`, {
      method: 'DELETE',
    });
  },
  replyToComment(commentId: string, message: string) {
    return apiFetch<{ ok: boolean; replyId?: string }>(`/api/comments/${commentId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },
  getMessengerProfile() {
    return apiFetch<{ iceBreakers: IceBreakerItem[]; persistentMenu: PersistentMenuItem[] }>(
      '/api/automation/messenger-profile'
    );
  },
  saveIceBreakers(items: IceBreakerItem[]) {
    return apiFetch<{ ok: boolean; iceBreakers: IceBreakerItem[] }>('/api/automation/ice-breakers', {
      method: 'PUT',
      body: JSON.stringify({ items }),
    });
  },
  clearIceBreakers() {
    return apiFetch<{ ok: boolean }>('/api/automation/ice-breakers', {
      method: 'DELETE',
    });
  },
  savePersistentMenu(items: PersistentMenuItem[]) {
    return apiFetch<{ ok: boolean; persistentMenu: PersistentMenuItem[] }>(
      '/api/automation/persistent-menu',
      { method: 'PUT', body: JSON.stringify({ items }) }
    );
  },
  getSpamShield() {
    return apiFetch<{ config: SpamShieldConfig }>('/api/automation/spam-shield');
  },
  saveSpamShield(config: SpamShieldConfig) {
    return apiFetch<{ config: SpamShieldConfig }>('/api/automation/spam-shield', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  },
  getFollowGate() {
    return apiFetch<{ config: FollowGateConfig }>('/api/automation/follow-gate');
  },
  saveFollowGate(config: FollowGateConfig) {
    return apiFetch<{ config: FollowGateConfig }>('/api/automation/follow-gate', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  },
};
