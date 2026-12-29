import { loadEnv } from '../../config/env.js';
import { DEFAULT_FOLLOW_GATE_MESSAGE, SpamRuleConfig } from '../../models/index.js';
import { MetaGraphClient, type MetaApiResult } from './client.js';
import { recordDeliveryLog } from './comments.js';

export interface QuickReplyOption {
  title: string;
  payload: string;
}

export async function sendInstagramDm(
  recipientIgsid: string,
  text: string,
  client = new MetaGraphClient(),
  quickReplies?: QuickReplyOption[]
): Promise<MetaApiResult<{ recipient_id?: string; message_id?: string }>> {
  const env = loadEnv();
  const targetNode = env.META_IG_USER_ID || env.META_PAGE_ID;
  const messagePayload: Record<string, unknown> = { text };
  if (quickReplies && quickReplies.length > 0) {
    messagePayload.quick_replies = quickReplies.slice(0, 13).map((qr) => ({
      content_type: 'text',
      title: qr.title.slice(0, 20),
      payload: qr.payload,
    }));
  }

  const res = await client.request<{ recipient_id?: string; message_id?: string }>(
    `${targetNode}/messages`,
    {
      method: 'POST',
      body: {
        recipient: { id: recipientIgsid },
        message: messagePayload,
      },
    }
  );
  await recordDeliveryLog('SEND_DM', recipientIgsid, res as MetaApiResult<Record<string, unknown>>);
  return res;
}

export interface PolledDmMessage {
  id: string;
  message?: string;
  created_time?: string;
  from?: { id?: string; username?: string };
}

export interface PolledConversation {
  id: string;
  messages?: { data?: PolledDmMessage[] };
}

export interface FollowCheckResult {
  known: boolean;
  follows: boolean | null;
  username?: string;
  name?: string;
  error?: string;
}

export async function checkUserFollowsBusiness(
  igScopedUserId: string,
  client?: MetaGraphClient
): Promise<FollowCheckResult> {
  const env = loadEnv();
  if (!env.META_ACCESS_TOKEN && !client) {
    return { known: false, follows: null, error: 'Missing META_ACCESS_TOKEN' };
  }

  const resolvedClient = client ?? new MetaGraphClient();
  const res = await resolvedClient.request<{
    id?: string;
    name?: string;
    username?: string;
    is_user_follow_business?: boolean;
  }>(`${igScopedUserId}`, {
    query: {
      fields: 'name,username,is_user_follow_business',
    },
  });

  if (!res.ok || typeof res.data?.is_user_follow_business !== 'boolean') {
    return {
      known: false,
      follows: null,
      username: res.data?.username,
      name: res.data?.name,
      error: res.error ?? 'Follow status unavailable',
    };
  }

  return {
    known: true,
    follows: res.data.is_user_follow_business,
    username: res.data.username,
    name: res.data.name,
  };
}

export async function getFollowGateConfig(): Promise<{ enabled: boolean; message: string }> {
  const cfg = await SpamRuleConfig.findOne({ key: 'default' }).lean();
  return {
    enabled: cfg?.followGateEnabled ?? true,
    message: cfg?.followGateMessage || DEFAULT_FOLLOW_GATE_MESSAGE,
  };
}

export async function fetchInstagramConversations(
  igUserOrPageId: string,
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ data?: PolledConversation[] }>> {
  return client.request<{ data?: PolledConversation[] }>(`${igUserOrPageId}/conversations`, {
    query: {
      platform: 'instagram',
      fields: 'id,messages.limit(5){id,message,from,created_time}',
      limit: '10',
    },
  });
}
