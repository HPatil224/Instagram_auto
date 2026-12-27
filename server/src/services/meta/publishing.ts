import { loadEnv } from '../../config/env.js';
import type { IMediaItem } from '../../models/index.js';
import { MetaGraphClient, type MetaApiResult } from './client.js';
import { recordDeliveryLog } from './comments.js';

export type PublishPostType = 'IMAGE' | 'CAROUSEL' | 'REELS' | 'STORIES';

export interface ContainerStatusResponse {
  id: string;
  status_code?: 'IN_PROGRESS' | 'FINISHED' | 'ERROR' | 'EXPIRED' | 'PUBLISHED';
  status?: string;
}

export interface PublishResult {
  containerId: string;
  mediaId: string;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MetaPublishingService {
  private readonly client: MetaGraphClient;
  private readonly igUserId: string;
  private readonly pollIntervalMs: number;
  private readonly maxPollAttempts: number;

  constructor(options?: {
    client?: MetaGraphClient;
    igUserId?: string;
    pollIntervalMs?: number;
    maxPollAttempts?: number;
  }) {
    const env = loadEnv();
    this.client = options?.client ?? new MetaGraphClient();
    this.igUserId = options?.igUserId ?? env.META_IG_USER_ID;
    this.pollIntervalMs = options?.pollIntervalMs ?? 3000;
    this.maxPollAttempts = options?.maxPollAttempts ?? 30;
  }

  async getPublishingLimit() {
    return this.client.request<{
      data?: Array<{ quota_usage?: number; config?: { quota_total?: number; quota_duration?: number } }>;
    }>(`${this.igUserId}/content_publishing_limit`, {
      query: { fields: 'quota_usage,config' },
    });
  }

  async createContainer(body: Record<string, unknown>, targetLabel: string): Promise<string> {
    const res = await this.client.request<{ id?: string }>(`${this.igUserId}/media`, {
      method: 'POST',
      body,
    });
    await recordDeliveryLog('CREATE_CONTAINER', targetLabel, res as MetaApiResult<Record<string, unknown>>);

    if (!res.ok || !res.data?.id) {
      throw new Error(`Meta create container failed: ${res.error ?? 'Missing container id'}`);
    }
    return res.data.id;
  }

  async waitForContainerFinished(creationId: string): Promise<void> {
    for (let attempt = 1; attempt <= this.maxPollAttempts; attempt += 1) {
      const res = await this.client.request<ContainerStatusResponse>(`${creationId}`, {
        query: { fields: 'status_code,status' },
      });

      if (!res.ok) {
        throw new Error(`Container status check failed (${creationId}): ${res.error}`);
      }

      const code = res.data?.status_code;
      if (code === 'FINISHED' || code === 'PUBLISHED') {
        return;
      }
      if (code === 'ERROR' || code === 'EXPIRED') {
        throw new Error(`Container ${creationId} failed with status ${code}: ${res.data?.status ?? ''}`);
      }

      if (attempt < this.maxPollAttempts && this.pollIntervalMs > 0) {
        await sleep(this.pollIntervalMs);
      }
    }

    throw new Error(`Container ${creationId} timed out waiting for FINISHED status.`);
  }

  async publishContainer(creationId: string): Promise<string> {
    const res = await this.client.request<{ id?: string }>(`${this.igUserId}/media_publish`, {
      method: 'POST',
      body: { creation_id: creationId },
    });
    await recordDeliveryLog('PUBLISH_MEDIA', creationId, res as MetaApiResult<Record<string, unknown>>);

    if (!res.ok || !res.data?.id) {
      throw new Error(`Meta media_publish failed: ${res.error ?? 'Missing media id'}`);
    }
    return res.data.id;
  }

  async publishPost(input: {
    type: PublishPostType;
    mediaItems: IMediaItem[];
    caption?: string;
    onContainerCreated?: (containerId: string) => Promise<void> | void;
  }): Promise<PublishResult> {
    if (!this.igUserId) {
      throw new Error('META_IG_USER_ID is not configured.');
    }
    if (input.mediaItems.length === 0) {
      throw new Error('At least one media item is required.');
    }

    let containerId: string;

    if (input.type === 'IMAGE') {
      const item = input.mediaItems[0];
      if (item.mediaType !== 'IMAGE') {
        throw new Error('IMAGE post requires an image media item.');
      }
      containerId = await this.createContainer(
        {
          image_url: item.url,
          ...(input.caption ? { caption: input.caption } : {}),
        },
        `image:${item.url}`
      );
      await input.onContainerCreated?.(containerId);
      await this.waitForContainerFinished(containerId);
    } else if (input.type === 'REELS') {
      const item = input.mediaItems[0];
      if (item.mediaType !== 'VIDEO') {
        throw new Error('REELS post requires a video media item.');
      }
      containerId = await this.createContainer(
        {
          media_type: 'REELS',
          video_url: item.url,
          ...(input.caption ? { caption: input.caption } : {}),
        },
        `reels:${item.url}`
      );
      await input.onContainerCreated?.(containerId);
      await this.waitForContainerFinished(containerId);
    } else if (input.type === 'STORIES') {
      const item = input.mediaItems[0];
      containerId = await this.createContainer(
        {
          media_type: 'STORIES',
          ...(item.mediaType === 'VIDEO' ? { video_url: item.url } : { image_url: item.url }),
        },
        `stories:${item.url}`
      );
      await input.onContainerCreated?.(containerId);
      await this.waitForContainerFinished(containerId);
    } else {
      // CAROUSEL (2-10 items)
      if (input.mediaItems.length < 2 || input.mediaItems.length > 10) {
        throw new Error('CAROUSEL post requires between 2 and 10 media items.');
      }
      const childIds: string[] = [];
      for (const item of input.mediaItems) {
        const childId = await this.createContainer(
          {
            is_carousel_item: true,
            ...(item.mediaType === 'VIDEO'
              ? { media_type: 'VIDEO', video_url: item.url }
              : { image_url: item.url }),
          },
          `carousel-item:${item.url}`
        );
        await this.waitForContainerFinished(childId);
        childIds.push(childId);
      }

      containerId = await this.createContainer(
        {
          media_type: 'CAROUSEL',
          children: childIds.join(','),
          ...(input.caption ? { caption: input.caption } : {}),
        },
        `carousel:${childIds.length}`
      );
      await input.onContainerCreated?.(containerId);
      await this.waitForContainerFinished(containerId);
    }

    const mediaId = await this.publishContainer(containerId);
    return { containerId, mediaId };
  }
}
