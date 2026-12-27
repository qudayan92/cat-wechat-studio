import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, Send, ShieldCheck, X } from 'lucide-react';
import { DEFAULT_ACCOUNT, WECHAT_THEMES } from '../constants';
import { buildCopyHtml, IMG_TOKEN_PREFIX } from '../lib/markdown';
import { loadStorage, saveStorage, STORAGE_KEYS } from '../lib/storage';
import {
  checkBackendHealth,
  pushWechatDraft,
  verifyWechatCredentials,
  type BackendHealth,
  type WechatDraftResponse,
} from '../lib/wechatApi';
import { useStudioStore } from '../store/useStudioStore';

const WECHAT_CREDS_KEY = STORAGE_KEYS.WECHAT_CREDS;

interface WechatPublishModalProps {
  open: boolean;
  onClose: () => void;
}

export function WechatPublishModal({ open, onClose }: WechatPublishModalProps) {
  const draft = useStudioStore((s) => s.draft);
  const accountName = useStudioStore((s) => s.accountName);
  const footerCta = useStudioStore((s) => s.footerCta);
  const themeKey = useStudioStore((s) => s.theme);
  const showToast = useStudioStore((s) => s.showToast);
  const markActiveSchedulePublished = useStudioStore((s) => s.markActiveSchedulePublished);

  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [appId, setAppId] = useState(() => loadStorage<{ appId?: string }>(WECHAT_CREDS_KEY, {}).appId || '');
  const [appSecret, setAppSecret] = useState(
    () => loadStorage<{ appSecret?: string }>(WECHAT_CREDS_KEY, {}).appSecret || '',
  );
  const [showSecret, setShowSecret] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [pushing, setPushing] = useState<'dry' | 'real' | null>(null);
  const [status, setStatus] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    const saved = loadStorage<{ appId?: string; appSecret?: string }>(WECHAT_CREDS_KEY, {});
    setAppId(saved.appId || '');
    setAppSecret(saved.appSecret || '');
    setStatus(null);
    void checkBackendHealth().then(setHealth);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const title = draft.titles[draft.selectedTitleIdx] || '未命名推文';
  const author = accountName.trim() || DEFAULT_ACCOUNT;
  const coverImage = draft.imagePrompts[0]?.imageUrl || '';
  const theme = WECHAT_THEMES[themeKey] ?? WECHAT_THEMES.minimal;

  const persistCreds = (nextId: string, nextSecret: string) => {
    saveStorage(WECHAT_CREDS_KEY, { appId: nextId.trim(), appSecret: nextSecret.trim() });
  };

  const handleVerify = async () => {
    if (!health?.ok) {
      setStatus({ type: 'err', text: '本地发布服务未运行，请在项目目录执行 npm run server' });
      return;
    }
    persistCreds(appId, appSecret);
    setVerifying(true);
    setStatus({ type: 'info', text: '正在向微信公众平台验证凭证…' });
    try {
      const res = await verifyWechatCredentials(appId, appSecret);
      if (res.ok) {
        setStatus({ type: 'ok', text: `公众号凭证验证通过（token 有效期约 ${res.expiresIn}s）` });
      } else {
        setStatus({ type: 'err', text: res.error || '验证失败' });
      }
    } catch (err) {
      setStatus({ type: 'err', text: `请求失败：${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setVerifying(false);
    }
  };

  const handlePush = async (dryRun: boolean) => {
    if (!health?.ok) {
      setStatus({ type: 'err', text: '本地发布服务未运行，请在项目目录执行 npm run server' });
      return;
    }
    persistCreds(appId, appSecret);
    setPushing(dryRun ? 'dry' : 'real');
    setStatus({ type: 'info', text: dryRun ? '正在执行草稿箱预演校验…' : '正在上传封面并推送至微信草稿箱…' });

    const resolveImage = (token: string) => {
      const idx = Number(token.replace(IMG_TOKEN_PREFIX, ''));
      return Number.isInteger(idx) ? draft.imagePrompts[idx]?.imageUrl : undefined;
    };

    const contentHtml = buildCopyHtml({
      summary: draft.summary,
      article: draft.article,
      account: author,
      footerCta,
      theme,
      resolveImage,
    });

    try {
      const res: WechatDraftResponse = await pushWechatDraft({
        appId,
        appSecret,
        title,
        author,
        digest: draft.summary,
        contentHtml,
        coverImage,
        dryRun,
      });
      if (res.ok) {
        if (res.dryRun && res.checks) {
          const kb = (res.checks.contentBytes / 1024).toFixed(1);
          setStatus({
            type: 'ok',
            text: `预演通过（标题 ${res.checks.titleLength} 字 · 正文 ${kb} KB · ${
              res.checks.hasCoverImage ? '已配封面图' : '未配封面图，正式推送前需上传封面'
            }）`,
          });
          showToast('草稿箱预演校验通过');
        } else {
          markActiveSchedulePublished();
          setStatus({ type: 'ok', text: `已成功推送到微信公众号草稿箱（media_id: ${res.mediaId}）` });
          showToast('已推送至微信草稿箱');
        }
      } else {
        setStatus({ type: 'err', text: res.error || '推送失败' });
      }
    } catch (err) {
      setStatus({ type: 'err', text: `推送异常：${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setPushing(null);
    }
  };

  const statusClasses = {
    ok: 'bg-emerald-500/12 text-emerald-200 border border-emerald-400/25',
    err: 'bg-red-500/12 text-red-200 border border-red-400/25',
    info: 'glass-subcard text-zinc-300',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4 backdrop-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="推送至微信公众号草稿箱"
        className="glass-sheet modal-enter rounded-[26px] max-w-md w-full p-6 text-zinc-100 max-h-[90vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg glass-btn flex items-center justify-center text-[#07C160]">
              <Send className="w-3.5 h-3.5" strokeWidth={1.8} />
            </div>
            <h3 className="text-sm font-semibold text-white">推送至微信公众号草稿箱</h3>
          </div>
          <button
            type="button"
            aria-label="关闭推送弹窗"
            onClick={onClose}
            className="studio-focus p-1.5 rounded-full glass-btn text-zinc-300 hover:text-white"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* 本地发布服务状态 */}
        <div className="px-3.5 py-2.5 rounded-xl glass-subcard flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-2 text-zinc-300">
            <span
              className={`w-2 h-2 rounded-full ${health?.ok ? 'bg-emerald-400' : 'bg-zinc-500'}`}
            />
            <span>
              {health === null
                ? '正在检测本地发布服务…'
                : health.ok
                ? '本地发布服务已连接'
                : '本地发布服务未启动（运行 npm run server）'}
            </span>
          </span>
          {health?.hasWechatEnv && (
            <span className="text-[11px] text-emerald-300">已读取 .env</span>
          )}
        </div>

        {/* 待推送文章摘要 */}
        <div className="p-3.5 rounded-xl glass-subcard space-y-1.5 text-xs">
          <p className="font-medium text-white line-clamp-2">{title}</p>
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>作者：{author}</span>
            <span className={coverImage ? 'text-emerald-300' : 'text-amber-300'}>
              {coverImage ? '封面图就绪' : '缺少封面图'}
            </span>
          </div>
        </div>

        {/* 开发者凭证（如已在 .env 配置可留空） */}
        <div className="space-y-3">
          <div>
            <label htmlFor="mpAppIdInput" className="block text-xs font-medium text-zinc-400 mb-1.5">
              公众号 AppID {health?.hasWechatEnv ? '（.env 已配置，留空则使用环境变量）' : ''}
            </label>
            <input
              id="mpAppIdInput"
              type="text"
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
              placeholder="wx..."
              className="studio-focus glass-input w-full px-3.5 py-2 rounded-xl text-xs font-mono text-white"
            />
          </div>

          <div>
            <label htmlFor="mpAppSecretInput" className="block text-xs font-medium text-zinc-400 mb-1.5">
              公众号 AppSecret
            </label>
            <div className="relative">
              <input
                id="mpAppSecretInput"
                type={showSecret ? 'text' : 'password'}
                value={appSecret}
                onChange={(e) => setAppSecret(e.target.value)}
                placeholder="开发者密码"
                className="studio-focus glass-input w-full pl-3.5 pr-9 py-2 rounded-xl text-xs font-mono text-white"
              />
              <button
                type="button"
                aria-label={showSecret ? '隐藏 AppSecret' : '显示 AppSecret'}
                onClick={() => setShowSecret((v) => !v)}
                className="studio-focus absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white"
              >
                {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {status && (
          <div className={`px-3.5 py-2.5 rounded-xl text-xs leading-relaxed break-words ${statusClasses[status.type]}`}>
            {status.text}
          </div>
        )}

        <div className="pt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={verifying || pushing !== null}
            onClick={() => void handleVerify()}
            className="studio-focus glass-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs text-zinc-200 disabled:opacity-50"
          >
            {verifying ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
            )}
            <span>验证凭证</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pushing !== null}
              onClick={() => void handlePush(true)}
              className="studio-focus glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-100 disabled:opacity-50"
            >
              {pushing === 'dry' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
              )}
              <span>预演校验</span>
            </button>

            <button
              type="button"
              disabled={pushing !== null}
              onClick={() => void handlePush(false)}
              className="studio-focus glass-cta-wechat inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              {pushing === 'real' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" strokeWidth={1.85} />
              )}
              <span>推送草稿箱</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
