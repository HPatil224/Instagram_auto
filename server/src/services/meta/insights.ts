import { loadEnv } from '../../config/env.js';
import { MetaGraphClient } from './client.js';

export interface IgMediaInsightItem {
  id: string;
  caption?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
}

export interface IgStoryItem {
  id: string;
  media_type?: string;
  media_url?: string;
  timestamp?: string;
}

export interface IgTagItem {
  id: string;
  caption?: string;
  username?: string;
  permalink?: string;
  timestamp?: string;
}

export async function fetchInstagramOverview(client = new MetaGraphClient()) {
  const env = loadEnv();
  const igId = env.META_IG_USER_ID;
  if (!igId || !env.META_ACCESS_TOKEN) {
    return {
      profile: null,
      media: [] as IgMediaInsightItem[],
      stories: [] as IgStoryItem[],
      tags: [] as IgTagItem[],
      accountInsights: null as Record<string, number> | null,
      insightsError: 'Meta credentials not configured.',
    };
  }

  const [profileRes, mediaRes, storiesRes, tagsRes, insightsRes] = await Promise.all([
    client.request<{
      id: string;
      username?: string;
      followers_count?: number;
      follows_count?: number;
      media_count?: number;
    }>(`${igId}`, {
      query: { fields: 'id,username,followers_count,follows_count,media_count' },
    }),
    client.request<{ data?: IgMediaInsightItem[] }>(`${igId}/media`, {
      query: {
        fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',
        limit: '12',
      },
    }),
    client.request<{ data?: IgStoryItem[] }>(`${igId}/stories`, {
      query: { fields: 'id,media_type,media_url,timestamp' },
    }),
    client.request<{ data?: IgTagItem[] }>(`${igId}/tags`, {
      query: { fields: 'id,caption,username,permalink,timestamp', limit: '10' },
    }),
    client.request<{
      data?: Array<{ name: string; values?: Array<{ value?: number }> }>;
    }>(`${igId}/insights`, {
      query: { metric: 'reach,profile_views,views', period: 'day' },
    }),
  ]);

  let accountInsights: Record<string, number> | null = null;
  if (insightsRes.ok && insightsRes.data?.data) {
    accountInsights = {};
    for (const metric of insightsRes.data.data) {
      const latest = metric.values?.[metric.values.length - 1]?.value ?? 0;
      accountInsights[metric.name] = latest;
    }
  }

  return {
    profile: profileRes.ok ? profileRes.data ?? null : null,
    media: mediaRes.ok ? mediaRes.data?.data ?? [] : [],
    stories: storiesRes.ok ? storiesRes.data?.data ?? [] : [],
    tags: tagsRes.ok ? tagsRes.data?.data ?? [] : [],
    accountInsights,
    insightsError: insightsRes.ok ? null : insightsRes.error ?? null,
  };
}
