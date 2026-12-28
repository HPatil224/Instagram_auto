import { loadEnv } from '../../config/env.js';

export interface MetaApiResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

function describeCause(cause: unknown): string | null {
  if (!cause || typeof cause !== 'object') return null;
  const obj = cause as {
    code?: unknown;
    name?: unknown;
    message?: unknown;
    errors?: unknown[];
  };
  if (Array.isArray(obj.errors) && obj.errors.length > 0) {
    return describeCause(obj.errors[0]);
  }
  const parts: string[] = [];
  if (typeof obj.code === 'string' && obj.code) parts.push(obj.code);
  else if (typeof obj.name === 'string' && obj.name && obj.name !== 'Error') parts.push(obj.name);
  if (typeof obj.message === 'string' && obj.message) parts.push(obj.message);
  return parts.length > 0 ? parts.join(': ') : null;
}

function formatNetworkError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const causeDesc = 'cause' in err ? describeCause(err.cause) : null;
  return causeDesc && causeDesc !== err.message
    ? `${err.message} (${causeDesc})`
    : err.message;
}

export class MetaGraphClient {
  private readonly baseUrl: string;
  private readonly accessToken: string;

  constructor(accessToken?: string, graphVersion?: string) {
    const env = loadEnv();
    this.accessToken = accessToken ?? env.META_ACCESS_TOKEN;
    const version = graphVersion ?? env.META_GRAPH_VERSION;
    this.baseUrl = `https://graph.facebook.com/${version}`;
  }

  async request<T = Record<string, unknown>>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'DELETE';
      query?: Record<string, string>;
      body?: Record<string, unknown>;
    } = {}
  ): Promise<MetaApiResult<T>> {
    const method = options.method ?? 'GET';
    const url = new URL(`${this.baseUrl}/${path.replace(/^\//, '')}`);
    url.searchParams.set('access_token', this.accessToken);
    if (options.query) {
      for (const [k, v] of Object.entries(options.query)) {
        url.searchParams.set(k, v);
      }
    }

    try {
      const res = await fetch(url.toString(), {
        method,
        headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(20000),
      });

      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const errObj = json.error as { message?: string } | undefined;
        return {
          ok: false,
          status: res.status,
          data: json as T,
          error: errObj?.message ?? `Meta API HTTP ${res.status}`,
        };
      }

      return { ok: true, status: res.status, data: json as T };
    } catch (err: unknown) {
      return {
        ok: false,
        status: 0,
        error: `Network error calling Meta API: ${formatNetworkError(err)}`,
      };
    }
  }

  async getIgProfile(igUserId: string) {
    return this.request<{ id: string; username?: string }>(`${igUserId}`, {
      query: { fields: 'id,username' },
    });
  }

  async subscribePageToApp(pageId: string) {
    return this.request<{ success?: boolean }>(`${pageId}/subscribed_apps`, {
      method: 'POST',
      query: { subscribed_fields: 'messages,feed' },
    });
  }
}
