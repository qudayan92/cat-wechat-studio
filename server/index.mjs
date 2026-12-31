import http from 'node:http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GEMINI_IMAGE_MODEL,
  GeminiGatewayError,
  generateGeminiNanoBananaImage,
} from './geminiImageClient.mjs';
import { fetchLiveHotspots, startHotspotBackgroundPatrol } from './liveHotspots.mjs';
import { createR2WorkspaceStore, resolveR2Config } from './r2Storage.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DEFAULT_WORKSPACE_FILE = path.join(ROOT_DIR, 'data', 'workspace.json');

const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

function tryServeStatic(res, pathname) {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) return false;
  const decoded = decodeURIComponent(pathname);
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const resolved = path.resolve(DIST_DIR, rel);
  if (!resolved.startsWith(DIST_DIR)) return false;

  const target =
    fs.existsSync(resolved) && fs.statSync(resolved).isFile()
      ? resolved
      : !path.extname(rel)
        ? path.join(DIST_DIR, 'index.html')
        : null;

  if (!target) return false;
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': STATIC_MIME[ext] || 'application/octet-stream',
  });
  fs.createReadStream(target).pipe(res);
  return true;
}

/** 读取根目录 .env（如存在），不覆盖已有环境变量 */
function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    /* ignore */
  }
}

loadDotEnv();

const PORT = Number(process.env.PORT || process.env.API_PORT || 3001);
const HOST = process.env.API_HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');

/** 微信常见错误码中文提示 */
export function explainWechatError(errcode, errmsg = '') {
  const map = {
    40001: 'AppSecret 无效或 access_token 已过期，请核对公众号开发者密钥',
    40013: 'AppID 无效，请检查公众号后台「设置与开发 → 基本配置」中的 AppID',
    40164: '当前服务器出口 IP 未加入公众号白名单，请在微信公众平台「基本配置 → IP白名单」添加报错中的 IP',
    45009: '接口调用超过今日频率限制，请稍后再试',
    48001: '当前公众号暂无该接口权限（草稿箱接口需已认证或开通对应权限）',
  };
  return map[errcode] || `微信接口返回错误 (${errcode})：${errmsg}`;
}

/** 简单的内存 token 缓存（按 appId 区分） */
const tokenCache = new Map();

async function getWechatAccessToken(appId, appSecret) {
  const cached = tokenCache.get(appId);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return { accessToken: cached.token, expiresIn: Math.round((cached.expiresAt - Date.now()) / 1000) };
  }
  const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${encodeURIComponent(
    appId,
  )}&secret=${encodeURIComponent(appSecret)}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.errcode) {
    throw new Error(explainWechatError(data.errcode, data.errmsg));
  }
  const expiresIn = Number(data.expires_in) || 7200;
  tokenCache.set(appId, { token: data.access_token, expiresAt: Date.now() + expiresIn * 1000 });
  return { accessToken: data.access_token, expiresIn };
}

/** 将 data URL 或远程图片 URL 转为 Blob 上传为微信永久图片素材，获取 thumb_media_id */
async function uploadCoverToWechat(accessToken, coverImage) {
  let blob;
  let filename = 'cover.png';

  if (coverImage.startsWith('data:')) {
    const match = coverImage.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) throw new Error('封面图片 Data URL 格式无效');
    const mime = match[1];
    const buf = Buffer.from(match[2], 'base64');
    blob = new Blob([buf], { type: mime });
    if (mime.includes('jpeg') || mime.includes('jpg')) filename = 'cover.jpg';
  } else if (/^https?:\/\//i.test(coverImage)) {
    const imgRes = await fetch(coverImage);
    if (!imgRes.ok) throw new Error(`拉取封面图失败：HTTP ${imgRes.status}`);
    const mime = imgRes.headers.get('content-type') || 'image/png';
    const arr = await imgRes.arrayBuffer();
    blob = new Blob([arr], { type: mime });
    if (mime.includes('jpeg') || mime.includes('jpg')) filename = 'cover.jpg';
  } else {
    throw new Error('请先在配图工作区生成或上传一张封面图，再推送至微信草稿箱');
  }

  const form = new FormData();
  form.append('media', blob, filename);

  const uploadUrl = `https://api.weixin.qq.com/cgi-bin/material/add_material?access_token=${encodeURIComponent(
    accessToken,
  )}&type=image`;
  const res = await fetch(uploadUrl, { method: 'POST', body: form });
  const data = await res.json();
  if (data.errcode) {
    throw new Error(explainWechatError(data.errcode, data.errmsg));
  }
  if (!data.media_id) throw new Error('上传封面素材未返回 media_id');
  return data.media_id;
}

const INLINE_DATA_IMG_RE = /src="(data:image\/([^;"]+);base64,([^"]+))"/gi;

/** 统计正文内联 base64 图片数量并估算转链后正文纯 HTML 体积 */
function inspectInlineImages(contentHtml) {
  let count = 0;
  const cleaned = contentHtml.replace(INLINE_DATA_IMG_RE, () => {
    count += 1;
    return 'src="https://mmbiz.qpic.cn/mmbiz_png/placeholder/0"';
  });
  return {
    inlineImageCount: count,
    cleanContentBytes: Buffer.byteLength(cleaned, 'utf8'),
  };
}

/** 将正文中的 data:image/... 自动通过微信 media/uploadimg 上传转链为官方图床 URL（不占用永久素材配额） */
async function uploadInlineImagesInHtml(accessToken, contentHtml) {
  const matches = [...contentHtml.matchAll(INLINE_DATA_IMG_RE)];
  if (matches.length === 0) return { html: contentHtml, uploadedCount: 0 };

  const urlMap = new Map();
  let uploadedCount = 0;
  for (const m of matches) {
    const fullDataUrl = m[1];
    if (urlMap.has(fullDataUrl)) continue;
    const rawExt = String(m[2] || 'png').toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const buf = Buffer.from(m[3], 'base64');
    const blob = new Blob([buf], { type: `image/${rawExt}` });
    const form = new FormData();
    form.append('media', blob, `inline-${uploadedCount + 1}.${ext}`);

    const uploadUrl = `https://api.weixin.qq.com/cgi-bin/media/uploadimg?access_token=${encodeURIComponent(
      accessToken,
    )}`;
    const res = await fetch(uploadUrl, { method: 'POST', body: form });
    const data = await res.json();
    if (data.errcode) {
      throw new Error(explainWechatError(data.errcode, data.errmsg));
    }
    if (!data.url) throw new Error('上传正文内联图片未返回图床 URL');
    urlMap.set(fullDataUrl, data.url);
    uploadedCount += 1;
  }

  const replaced = contentHtml.replace(INLINE_DATA_IMG_RE, (_full, dataUrl) => {
    const cdnUrl = urlMap.get(dataUrl) || dataUrl;
    return `src="${cdnUrl}"`;
  });
  return { html: replaced, uploadedCount };
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('请求体过大（超过 15MB 限制）'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('请求体不是合法 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function resolveWechatCreds(body) {
  const appId = String(body.appId || process.env.WECHAT_APP_ID || '').trim();
  const appSecret = String(body.appSecret || process.env.WECHAT_APP_SECRET || '').trim();
  return { appId, appSecret };
}

export function createApiServer(options = {}) {
  const workspaceFile = options.workspaceFile || DEFAULT_WORKSPACE_FILE;
  const memoryWorkspace = Boolean(options.memoryWorkspace);
  const r2Config = options.r2Config || resolveR2Config();
  const r2Store = !memoryWorkspace && r2Config.enabled ? createR2WorkspaceStore(r2Config, options.fetchImpl) : null;
  let memorySnapshot = null;

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = url.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      });
      res.end();
      return;
    }

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          service: 'cat-wechat-studio-api',
          version: '2.0.0',
          hasWechatEnv: Boolean(process.env.WECHAT_APP_ID && process.env.WECHAT_APP_SECRET),
          hasApizImageEnv: Boolean(process.env.APIZ_API_KEY),
          hasR2Env: Boolean(r2Config.enabled),
          storageMode: memoryWorkspace ? 'memory' : r2Store ? 'r2' : 'local',
          defaultImageModel: GEMINI_IMAGE_MODEL,
        });
      }

      if (req.method === 'POST' && pathname === '/api/images/gemini') {
        const body = await readJsonBody(req, 25 * 1024 * 1024);
        try {
          const result = await generateGeminiNanoBananaImage({
            prompt: body.prompt,
            aspectRatio: body.aspectRatio,
            imageSize: body.imageSize,
            background: body.background,
            thinkingLevel: body.thinkingLevel,
            task: body.task,
            systemInstruction: body.systemInstruction,
            referenceImages: body.referenceImages,
            apiKey: body.apiKey,
            baseUrl: body.baseUrl,
            timeoutMs: body.timeoutMs,
          });
          return sendJson(res, 200, {
            ok: true,
            model: GEMINI_IMAGE_MODEL,
            imageUrl: result.imageUrl,
            text: result.text,
            usageMetadata: result.usageMetadata,
          });
        } catch (err) {
          if (err instanceof GeminiGatewayError) {
            return sendJson(res, err.status >= 400 && err.status < 600 ? err.status : 500, {
              ok: false,
              code: err.code,
              retryable: err.retryable,
              error: err.message,
            });
          }
          throw err;
        }
      }

      if (req.method === 'POST' && pathname === '/api/wechat/verify') {
        const body = await readJsonBody(req);
        const { appId, appSecret } = resolveWechatCreds(body);
        if (!appId || !appSecret) {
          return sendJson(res, 400, { ok: false, error: '请填写公众号 AppID 与 AppSecret（或在 .env 中配置）' });
        }
        const { expiresIn } = await getWechatAccessToken(appId, appSecret);
        return sendJson(res, 200, { ok: true, expiresIn });
      }

      if (req.method === 'POST' && pathname === '/api/wechat/draft') {
        const body = await readJsonBody(req);
        const title = String(body.title || '').trim();
        const author = String(body.author || '').trim().slice(0, 16);
        const digest = String(body.digest || '').trim().slice(0, 120);
        const contentHtml = String(body.contentHtml || '').trim();
        const coverImage = String(body.coverImage || '').trim();
        const dryRun = Boolean(body.dryRun);

        if (!title) return sendJson(res, 400, { ok: false, error: '文章标题不能为空' });
        if (!contentHtml) return sendJson(res, 400, { ok: false, error: '文章正文不能为空' });

        if (dryRun) {
          const inlineInfo = inspectInlineImages(contentHtml);
          return sendJson(res, 200, {
            ok: true,
            dryRun: true,
            mediaId: `dry_run_${Date.now().toString(36)}`,
            checks: {
              titleLength: Array.from(title).length,
              digestLength: Array.from(digest).length,
              contentBytes: Buffer.byteLength(contentHtml, 'utf8'),
              cleanContentBytes: inlineInfo.cleanContentBytes,
              inlineImageCount: inlineInfo.inlineImageCount,
              hasCoverImage: Boolean(coverImage),
            },
          });
        }

        const { appId, appSecret } = resolveWechatCreds(body);
        if (!appId || !appSecret) {
          return sendJson(res, 400, { ok: false, error: '请填写公众号 AppID 与 AppSecret（或在 .env 中配置）' });
        }
        if (!coverImage) {
          return sendJson(res, 400, {
            ok: false,
            error: '微信公众号草稿箱要求必须包含封面图，请先在「配图工作区」上传或生成封面图',
          });
        }

        const { accessToken } = await getWechatAccessToken(appId, appSecret);
        const thumbMediaId = await uploadCoverToWechat(accessToken, coverImage);
        const { html: finalContentHtml, uploadedCount: uploadedInlineImages } = await uploadInlineImagesInHtml(
          accessToken,
          contentHtml,
        );

        const draftUrl = `https://api.weixin.qq.com/cgi-bin/draft/add?access_token=${encodeURIComponent(accessToken)}`;
        const draftRes = await fetch(draftUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            articles: [
              {
                title,
                author,
                digest,
                content: finalContentHtml,
                thumb_media_id: thumbMediaId,
                need_open_comment: 1,
                only_fans_can_comment: 0,
              },
            ],
          }),
        });
        const draftData = await draftRes.json();
        if (draftData.errcode) {
          throw new Error(explainWechatError(draftData.errcode, draftData.errmsg));
        }
        return sendJson(res, 200, {
          ok: true,
          dryRun: false,
          mediaId: draftData.media_id,
          uploadedInlineImages,
        });
      }

      if (req.method === 'POST' && pathname === '/api/ai/proxy') {
        const body = await readJsonBody(req);
        const targetUrl = String(body.targetUrl || '').trim();
        if (!/^https:\/\//i.test(targetUrl)) {
          return sendJson(res, 400, { ok: false, error: '代理仅允许转发 https:// 接口地址' });
        }
        const upstream = await fetch(targetUrl, {
          method: body.method === 'GET' ? 'GET' : 'POST',
          headers: body.headers && typeof body.headers === 'object' ? body.headers : {},
          body: body.method === 'GET' ? undefined : JSON.stringify(body.payload ?? {}),
        });
        const text = await upstream.text();
        res.writeHead(upstream.status, {
          'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(text);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/usage/gateway') {
        const body = await readJsonBody(req);
        const apiKey = String(body.apiKey || process.env.APIZ_API_KEY || '').trim();
        const rawBase = String(body.endpoint || process.env.APIZ_BASE_URL || 'https://api.apiz.ai').trim();
        const root = rawBase.replace(/\/+$/, '').replace(/\/(v1beta|v1)(\/.*)?$/i, '');
        const checkedAt = Date.now();

        if (!apiKey) {
          return sendJson(res, 200, {
            ok: true,
            supported: false,
            note: '未配置 API Key，当前仅统计本机实测调用消耗',
            checkedAt,
          });
        }

        const headers = { Authorization: `Bearer ${apiKey}` };
        const fetchWithTimeout = async (targetUrl) => {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 8000);
          try {
            const r = await fetch(targetUrl, { method: 'GET', headers, signal: ctrl.signal });
            if (!r.ok) return null;
            return await r.json().catch(() => null);
          } catch {
            return null;
          } finally {
            clearTimeout(timer);
          }
        };

        // 兼容 OpenAI / One-API / New-API 标准账单查询端点
        const [subJson, usageJson] = await Promise.all([
          fetchWithTimeout(`${root}/v1/dashboard/billing/subscription`),
          fetchWithTimeout(`${root}/v1/dashboard/billing/usage`),
        ]);

        const totalUsd =
          typeof subJson?.hard_limit_usd === 'number'
            ? Number(subJson.hard_limit_usd.toFixed(4))
            : typeof subJson?.system_hard_limit_usd === 'number'
              ? Number(subJson.system_hard_limit_usd.toFixed(4))
              : null;
        const usedUsd =
          typeof usageJson?.total_usage === 'number'
            ? Number((usageJson.total_usage / 100).toFixed(4))
            : null;

        if (totalUsd !== null || usedUsd !== null) {
          const remainingUsd =
            totalUsd !== null && usedUsd !== null ? Number(Math.max(0, totalUsd - usedUsd).toFixed(4)) : null;
          return sendJson(res, 200, {
            ok: true,
            supported: true,
            source: root,
            totalUsd,
            usedUsd,
            remainingUsd,
            note: '已实时同步网关账单额度',
            checkedAt,
          });
        }

        return sendJson(res, 200, {
          ok: true,
          supported: false,
          source: root,
          note: '当前令牌网关未开放账单余额接口，已实时展示本机采集的模型 Token 与积分消耗',
          checkedAt,
        });
      }

      if (req.method === 'GET' && pathname === '/api/hotspots/live') {
        const force = url.searchParams.get('force') === '1';
        const data = await fetchLiveHotspots({ force });
        return sendJson(res, 200, data);
      }

      if (req.method === 'GET' && pathname === '/api/douyin/cli-status') {
        const candidates = ['interest-card', 'douyin-interest-card', 'dy-interest-card'];
        let detectedBin = null;
        for (const cmd of candidates) {
          try {
            const lookup = process.platform === 'win32' ? 'where' : 'which';
            execFileSync(lookup, [cmd], { stdio: 'ignore', timeout: 1500 });
            detectedBin = cmd;
            break;
          } catch {
            // not installed
          }
        }
        return sendJson(res, 200, {
          ok: true,
          installed: Boolean(detectedBin),
          bin: detectedBin,
          outputDir: path.join(ROOT_DIR, 'data', 'douyin-cards'),
        });
      }

      if (req.method === 'POST' && pathname === '/api/douyin/save-h5') {
        const body = await readJsonBody(req);
        const html = String(body.html || '');
        if (!html.trim()) {
          return sendJson(res, 400, { ok: false, error: '缺少要保存的 H5 内容' });
        }
        const rawName = String(body.filename || 'douyin-interest-card.html')
          .replace(/[\\/:*?"<>|\r\n]+/g, '_')
          .replace(/^\.+/, '')
          .slice(0, 64);
        const filename = rawName.endsWith('.html') ? rawName : `${rawName}.html`;
        const outDir = path.join(ROOT_DIR, 'data', 'douyin-cards');
        const fullPath = path.join(outDir, filename);
        if (!memoryWorkspace) {
          fs.mkdirSync(outDir, { recursive: true });
          fs.writeFileSync(fullPath, html, 'utf8');
        }
        return sendJson(res, 200, {
          ok: true,
          filename,
          filePath: fullPath,
          bytes: Buffer.byteLength(html, 'utf8'),
        });
      }

      if (req.method === 'GET' && pathname === '/api/workspace') {
        if (memoryWorkspace) {
          return sendJson(res, 200, { ok: true, exists: Boolean(memorySnapshot), data: memorySnapshot });
        }
        if (r2Store) {
          const data = await r2Store.read();
          return sendJson(res, 200, { ok: true, exists: Boolean(data), data });
        }
        if (!fs.existsSync(workspaceFile)) {
          return sendJson(res, 200, { ok: true, exists: false, data: null });
        }
        const raw = fs.readFileSync(workspaceFile, 'utf8');
        const data = JSON.parse(raw);
        return sendJson(res, 200, { ok: true, exists: true, data });
      }

      if (req.method === 'PUT' && pathname === '/api/workspace') {
        const body = await readJsonBody(req, 20 * 1024 * 1024);
        if (!body || typeof body !== 'object' || !body.draft) {
          return sendJson(res, 400, { ok: false, error: '工作台备份数据格式无效（缺少 draft 字段）' });
        }
        const sanitized = {
          version: 1,
          updatedAt: Date.now(),
          draft: body.draft,
          history: Array.isArray(body.history) ? body.history : [],
          profiles: Array.isArray(body.profiles) ? body.profiles : [],
          activeProfileId: typeof body.activeProfileId === 'string' ? body.activeProfileId : '',
          savedTopics: Array.isArray(body.savedTopics) ? body.savedTopics : [],
          checklist: Array.isArray(body.checklist) ? body.checklist : [],
          schedule: Array.isArray(body.schedule) ? body.schedule : [],
          snippets: Array.isArray(body.snippets) ? body.snippets : [],
          catProfiles: Array.isArray(body.catProfiles) ? body.catProfiles : undefined,
          activeCatId: body.activeCatId === null || typeof body.activeCatId === 'string' ? body.activeCatId : undefined,
          coStarCatIds: Array.isArray(body.coStarCatIds) ? body.coStarCatIds : undefined,
          narrativeArc: typeof body.narrativeArc === 'string' ? body.narrativeArc : undefined,
          useWinningFormula: typeof body.useWinningFormula === 'boolean' ? body.useWinningFormula : undefined,
          styleSamples: Array.isArray(body.styleSamples) ? body.styleSamples : undefined,
          activeStyleSampleId:
            body.activeStyleSampleId === null || typeof body.activeStyleSampleId === 'string'
              ? body.activeStyleSampleId
              : undefined,
          douyinCard: body.douyinCard && typeof body.douyinCard === 'object' ? body.douyinCard : undefined,
        };
        if (memoryWorkspace) {
          memorySnapshot = sanitized;
        } else if (r2Store) {
          await r2Store.write(sanitized);
        } else {
          fs.mkdirSync(path.dirname(workspaceFile), { recursive: true });
          fs.writeFileSync(workspaceFile, JSON.stringify(sanitized, null, 2), 'utf8');
        }
        return sendJson(res, 200, { ok: true, updatedAt: sanitized.updatedAt, historyCount: sanitized.history.length });
      }

      if (req.method === 'GET' && !pathname.startsWith('/api/')) {
        if (tryServeStatic(res, pathname)) return;
      }

      sendJson(res, 404, { ok: false, error: `未知接口：${pathname}` });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
}

// 仅作为主模块直接运行时启动监听（便于测试文件 import）
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const server = createApiServer();
  server.listen(PORT, HOST, () => {
    console.log(`[cat-wechat-studio-api] listening on http://${HOST}:${PORT}`);
    startHotspotBackgroundPatrol();
  });
}
