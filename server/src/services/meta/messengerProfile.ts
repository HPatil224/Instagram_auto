import { loadEnv } from '../../config/env.js';
import { MetaGraphClient, type MetaApiResult } from './client.js';
import { recordDeliveryLog } from './comments.js';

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

export async function getMessengerProfile(client = new MetaGraphClient()) {
  const env = loadEnv();
  const targetNode = env.META_IG_USER_ID || 'me';
  return client.request<{
    data?: Array<{
      ice_breakers?: Array<{ locale: string; call_to_actions: IceBreakerItem[] }>;
      persistent_menu?: Array<{ locale: string; call_to_actions: PersistentMenuItem[] }>;
    }>;
  }>(`${targetNode}/messenger_profile`, {
    query: {
      fields: 'ice_breakers,persistent_menu',
      platform: 'instagram',
    },
  });
}

export async function setIceBreakers(
  items: IceBreakerItem[],
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ result?: string }>> {
  const env = loadEnv();
  const targetNode = env.META_IG_USER_ID || 'me';
  const trimmed = items.slice(0, 4).map((it) => ({
    question: it.question.trim(),
    payload: it.payload.trim(),
  }));

  const res = await client.request<{ result?: string }>(`${targetNode}/messenger_profile`, {
    method: 'POST',
    query: { platform: 'instagram' },
    body: {
      platform: 'instagram',
      ice_breakers: [{ locale: 'default', call_to_actions: trimmed }],
    },
  });
  await recordDeliveryLog(
    'SET_MESSENGER_PROFILE',
    'ice_breakers',
    res as MetaApiResult<Record<string, unknown>>
  );
  return res;
}

export async function deleteIceBreakers(client = new MetaGraphClient()) {
  const env = loadEnv();
  const targetNode = env.META_IG_USER_ID || 'me';
  const res = await client.request<{ result?: string }>(`${targetNode}/messenger_profile`, {
    method: 'DELETE',
    query: { platform: 'instagram' },
    body: { fields: ['ice_breakers'] },
  });
  await recordDeliveryLog(
    'SET_MESSENGER_PROFILE',
    'delete_ice_breakers',
    res as MetaApiResult<Record<string, unknown>>
  );
  return res;
}

export async function setPersistentMenu(
  items: PersistentMenuItem[],
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ result?: string }>> {
  const env = loadEnv();
  const targetNode = env.META_IG_USER_ID || 'me';
  const formatted = items.slice(0, 5).map((item) =>
    item.type === 'web_url'
      ? {
          type: 'web_url',
          title: item.title.trim().slice(0, 30),
          url: item.url?.trim() ?? 'https://example.com',
          webview_height_ratio: 'full',
        }
      : {
          type: 'postback',
          title: item.title.trim().slice(0, 30),
          payload: item.payload?.trim() || item.title.trim().toUpperCase(),
        }
  );

  const res = await client.request<{ result?: string }>(`${targetNode}/messenger_profile`, {
    method: 'POST',
    query: { platform: 'instagram' },
    body: {
      platform: 'instagram',
      persistent_menu: [{ locale: 'default', call_to_actions: formatted }],
    },
  });
  await recordDeliveryLog(
    'SET_MESSENGER_PROFILE',
    'persistent_menu',
    res as MetaApiResult<Record<string, unknown>>
  );
  return res;
}
