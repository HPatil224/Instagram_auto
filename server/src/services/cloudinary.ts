import crypto from 'node:crypto';
import { loadEnv } from '../config/env.js';

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  resourceType: 'image' | 'video';
}

export function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

export async function uploadToCloudinary(input: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  folder?: string;
}): Promise<CloudinaryUploadResult> {
  const env = loadEnv();
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new Error('Cloudinary credentials are not configured in .env.');
  }

  const isVideo = input.mimeType.startsWith('video/');
  const resourceType: 'image' | 'video' = isVideo ? 'video' : 'image';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const folder = input.folder ?? 'apex-jee-ig';

  const signature = signCloudinaryParams({ folder, timestamp }, env.CLOUDINARY_API_SECRET);

  const form = new FormData();
  const blob = new Blob([new Uint8Array(input.buffer)], { type: input.mimeType });
  form.append('file', blob, input.filename);
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('timestamp', timestamp);
  form.append('folder', folder);
  form.append('signature', signature);

  const url = `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  const res = await fetch(url, { method: 'POST', body: form });
  const json = (await res.json()) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!res.ok || !json.secure_url || !json.public_id) {
    throw new Error(`Cloudinary upload failed (${res.status}): ${json.error?.message ?? 'Unknown error'}`);
  }

  return {
    secureUrl: json.secure_url,
    publicId: json.public_id,
    resourceType,
  };
}
