import { loadEnv } from '../../config/env.js';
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
