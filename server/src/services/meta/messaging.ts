import { loadEnv } from '../../config/env.js';
import { MetaGraphClient, type MetaApiResult } from './client.js';
import { recordDeliveryLog } from './comments.js';

export async function sendInstagramDm(
  recipientIgsid: string,
  text: string,
  client = new MetaGraphClient()
): Promise<MetaApiResult<{ recipient_id?: string; message_id?: string }>> {
  const env = loadEnv();
  const res = await client.request<{ recipient_id?: string; message_id?: string }>(
    `${env.META_PAGE_ID}/messages`,
    {
      method: 'POST',
      body: {
        recipient: { id: recipientIgsid },
        message: { text },
      },
    }
  );
  await recordDeliveryLog('SEND_DM', recipientIgsid, res as MetaApiResult<Record<string, unknown>>);
  return res;
}
