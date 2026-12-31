export interface BackendHealth {
  ok: boolean;
  service?: string;
  version?: string;
  hasWechatEnv?: boolean;
}

export interface WechatDraftPayload {
  appId?: string;
  appSecret?: string;
  title: string;
  author: string;
  digest: string;
  contentHtml: string;
  coverImage?: string;
  dryRun?: boolean;
}

export interface WechatDraftResponse {
  ok: boolean;
  dryRun?: boolean;
  mediaId?: string;
  uploadedInlineImages?: number;
  error?: string;
  checks?: {
    titleLength: number;
    digestLength: number;
    contentBytes: number;
    cleanContentBytes?: number;
    inlineImageCount?: number;
    hasCoverImage: boolean;
  };
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false };
    return (await res.json()) as BackendHealth;
  } catch {
    return { ok: false };
  }
}

export async function verifyWechatCredentials(
  appId: string,
  appSecret: string,
): Promise<{ ok: boolean; expiresIn?: number; error?: string }> {
  const res = await fetch('/api/wechat/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appId, appSecret }),
  });
  return (await res.json()) as { ok: boolean; expiresIn?: number; error?: string };
}

export async function pushWechatDraft(payload: WechatDraftPayload): Promise<WechatDraftResponse> {
  const res = await fetch('/api/wechat/draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await res.json()) as WechatDraftResponse;
}
