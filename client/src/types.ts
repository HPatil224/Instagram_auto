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
  contextType?: 'dm' | 'story_reply' | 'postback' | 'quick_reply';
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
  | 'PUBLISH_MEDIA'
  | 'HIDE_COMMENT'
  | 'DELETE_COMMENT'
  | 'SET_MESSENGER_PROFILE';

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

export interface CommentEventItem {
  _id: string;
  commentId: string;
  mediaId: string;
  fromId: string;
  fromUsername?: string;
  text: string;
  source: 'webhook' | 'poll';
  matchedRuleId?: { _id: string; name: string } | null;
  publicReplyStatus: string;
  privateReplyStatus: string;
  moderationStatus: 'visible' | 'hidden' | 'deleted';
  spamFlagged: boolean;
  createdAt: string;
}

export interface IceBreakerItem {
  question: string;
  payload: string;
}

export interface PersistentMenuItem {
  type: 'postback' | 'web_url';
  title: string;
  payload?: string;
  url?: string;
}

export interface SpamShieldConfig {
  enabled: boolean;
  blockedTerms: string[];
}

export interface FollowGateConfig {
  enabled: boolean;
  message: string;
}

export interface AnalyticsResponse {
  instagram: {
    profile: {
      id: string;
      username?: string;
      followers_count?: number;
      follows_count?: number;
      media_count?: number;
    } | null;
    media: Array<{
      id: string;
      caption?: string;
      media_type?: string;
      media_url?: string;
      thumbnail_url?: string;
      permalink?: string;
      timestamp?: string;
      like_count?: number;
      comments_count?: number;
    }>;
    stories: Array<{ id: string; media_type?: string; media_url?: string; timestamp?: string }>;
    tags: Array<{ id: string; caption?: string; username?: string; permalink?: string; timestamp?: string }>;
    accountInsights: Record<string, number> | null;
    insightsError: string | null;
  };
  funnel: {
    commentsTotal: number;
    commentsMatched: number;
    commentsSpamHidden: number;
    conversationsTotal: number;
    dmsInbound: number;
    dmsOutboundSent: number;
    leadsTotal: number;
    leadsEnrolled: number;
    postsPublished: number;
  };
}



