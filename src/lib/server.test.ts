import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error ESM server module without declaration file
import { createApiServer, explainWechatError } from '../../server/index.mjs';

describe('local backend API server', () => {
  const server = createApiServer({ memoryWorkspace: true });
  let baseUrl = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('responds healthy on GET /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.service).toBe('cat-wechat-studio-api');
  });

  it('validates and executes dry-run draft push cleanly', async () => {
    const res = await fetch(`${baseUrl}/api/wechat/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '猫咪喝水实操指南',
        author: '橘座科学养猫局',
        digest: '一篇实用骗水攻略',
        contentHtml: '<p>多喝水对肾脏好。</p>',
        dryRun: true,
      }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.dryRun).toBe(true);
    expect(json.checks.titleLength).toBe(8);
    expect(json.checks.hasCoverImage).toBe(false);
  });

  it('rejects real draft push when credentials are missing', async () => {
    const res = await fetch(`${baseUrl}/api/wechat/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '测试标题',
        contentHtml: '<p>正文</p>',
        dryRun: false,
      }),
    });
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
  });

  it('translates common WeChat error codes into actionable Chinese hints', () => {
    expect(explainWechatError(40164)).toContain('IP白名单');
    expect(explainWechatError(40001)).toContain('AppSecret');
    expect(explainWechatError(40013)).toContain('AppID');
  });

  it('rejects non-https targets on POST /api/ai/proxy', async () => {
    const res = await fetch(`${baseUrl}/api/ai/proxy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUrl: 'http://127.0.0.1:9999/secret', method: 'GET' }),
    });
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error).toContain('https://');
  });

  it('persists and restores workspace snapshots via /api/workspace', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/workspace`);
    expect(emptyRes.status).toBe(200);
    const emptyJson = await emptyRes.json();
    expect(emptyJson.exists).toBe(false);

    const putRes = await fetch(`${baseUrl}/api/workspace`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draft: { id: 'd1', titles: ['测试稿'], summary: '摘要', article: '正文内容', imagePrompts: [], topic: '喝水', tone: 'science', source: '本地', createdAt: 1, selectedTitleIdx: 0 },
        history: [],
        profiles: [],
        savedTopics: [],
        checklist: [],
      }),
    });
    expect(putRes.status).toBe(200);
    const putJson = await putRes.json();
    expect(putJson.ok).toBe(true);

    const getRes = await fetch(`${baseUrl}/api/workspace`);
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.exists).toBe(true);
    expect(getJson.data.draft.titles[0]).toBe('测试稿');
  });

  it('persists workspace snapshots to Cloudflare R2 when r2Config is enabled', async () => {
    let storedBody: string | null = null;
    const mockFetch = async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://acct.r2.cloudflarestorage.com/my-bucket/workspace.json');
      const headers = (init?.headers || {}) as Record<string, string>;
      expect(headers.Authorization).toContain('AWS4-HMAC-SHA256 Credential=ak_test/');
      if (init?.method === 'GET') {
        if (!storedBody) {
          return new Response('Not Found', { status: 404 });
        }
        return new Response(storedBody, { status: 200 });
      }
      if (init?.method === 'PUT') {
        storedBody = String(init.body || '');
        return new Response('', { status: 200 });
      }
      return new Response('Method Not Allowed', { status: 405 });
    };

    const r2Server = createApiServer({
      r2Config: {
        enabled: true,
        endpoint: 'https://acct.r2.cloudflarestorage.com',
        accessKeyId: 'ak_test',
        secretAccessKey: 'sk_test',
        bucket: 'my-bucket',
        objectKey: 'workspace.json',
      },
      fetchImpl: mockFetch,
    });

    await new Promise<void>((resolve) => r2Server.listen(0, '127.0.0.1', () => resolve()));
    const r2Url = `http://127.0.0.1:${(r2Server.address() as { port: number }).port}`;
    try {
      const health = await (await fetch(`${r2Url}/api/health`)).json();
      expect(health.hasR2Env).toBe(true);
      expect(health.storageMode).toBe('r2');

      const empty = await (await fetch(`${r2Url}/api/workspace`)).json();
      expect(empty.exists).toBe(false);

      const put = await fetch(`${r2Url}/api/workspace`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draft: { id: 'r2-1', titles: ['R2 持久化测试'], summary: '', article: '正文', imagePrompts: [], topic: '猫', tone: 'science', source: 'R2', createdAt: 1, selectedTitleIdx: 0 },
        }),
      });
      expect(put.status).toBe(200);

      const loaded = await (await fetch(`${r2Url}/api/workspace`)).json();
      expect(loaded.exists).toBe(true);
      expect(loaded.data.draft.titles[0]).toBe('R2 持久化测试');
    } finally {
      await new Promise<void>((resolve) => r2Server.close(() => resolve()));
    }
  });

  it('reports inlineImageCount and cleanContentBytes during WeChat draft dryRun', async () => {
    const htmlWithInline = `<p>正文</p><img src="data:image/png;base64,${'A'.repeat(4000)}" />`;
    const res = await fetch(`${baseUrl}/api/wechat/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '内联图体积评估测试',
        author: '猫宠创作台',
        digest: '测试摘要',
        contentHtml: htmlWithInline,
        coverImage: 'data:image/png;base64,abc',
        dryRun: true,
      }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.checks.inlineImageCount).toBe(1);
    expect(json.checks.cleanContentBytes).toBeLessThan(json.checks.contentBytes);
  });
});
