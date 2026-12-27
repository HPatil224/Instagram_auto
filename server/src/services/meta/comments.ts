import { loadEnv } from '../../config/env.js';
import { DeliveryLog, type DeliveryActionType } from '../../models/index.js';
import { MetaGraphClient, type MetaApiResult } from './client.js';

export async function recordDeliveryLog(
  actionType: DeliveryActionType,
  targetId: string,
  result: MetaApiResult<Record<string, unknown>>
): Promise<void> {
  await DeliveryLog.create({
    actionType,
    targetId,
    status: result.ok ? 'success' : 'failed',
    httpStatus: result.status,
    metaResponse: result.data,
    errorMessage: result.error,
  });
}

export async function sendPublicCommentReply(
  commentId: string,
  message: string,
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ id?: string }>> {
  const res = await client.request<{ id?: string }>(`${commentId}/replies`, {
    method: 'POST',
    body: { message },
  });
  await recordDeliveryLog('PUBLIC_REPLY', commentId, res as MetaApiResult<Record<string, unknown>>);
  return res;
}

export async function sendPrivateReplyForComment(
  commentId: string,
  text: string,
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ recipient_id?: string; message_id?: string }>> {
  const env = loadEnv();
  const targetNode = env.META_IG_USER_ID || env.META_PAGE_ID;
  const res = await client.request<{ recipient_id?: string; message_id?: string }>(
    `${targetNode}/messages`,
    {
      method: 'POST',
      body: {
        recipient: { comment_id: commentId },
        message: { text },
      },
    }
  );
  await recordDeliveryLog('PRIVATE_REPLY', commentId, res as MetaApiResult<Record<string, unknown>>);
  return res;
}

export interface PolledComment {
  id: string;
  text: string;
  timestamp?: string;
  from?: { id?: string; username?: string };
}

export interface PolledMedia {
  id: string;
  comments?: { data?: PolledComment[] };
}

export async function fetchRecentMediaComments(
  igUserId: string,
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ data?: PolledMedia[] }>> {
  return client.request<{ data?: PolledMedia[] }>(`${igUserId}/media`, {
    query: {
      fields: 'id,comments{id,text,from,timestamp}',
      limit: '10',
    },
  });
}

export async function hideInstagramComment(
  commentId: string,
  hide: boolean,
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ success?: boolean }>> {
  const res = await client.request<{ success?: boolean }>(`${commentId}`, {
    method: 'POST',
    query: { hide: hide ? 'true' : 'false' },
  });
  await recordDeliveryLog('HIDE_COMMENT', commentId, res as MetaApiResult<Record<string, unknown>>);
  return res;
}

export async function deleteInstagramComment(
  commentId: string,
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ success?: boolean }>> {
  const res = await client.request<{ success?: boolean }>(`${commentId}`, {
    method: 'DELETE',
  });
  await recordDeliveryLog('DELETE_COMMENT', commentId, res as MetaApiResult<Record<string, unknown>>);
  return res;
}
