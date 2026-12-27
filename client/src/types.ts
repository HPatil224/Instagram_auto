export type LeadStatus = 'new' | 'contacted' | 'enrolled';

export interface LeadItem {
  _id: string;
  conversationId: string;
  igScopedUserId: string;
  username?: string | null;
  botPaused?: boolean;
  name?: string;
  phone?: string;
  email?: string;
  interest?: string;
  status: LeadStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatItem {
  _id: string;
  igScopedUserId: string;
  username?: string;
  botPaused: boolean;
  pauseReason?: 'manual_reply' | 'needs_human' | 'operator';
  lastUserMessageAt?: string;
  lastMessagePreview?: string;
  within24hWindow: boolean;
  lead?: LeadItem | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageItem {
  _id: string;
  conversationId: string;
  mid?: string;
  direction: 'inbound' | 'outbound';
  senderType: 'user' | 'bot' | 'human';
  text: string;
  replyToCommentId?: string;
  status: 'pending' | 'sent' | 'failed';
  createdAt: string;
}

export interface KeywordRuleItem {
  _id: string;
  name: string;
  keywords: string[];
  matchType: 'exact' | 'contains';
  mediaId?: string;
  publicReplyTemplates: string[];
  privateReplyText: string;
  isActive: boolean;
}

export interface KnowledgeEntryItem {
  _id: string;
  category: string;
  title: string;
  content: string;
  keywords: string[];
  isActive: boolean;
}

export type PublishPostType = 'IMAGE' | 'CAROUSEL' | 'REELS' | 'STORIES';

export interface PostMediaItem {
  url: string;
  mediaType: 'IMAGE' | 'VIDEO';
}

export interface ScheduledPostItem {
  _id: string;
  type: PublishPostType;
  mediaItems: PostMediaItem[];
  caption?: string;
  scheduledFor: string;
  status: 'draft' | 'scheduled' | 'processing' | 'published' | 'failed';
  igContainerId?: string;
  igMediaId?: string;
  error?: string;
  createdAt: string;
}

export type DeliveryActionType =
  | 'PUBLIC_REPLY'
  | 'PRIVATE_REPLY'
  | 'SEND_DM'
  | 'CREATE_CONTAINER'
  | 'PUBLISH_MEDIA';

export interface DeliveryLogItem {
  _id: string;
  actionType: DeliveryActionType;
  targetId: string;
  status: 'success' | 'failed';
  httpStatus?: number;
  metaResponse?: Record<string, unknown>;
  errorMessage?: string;
  createdAt: string;
}

export interface JobItem {
  _id: string;
  type: 'PROCESS_COMMENT' | 'PROCESS_DM' | 'PUBLISH_POST' | 'POLL_COMMENTS';
  idempotencyKey: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}


