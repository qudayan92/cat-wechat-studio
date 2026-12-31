import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Cpu,
  Database,
  Download,
  Eye,
  EyeOff,
  Keyboard,
  LayoutGrid,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import {
  API_PRESETS,
  DEFAULT_ENDPOINT,
  DEFAULT_IMAGE_MODEL,
  DEFAULT_TEXT_MODEL,
  THEME_KEYS,
  TONES,
  TONE_META,
  WECHAT_THEMES,
  WORD_COUNTS,
} from '../constants';
import { classifyModels, fetchModels } from '../lib/api';
import { loadStorage, saveStorage, STORAGE_KEYS } from '../lib/storage';
import { formatDateTime } from '../lib/text';
import { triggerFileDownload } from '../lib/exporter';
import { buildUsageCsv, formatCompactTokens, summarizeUsage, summarizeUsageByModel } from '../lib/usage';
import { checkBackendHealth, verifyWechatCredentials, type BackendHealth } from '../lib/wechatApi';
import {
  downloadWorkspaceJson,
  isValidWorkspaceSnapshot,
  loadWorkspaceFromServer,
  saveWorkspaceToServer,
} from '../lib/workspaceApi';
import { useStudioStore, type SettingsSection } from '../store/useStudioStore';
import type { ApiConfig, ThemeKey } from '../types';

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: typeof Cpu }> = [
  { id: 'api', label: 'API 与模型', icon: Cpu },
  { id: 'usage', label: '消耗监控', icon: Activity },
  { id: 'wechat', label: '公众号配置', icon: Send },
  { id: 'prefs', label: '创作偏好', icon: Sliders },
  { id: 'data', label: '数据与备份', icon: Database },
];

export function SettingsTab() {
  const section = useStudioStore((s) => s.settingsSection);
  const openSettingsSection = useStudioStore((s) => s.openSettingsSection);
  const setSection = openSettingsSection;

  return (
    <div className="p-5 space-y-5">
      {/* 苹果风格分段导航栏：预留清晰扩展位，自适应换行不截断 */}
      <div
        role="tablist"
        aria-label="设置分类"
        className="flex flex-wrap gap-1 p-1 rounded-xl glass-segment"
      >
        {SECTIONS.map((item) => {
          const active = item.id === section;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(item.id)}
              className={`studio-focus micro-press flex-1 min-w-[84px] inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                active
                  ? 'glass-thumb-active font-medium text-white'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F08A3C]' : 'text-zinc-400'}`}
                strokeWidth={1.7}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div key={section} className="panel-enter">
        {section === 'api' && <ApiSettingsSection />}
        {section === 'usage' && <UsageSettingsSection />}
        {section === 'wechat' && <WechatSettingsSection />}
        {section === 'prefs' && <PrefsSettingsSection />}
        {section === 'data' && <DataSettingsSection />}
      </div>
    </div>
  );
}

/* ==================== 1. API 与模型配置 ==================== */
function ApiSettingsSection() {
  const api = useStudioStore((s) => s.api);
  const models = useStudioStore((s) => s.models);

  const saveApiConfig = useStudioStore((s) => s.saveApiConfig);
  const clearApiKey = useStudioStore((s) => s.clearApiKey);
  const resetApiConfig = useStudioStore((s) => s.resetApiConfig);
  const showToast = useStudioStore((s) => s.showToast);

  const [form, setForm] = useState<ApiConfig>(api);
  const [showKey, setShowKey] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [testing, setTesting] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<{ type: 'ok' | 'err' | 'warn' | 'info'; text: string } | null>(null);
  const [localCatalog, setLocalCatalog] = useState(models);

  useEffect(() => {
    setForm(api);
  }, [api]);

  useEffect(() => {
    setLocalCatalog(models);
  }, [models]);

  const handleTestConnection = async () => {
    if (!form.key.trim()) {
      setFetchStatus({ type: 'warn', text: '请先填写 API Key 再测试连接' });
      return;
    }
    setTesting(true);
    setFetchStatus({ type: 'info', text: '正在测试接口连通性…' });
    const start = performance.now();
    try {
      const ids = await fetchModels({
        endpoint: form.endpoint || DEFAULT_ENDPOINT,
        key: form.key,
        useProxy: form.useProxy,
      });
      const ms = Math.round(performance.now() - start);
      const catalog = classifyModels(ids);
      setLocalCatalog(catalog);
      useStudioStore.setState({ models: catalog });
      setFetchStatus({
        type: 'ok',
        text: `连接成功（${ms}ms），可用模型 ${catalog.all.length} 个`,
      });
    } catch (err) {
      setFetchStatus({ type: 'err', text: `连接失败：${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setTesting(false);
    }
  };

  const handleFetchModels = async () => {
    if (!form.key.trim()) {
      setFetchStatus({ type: 'warn', text: '请先填写 API Key 再拉取可用模型列表' });
      return;
    }
    setFetching(true);
    setFetchStatus({ type: 'info', text: '正在请求 /models...' });
    try {
      const ids = await fetchModels({
        endpoint: form.endpoint || DEFAULT_ENDPOINT,
        key: form.key,
        useProxy: form.useProxy,
      });
      const catalog = classifyModels(ids);
      setLocalCatalog(catalog);
      useStudioStore.setState({ models: catalog });
      setFetchStatus({
        type: 'ok',
        text: `已拉取 ${catalog.all.length} 个可用模型（生图模型 ${catalog.image.length} 个）`,
      });
    } catch (err) {
      setFetchStatus({ type: 'err', text: `拉取失败：${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setFetching(false);
    }
  };

  const textMismatch =
    localCatalog.all.length > 0 && form.model.trim() && !localCatalog.all.includes(form.model.trim());
  const imgMismatch =
    localCatalog.all.length > 0 && form.imageModel.trim() && !localCatalog.all.includes(form.imageModel.trim());

  const statusClasses: Record<'ok' | 'err' | 'warn' | 'info', string> = {
    ok: 'bg-emerald-500/12 text-emerald-200 border border-emerald-400/25',
    err: 'bg-red-500/12 text-red-200 border border-red-400/25',
    warn: 'bg-amber-500/12 text-amber-100 border border-amber-400/25',
    info: 'glass-subcard text-zinc-300',
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-zinc-400 leading-relaxed">
        支持任意 OpenAI 兼容接口，配置仅保存在本机浏览器{' '}
        <code className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-zinc-200">localStorage</code>
        。关闭开关或清空密钥时自动使用零密钥本地引擎。
      </p>

      {/* 常用服务商快捷预设 */}
      <div>
        <span className="block text-xs font-medium text-zinc-400 mb-2">服务商快捷预设</span>
        <div className="flex flex-wrap gap-1.5">
          {API_PRESETS.map((preset) => {
            const active = form.endpoint.trim().replace(/\/+$/, '') === preset.endpoint.replace(/\/+$/, '');
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    endpoint: preset.endpoint,
                    model: preset.model,
                    imageModel: preset.imageModel || f.imageModel,
                  }))
                }
                className={`studio-focus micro-press px-3 py-1.5 rounded-xl text-xs border ${
                  active
                    ? 'accent-chip-active'
                    : 'glass-subcard text-zinc-300 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 开关组 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl glass-subcard cursor-pointer">
          <div>
            <span className="block text-xs font-medium text-white">启用自定义 API 实时生成</span>
            <span className="block text-[11px] text-zinc-400 mt-0.5">关闭时自动回退至零密钥引擎</span>
          </div>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            className="w-4 h-4 shrink-0 accent-[#F08A3C] cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl glass-subcard cursor-pointer">
          <div>
            <span className="block text-xs font-medium text-white">通过本地服务代理请求</span>
            <span className="block text-[11px] text-zinc-400 mt-0.5">绕过浏览器 CORS 跨域限制</span>
          </div>
          <input
            type="checkbox"
            checked={Boolean(form.useProxy)}
            onChange={(e) => setForm({ ...form, useProxy: e.target.checked })}
            className="w-4 h-4 shrink-0 accent-[#F08A3C] cursor-pointer"
          />
        </label>
      </div>

      {/* 接口与密钥 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="settingsApiEndpoint" className="block text-xs font-medium text-zinc-400 mb-1.5">
            API Base URL
          </label>
          <input
            id="settingsApiEndpoint"
            type="url"
            value={form.endpoint}
            onChange={(e) => setForm({ ...form, endpoint: e.target.value })}
            placeholder={DEFAULT_ENDPOINT}
            className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-xs font-mono text-white transition-colors"
          />
        </div>

        <div>
          <label htmlFor="settingsApiKey" className="block text-xs font-medium text-zinc-400 mb-1.5">
            API Key
          </label>
          <div className="relative">
            <input
              id="settingsApiKey"
              type={showKey ? 'text' : 'password'}
              value={form.key}
              onChange={(e) => setForm({ ...form, key: e.target.value })}
              placeholder="sk-..."
              className="studio-focus glass-input w-full pl-3.5 pr-9 py-2.5 rounded-xl text-xs font-mono text-white transition-colors"
            />
            <button
              type="button"
              aria-label={showKey ? '隐藏密钥' : '显示密钥'}
              onClick={() => setShowKey((v) => !v)}
              className="studio-focus absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-zinc-400 hover:text-white transition-colors"
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />}
            </button>
          </div>
        </div>
      </div>

      {/* 模型选择与连通性测试 */}
      <div className="pt-2 hairline-t space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-300">模型配置</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={testing || fetching}
              onClick={handleTestConnection}
              className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg disabled:opacity-60 text-zinc-200 text-xs"
            >
              {testing ? (
                <RefreshCw className="w-3 h-3 animate-spin" strokeWidth={1.75} />
              ) : fetchStatus?.type === 'ok' ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-400" strokeWidth={1.75} />
              ) : (
                <Wifi className="w-3 h-3 text-zinc-400" strokeWidth={1.75} />
              )}
              <span>测试连接</span>
            </button>
            <button
              type="button"
              disabled={fetching || testing}
              onClick={handleFetchModels}
              className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg disabled:opacity-60 text-[#FAD0AA] text-xs"
            >
              <RefreshCw className={`w-3 h-3 ${fetching ? 'animate-spin' : ''}`} strokeWidth={1.75} />
              <span>拉取模型</span>
            </button>
          </div>
        </div>

        {fetchStatus && (
          <p className={`text-xs px-3 py-2 rounded-xl break-words ${statusClasses[fetchStatus.type]}`}>
            {fetchStatus.text}
          </p>
        )}

        {localCatalog.all.length > 0 && (textMismatch || localCatalog.image.length === 0 || imgMismatch) && (
          <div className="p-3 rounded-2xl bg-[#F08A3C]/10 border border-[#F08A3C]/25 space-y-2 text-xs">
            {textMismatch && localCatalog.text.length > 0 && (
              <div>
                <span className="font-medium text-orange-100">
                  文本模型「{form.model}」不在可用列表，点击切换：
                </span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {localCatalog.text.slice(0, 6).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setForm({ ...form, model: m });
                        showToast(`已选中文本模型 ${m}`);
                      }}
                      className="studio-focus px-2.5 py-0.5 rounded-full glass-btn hover:bg-white hover:text-zinc-950 text-orange-100 font-mono text-[11px] transition-colors"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {localCatalog.image.length === 0 ? (
              <div className="text-orange-100">
                当前令牌分组暂未开通生图模型，可在配图工作区使用「杂志封面」或「上传本地图」。
              </div>
            ) : (
              imgMismatch && (
                <div>
                  <span className="font-medium text-orange-100">
                    生图模型「{form.imageModel}」不在可用列表，点击切换：
                  </span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {localCatalog.image.slice(0, 6).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setForm({ ...form, imageModel: m });
                          showToast(`已选中生图模型 ${m}`);
                        }}
                        className="studio-focus px-2.5 py-0.5 rounded-full glass-btn hover:bg-white hover:text-zinc-950 text-orange-100 font-mono text-[11px] transition-colors"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="settingsTextModel" className="block text-xs font-medium text-zinc-400 mb-1.5">
              文本模型
            </label>
            {localCatalog.all.length > 0 && (
              <select
                value={localCatalog.all.includes(form.model) ? form.model : ''}
                onChange={(e) => {
                  if (e.target.value) setForm({ ...form, model: e.target.value });
                }}
                className="studio-focus glass-input w-full mb-1.5 px-3 py-2 rounded-xl text-xs font-mono text-zinc-100"
              >
                <option value="" className="bg-[#16171E]">
                  -- 从 {localCatalog.all.length} 个模型中选择 --
                </option>
                {localCatalog.all.map((id) => (
                  <option key={id} value={id} className="bg-[#16171E]">
                    {id}
                  </option>
                ))}
              </select>
            )}
            <input
              id="settingsTextModel"
              type="text"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder={DEFAULT_TEXT_MODEL}
              className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-xs font-mono text-white transition-colors"
            />
          </div>

          <div>
            <label htmlFor="settingsImageModel" className="block text-xs font-medium text-zinc-400 mb-1.5">
              生图模型
            </label>
            {localCatalog.all.length > 0 && (
              <select
                value={localCatalog.all.includes(form.imageModel) ? form.imageModel : ''}
                onChange={(e) => {
                  if (e.target.value) setForm({ ...form, imageModel: e.target.value });
                }}
                className="studio-focus glass-input w-full mb-1.5 px-3 py-2 rounded-xl text-xs font-mono text-zinc-100"
              >
                <option value="" className="bg-[#16171E]">
                  -- 选择生图模型 --
                </option>
                {(localCatalog.image.length ? [...localCatalog.image, ...localCatalog.text] : localCatalog.all).map(
                  (id) => (
                    <option key={id} value={id} className="bg-[#16171E]">
                      {id}
                    </option>
                  ),
                )}
              </select>
            )}
            <input
              id="settingsImageModel"
              type="text"
              value={form.imageModel}
              onChange={(e) => setForm({ ...form, imageModel: e.target.value })}
              placeholder={DEFAULT_IMAGE_MODEL}
              className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-xs font-mono text-white transition-colors"
            />
          </div>
        </div>
      </div>

      {/* 底部操作栏 */}
      <div className="pt-3 hairline-t flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              clearApiKey();
              setForm((f) => ({ ...f, key: '', enabled: false }));
            }}
            className="studio-focus px-3.5 py-2 rounded-xl text-xs font-medium text-[#F8C291] bg-[#F08A3C]/12 hover:bg-[#F08A3C]/22 border border-[#F08A3C]/30 transition-colors"
          >
            清空密钥
          </button>
          <button
            type="button"
            onClick={() => {
              resetApiConfig();
              setForm({
                enabled: false,
                endpoint: DEFAULT_ENDPOINT,
                key: '',
                model: DEFAULT_TEXT_MODEL,
                imageModel: DEFAULT_IMAGE_MODEL,
                useProxy: false,
              });
              setLocalCatalog({ all: [], text: [], image: [] });
            }}
            className="studio-focus px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            恢复默认
          </button>
        </div>
        <button
          type="button"
          onClick={() => saveApiConfig(form)}
          className="studio-focus micro-press glass-cta-primary px-5 py-2 rounded-xl text-xs font-semibold"
        >
          保存设置
        </button>
      </div>
    </div>
  );
}

/* ==================== 1.5 模型实时消耗监控 ==================== */
function UsageSettingsSection() {
  const usageRecords = useStudioStore((s) => s.usageRecords);
  const gatewayQuota = useStudioStore((s) => s.gatewayQuota);
  const isRefreshingUsage = useStudioStore((s) => s.isRefreshingUsage);
  const usageLastRefreshedAt = useStudioStore((s) => s.usageLastRefreshedAt);
  const refreshModelUsage = useStudioStore((s) => s.refreshModelUsage);
  const clearUsageRecords = useStudioStore((s) => s.clearUsageRecords);
  const showToast = useStudioStore((s) => s.showToast);

  const [dailyBudget, setDailyBudget] = useState<number>(() =>
    loadStorage<number>(STORAGE_KEYS.USAGE_BUDGET, 0),
  );

  const summary = useMemo(() => summarizeUsage(usageRecords), [usageRecords]);
  const modelBreakdown = useMemo(() => summarizeUsageByModel(usageRecords), [usageRecords]);
  const budgetPct = dailyBudget > 0 ? Math.min(100, Math.round((summary.todayCredits / dailyBudget) * 100)) : 0;
  const budgetOver = dailyBudget > 0 && summary.todayCredits >= dailyBudget;
  const budgetWarn = dailyBudget > 0 && !budgetOver && budgetPct >= 80;

  const updateBudget = (next: number) => {
    const clean = Math.max(0, Math.round(next));
    setDailyBudget(clean);
    saveStorage(STORAGE_KEYS.USAGE_BUDGET, clean);
    showToast(clean > 0 ? `已设置每日积分预警上限：${clean} 积分` : '已取消每日积分预算限制');
  };

  const handleExportUsageCsv = () => {
    if (usageRecords.length === 0) {
      showToast('暂无模型调用记录可导出', true);
      return;
    }
    const tag = new Date().toISOString().slice(0, 10);
    triggerFileDownload(buildUsageCsv(usageRecords), `模型消耗明细-${tag}.csv`, 'text/csv;charset=utf-8');
    showToast(`已导出 ${usageRecords.length} 条模型消耗 CSV`);
  };

  useEffect(() => {
    void refreshModelUsage(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshedText = usageLastRefreshedAt
    ? new Date(usageLastRefreshedAt).toLocaleTimeString('zh-CN', { hour12: false })
    : '尚未刷新';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-zinc-400">
          上次刷新：<span className="font-mono text-zinc-200 tabular-nums">{refreshedText}</span>
        </div>
        <div className="flex items-center gap-2">
          {usageRecords.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportUsageCsv}
                className="studio-focus glass-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs text-zinc-200 hover:text-white"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>导出 CSV</span>
              </button>
              <button
                type="button"
                onClick={clearUsageRecords}
                className="studio-focus px-3 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-red-300 hover:bg-white/[0.06] transition-colors"
              >
                清空记录
              </button>
            </>
          )}
          <button
            type="button"
            disabled={isRefreshingUsage}
            onClick={() => void refreshModelUsage(false)}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingUsage ? 'animate-spin' : ''}`} strokeWidth={1.8} />
            <span>{isRefreshingUsage ? '刷新中…' : '手动刷新'}</span>
          </button>
        </div>
      </div>

      {/* 3 张核心消耗 KPI 卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-3.5 rounded-2xl glass-subcard space-y-1">
          <span className="block text-[11px] text-zinc-400">今日模型消耗</span>
          <span className="block text-base font-mono font-semibold text-white tabular-nums">
            {formatCompactTokens(summary.todayTokens)} tok
          </span>
          <span className="block text-[11px] text-zinc-500 font-mono tabular-nums">
            约 {summary.todayCredits} 积分 · {summary.todayCalls} 次调用
          </span>
        </div>

        <div className="p-3.5 rounded-2xl glass-subcard space-y-1">
          <span className="block text-[11px] text-zinc-400">累计实测消耗</span>
          <span className="block text-base font-mono font-semibold text-[#FAD0AA] tabular-nums">
            {formatCompactTokens(summary.totalTokens)} tok
          </span>
          <span className="block text-[11px] text-zinc-500 font-mono tabular-nums">
            文本 {formatCompactTokens(summary.textTokens)} · 图像 {formatCompactTokens(summary.imageTokens)}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl glass-subcard space-y-1">
          <span className="block text-[11px] text-zinc-400">网关实时消耗</span>
          {gatewayQuota?.supported ? (
            <>
              <span className="block text-base font-mono font-semibold text-emerald-300 tabular-nums">
                ${(gatewayQuota.usedUsd ?? 0).toFixed(4)}
              </span>
              <span className="block text-[11px] text-zinc-500 font-mono tabular-nums truncate">
                {typeof gatewayQuota.totalUsd === 'number' && gatewayQuota.totalUsd >= 1_000_000
                  ? '总额不限 · 实时同步'
                  : typeof gatewayQuota.remainingUsd === 'number'
                    ? `剩余 $${gatewayQuota.remainingUsd.toFixed(2)}`
                    : '实时同步'}
              </span>
            </>
          ) : (
            <>
              <span className="block text-sm font-medium text-zinc-200">本机实测计量</span>
              <span className="block text-[11px] text-zinc-500 truncate" title={gatewayQuota?.note}>
                {gatewayQuota?.note || '点击手动刷新查询网关消耗'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* 每日积分预算预警条 */}
      <div className="p-3.5 rounded-2xl glass-subcard space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium text-zinc-200">每日积分预算预警</span>
            {dailyBudget > 0 && (
              <span
                className={`px-2 py-0.5 rounded-md font-mono text-[11px] tabular-nums ${
                  budgetOver
                    ? 'bg-red-500/20 text-red-200'
                    : budgetWarn
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {summary.todayCredits} / {dailyBudget} 积分 ({budgetPct}%)
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {[0, 100, 500, 2000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => updateBudget(val)}
                className={`studio-focus px-2 py-0.5 rounded-lg text-[11px] font-mono border transition-colors ${
                  dailyBudget === val
                    ? 'accent-chip-active font-medium'
                    : 'bg-black/20 border-white/[0.08] text-zinc-400 hover:text-white'
                }`}
              >
                {val === 0 ? '不限' : `${val}`}
              </button>
            ))}
          </div>
        </div>
        {dailyBudget > 0 && (
          <div className="w-full h-1.5 bg-black/35 rounded-full overflow-hidden border border-white/[0.06]">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                budgetOver
                  ? 'bg-red-400'
                  : budgetWarn
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-[#F08A3C] to-emerald-400'
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        )}
      </div>

      {/* 按模型分类消耗分布 */}
      {modelBreakdown.length > 0 && (
        <div className="p-3.5 rounded-2xl glass-subcard space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-200">按模型消耗占比</span>
            <span className="text-[11px] text-zinc-500">共 {modelBreakdown.length} 个模型</span>
          </div>
          <div className="space-y-2">
            {modelBreakdown.map((m) => (
              <div key={`${m.kind}-${m.model}`} className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] shrink-0 ${
                        m.kind === 'image' ? 'bg-[#F08A3C]/15 text-[#FAD0AA]' : 'bg-white/[0.08] text-zinc-300'
                      }`}
                    >
                      {m.kind === 'image' ? '图像' : '文本'}
                    </span>
                    <span className="font-mono text-zinc-200 truncate">{m.model}</span>
                    <span className="text-zinc-500 font-mono shrink-0">({m.calls}次)</span>
                  </div>
                  <span className="font-mono text-zinc-300 tabular-nums shrink-0">
                    {formatCompactTokens(m.totalTokens)} tok · ≈{m.estimatedCredits} 积分 ({m.sharePct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F08A3C] to-[#FAD0AA]"
                    style={{ width: `${Math.max(4, m.sharePct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 最近调用明细 */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-300">最近调用明细</span>
          <span className="text-[11px] text-zinc-500">按 APIZ 公开单价估算积分</span>
        </div>

        {usageRecords.length === 0 ? (
          <div className="py-10 text-center rounded-2xl glass-subcard text-xs text-zinc-500">
            暂无真实 API 调用记录（零密钥本地引擎不消耗任何 Token）。调用文本模型或 Nano Banana 3 生图后将自动实时记录。
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
            {usageRecords.slice(0, 15).map((r) => (
              <div
                key={r.id}
                className="px-3 py-2.5 rounded-xl glass-subcard flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] ${
                        r.kind === 'image'
                          ? 'bg-[#F08A3C]/15 text-[#FAD0AA]'
                          : 'bg-white/[0.08] text-zinc-300'
                      }`}
                    >
                      {r.kind === 'image' ? '图像' : '文本'}
                    </span>
                    <span className="font-mono text-zinc-100 truncate">{r.model}</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                    {r.detail || '模型调用'} · {formatDateTime(r.timestamp)}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-zinc-200">{formatCompactTokens(r.totalTokens)} tok</div>
                  <div className="text-[11px] text-zinc-500">≈ {r.estimatedCredits} 积分</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== 2. 公众号与人设配置 ==================== */
function WechatSettingsSection() {
  const profiles = useStudioStore((s) => s.profiles);
  const activeProfileId = useStudioStore((s) => s.activeProfileId);
  const selectProfile = useStudioStore((s) => s.selectProfile);
  const addProfile = useStudioStore((s) => s.addProfile);
  const deleteProfile = useStudioStore((s) => s.deleteProfile);
  const showToast = useStudioStore((s) => s.showToast);

  const [newName, setNewName] = useState('');
  const [newCta, setNewCta] = useState('');
  const [newTheme, setNewTheme] = useState<ThemeKey>('warm');

  const [appId, setAppId] = useState(() => loadStorage<{ appId?: string }>(STORAGE_KEYS.WECHAT_CREDS, {}).appId || '');
  const [appSecret, setAppSecret] = useState(
    () => loadStorage<{ appSecret?: string }>(STORAGE_KEYS.WECHAT_CREDS, {}).appSecret || '',
  );
  const [showSecret, setShowSecret] = useState(false);
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void checkBackendHealth().then(setHealth);
  }, []);

  const handleAddProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('请输入公众号人设名称', true);
      return;
    }
    addProfile(newName, newTheme, newCta);
    setNewName('');
    setNewCta('');
  };

  const handleSaveWechatCreds = () => {
    saveStorage(STORAGE_KEYS.WECHAT_CREDS, { appId: appId.trim(), appSecret: appSecret.trim() });
    showToast('公众号草稿箱凭证已保存至本机');
  };

  const handleVerifyWechat = async () => {
    setVerifying(true);
    setVerifyMsg(null);
    try {
      saveStorage(STORAGE_KEYS.WECHAT_CREDS, { appId: appId.trim(), appSecret: appSecret.trim() });
      const res = await verifyWechatCredentials(appId.trim(), appSecret.trim());
      setVerifyMsg({ ok: true, text: `校验通过，access_token 有效期约 ${Math.round((res.expiresIn ?? 7200) / 60)} 分钟` });
    } catch (err) {
      setVerifyMsg({ ok: false, text: err instanceof Error ? err.message : '校验失败' });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 矩阵账号人设管理 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-200">矩阵账号人设</span>
          <span className="text-[11px] text-zinc-500">切换时自动联动排版主题与文末引导语</span>
        </div>

        <div className="space-y-2">
          {profiles.map((p) => {
            const active = p.id === activeProfileId;
            return (
              <div
                key={p.id}
                onClick={() => selectProfile(p.id)}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors ${
                  active ? 'accent-chip-active' : 'glass-subcard hover:bg-white/[0.08]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-white truncate">{p.name}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-[10px] text-zinc-300">
                      {WECHAT_THEMES[p.theme]?.label ?? p.theme}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">{p.footerCta}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {active && <Check className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={2.2} />}
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      aria-label={`删除人设 ${p.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteProfile(p.id);
                      }}
                      className="studio-focus p-1 rounded-lg text-zinc-500 hover:text-red-300 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddProfile} className="p-3.5 rounded-2xl glass-subcard space-y-2.5">
          <span className="block text-[11px] font-medium text-zinc-400">新增账号人设</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="公众号名称（如：喵星体检室）"
              className="studio-focus glass-input px-3 py-2 rounded-xl text-xs text-white placeholder:text-zinc-500"
            />
            <select
              value={newTheme}
              onChange={(e) => setNewTheme(e.target.value as ThemeKey)}
              className="studio-focus glass-input px-3 py-2 rounded-xl text-xs text-zinc-100"
            >
              {THEME_KEYS.map((k) => (
                <option key={k} value={k} className="bg-[#16171E]">
                  默认主题：{WECHAT_THEMES[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCta}
              onChange={(e) => setNewCta(e.target.value)}
              placeholder="文末引导语（可选）"
              className="studio-focus glass-input flex-1 px-3 py-2 rounded-xl text-xs text-white placeholder:text-zinc-500"
            />
            <button
              type="submit"
              className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs text-zinc-100"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>新增</span>
            </button>
          </div>
        </form>
      </div>

      {/* 微信草稿箱凭证 */}
      <div className="pt-4 hairline-t space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">公众号草稿箱开发者凭证</span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
            <span className={`w-1.5 h-1.5 rounded-full ${health?.ok ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
            <span>{health?.ok ? '本地发布服务在线' : '未检测到本地服务'}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="settingsWechatAppId" className="block text-xs text-zinc-400 mb-1.5">
              AppID
            </label>
            <input
              id="settingsWechatAppId"
              type="text"
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
              placeholder="wx..."
              className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-xs font-mono text-white"
            />
          </div>
          <div>
            <label htmlFor="settingsWechatSecret" className="block text-xs text-zinc-400 mb-1.5">
              AppSecret
            </label>
            <div className="relative">
              <input
                id="settingsWechatSecret"
                type={showSecret ? 'text' : 'password'}
                value={appSecret}
                onChange={(e) => setAppSecret(e.target.value)}
                placeholder="仅存本机或 .env"
                className="studio-focus glass-input w-full pl-3.5 pr-9 py-2.5 rounded-xl text-xs font-mono text-white"
              />
              <button
                type="button"
                aria-label={showSecret ? '隐藏 AppSecret' : '显示 AppSecret'}
                onClick={() => setShowSecret((v) => !v)}
                className="studio-focus absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white"
              >
                {showSecret ? <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />}
              </button>
            </div>
          </div>
        </div>

        {verifyMsg && (
          <p
            className={`text-xs px-3 py-2 rounded-xl border ${
              verifyMsg.ok
                ? 'bg-emerald-500/12 text-emerald-200 border-emerald-400/25'
                : 'bg-red-500/12 text-red-200 border-red-400/25'
            }`}
          >
            {verifyMsg.text}
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={verifying || !health?.ok}
            onClick={() => void handleVerifyWechat()}
            className="studio-focus micro-press glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs text-zinc-200 disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
            <span>{verifying ? '校验中…' : '校验连通性'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveWechatCreds}
            className="studio-focus micro-press glass-cta-primary px-4 py-2 rounded-xl text-xs font-semibold"
          >
            保存凭证
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. 创作与排版偏好 ==================== */
function PrefsSettingsSection() {
  const tone = useStudioStore((s) => s.tone);
  const wordCount = useStudioStore((s) => s.wordCount);
  const theme = useStudioStore((s) => s.theme);
  const auditRules = useStudioStore((s) => s.auditRules);

  const setTone = useStudioStore((s) => s.setTone);
  const setWordCount = useStudioStore((s) => s.setWordCount);
  const setTheme = useStudioStore((s) => s.setTheme);
  const addCustomBlockedTerm = useStudioStore((s) => s.addCustomBlockedTerm);
  const removeCustomBlockedTerm = useStudioStore((s) => s.removeCustomBlockedTerm);
  const addAllowListTerm = useStudioStore((s) => s.addAllowListTerm);
  const removeAllowListTerm = useStudioStore((s) => s.removeAllowListTerm);
  const showToast = useStudioStore((s) => s.showToast);

  const [blockedInput, setBlockedInput] = useState('');
  const [allowInput, setAllowInput] = useState('');

  const handleResetLayout = () => {
    window.dispatchEvent(new CustomEvent('studio:reset-layout'));
    showToast('已恢复三栏默认布局比例（左栏 232px · 中/右 57% : 43%）');
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div>
          <span className="block text-xs font-medium text-zinc-400 mb-2">默认内容调性</span>
          <div className="grid grid-cols-3 gap-2">
            {TONES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className={`studio-focus micro-press py-2 px-3 rounded-xl text-xs border ${
                  tone === t ? 'accent-chip-active' : 'glass-subcard text-zinc-300 hover:text-white'
                }`}
              >
                {TONE_META[t].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-zinc-400 mb-2">默认目标字数</span>
          <div className="grid grid-cols-4 gap-2">
            {WORD_COUNTS.map((wc) => (
              <button
                key={wc}
                type="button"
                onClick={() => setWordCount(wc)}
                className={`studio-focus micro-press py-2 px-3 rounded-xl text-xs font-mono tabular-nums border ${
                  wordCount === wc ? 'accent-chip-active' : 'glass-subcard text-zinc-300 hover:text-white'
                }`}
              >
                {wc}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-zinc-400 mb-2">当前排版主题</span>
          <div className="grid grid-cols-3 gap-2">
            {THEME_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTheme(k)}
                className={`studio-focus micro-press py-2 px-3 rounded-xl text-xs border ${
                  theme === k ? 'accent-chip-active' : 'glass-subcard text-zinc-300 hover:text-white'
                }`}
              >
                {WECHAT_THEMES[k].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 布局重置 */}
      <div className="pt-4 hairline-t flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl glass-btn flex items-center justify-center text-[#F08A3C]">
            <LayoutGrid className="w-4 h-4" strokeWidth={1.7} />
          </div>
          <div>
            <span className="block text-xs font-medium text-zinc-100">三栏工作台比例</span>
            <span className="block text-[11px] text-zinc-400">支持拖拽分割线自适应，也可一键恢复默认比例</span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetLayout}
          className="studio-focus micro-press glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-zinc-200 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>恢复默认</span>
        </button>
      </div>

      {/* 合规词库自定义（拦截黑名单 & 放行白名单） */}
      <div className="pt-4 hairline-t space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
          <ShieldCheck className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
          <span>合规词库自定义</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 追加拦截词 */}
          <div className="p-3 rounded-2xl glass-subcard space-y-2">
            <span className="block text-[11px] font-medium text-zinc-300">追加敏感拦截词</span>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!blockedInput.trim()) return;
                addCustomBlockedTerm(blockedInput);
                setBlockedInput('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                aria-label="追加敏感拦截词"
                value={blockedInput}
                onChange={(e) => setBlockedInput(e.target.value)}
                placeholder="如：特效药 / 秒杀"
                className="studio-focus glass-input flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
              />
              <button
                type="submit"
                className="studio-focus glass-btn px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 shrink-0"
              >
                添加
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {auditRules.extraBlocked.length === 0 ? (
                <span className="text-[11px] text-zinc-500">暂无自定义拦截词</span>
              ) : (
                auditRules.extraBlocked.map((term) => (
                  <span
                    key={term}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/25 text-[11px] text-amber-100"
                  >
                    <span>{term}</span>
                    <button
                      type="button"
                      aria-label={`移除拦截词 ${term}`}
                      onClick={() => removeCustomBlockedTerm(term)}
                      className="text-amber-200/70 hover:text-white"
                    >
                      <X className="w-3 h-3" strokeWidth={1.8} />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* 放行白名单 */}
          <div className="p-3 rounded-2xl glass-subcard space-y-2">
            <span className="block text-[11px] font-medium text-zinc-300">合规放行白名单</span>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!allowInput.trim()) return;
                addAllowListTerm(allowInput);
                setAllowInput('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                aria-label="合规放行白名单"
                value={allowInput}
                onChange={(e) => setAllowInput(e.target.value)}
                placeholder="如：国家级（忽略提醒）"
                className="studio-focus glass-input flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
              />
              <button
                type="submit"
                className="studio-focus glass-btn px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 shrink-0"
              >
                添加
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {auditRules.allowList.length === 0 ? (
                <span className="text-[11px] text-zinc-500">暂无放行白名单</span>
              ) : (
                auditRules.allowList.map((term) => (
                  <span
                    key={term}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/25 text-[11px] text-emerald-200"
                  >
                    <span>{term}</span>
                    <button
                      type="button"
                      aria-label={`移除白名单 ${term}`}
                      onClick={() => removeAllowListTerm(term)}
                      className="text-emerald-200/70 hover:text-white"
                    >
                      <X className="w-3 h-3" strokeWidth={1.8} />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 快捷键速查 */}
      <div className="pt-4 hairline-t space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
          <Keyboard className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
          <span>快捷键速查</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {[
            ['Ctrl / ⌘ + Enter', '一键生成推文'],
            ['Ctrl / ⌘ + Shift + C', '复制公众号富文本'],
            ['Esc', '退出纸面编辑 / 关闭抽屉'],
            ['双击分割线', '折叠左栏或重置中右比例'],
          ].map(([key, desc]) => (
            <div key={key} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl glass-subcard">
              <span className="text-zinc-400">{desc}</span>
              <kbd className="px-2 py-0.5 rounded-md bg-white/[0.08] font-mono text-[11px] text-zinc-200 shrink-0">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== 4. 数据与备份管理 ==================== */
function DataSettingsSection() {
  const historyCount = useStudioStore((s) => s.history.length);
  const scheduleCount = useStudioStore((s) => s.schedule.length);
  const snippetsCount = useStudioStore((s) => s.snippets.length);
  const savedTopicsCount = useStudioStore((s) => s.savedTopics.length);
  const profilesCount = useStudioStore((s) => s.profiles.length);

  const getWorkspaceSnapshot = useStudioStore((s) => s.getWorkspaceSnapshot);
  const applyWorkspaceSnapshot = useStudioStore((s) => s.applyWorkspaceSnapshot);
  const clearHistory = useStudioStore((s) => s.clearHistory);
  const resetChecklist = useStudioStore((s) => s.resetChecklist);
  const showToast = useStudioStore((s) => s.showToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [syncing, setSyncing] = useState<'save' | 'load' | null>(null);

  const handleServerSave = async () => {
    setSyncing('save');
    try {
      const res = await saveWorkspaceToServer(getWorkspaceSnapshot());
      showToast(`已同步至本地库（含 ${res.historyCount} 篇历史稿件）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '同步本地库失败', true);
    } finally {
      setSyncing(null);
    }
  };

  const handleServerLoad = async () => {
    setSyncing('load');
    try {
      const snapshot = await loadWorkspaceFromServer();
      if (!snapshot) {
        showToast('本地库暂无备份，请先点击「同步本地库」', true);
        return;
      }
      applyWorkspaceSnapshot(snapshot, '本地库');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '读取本地库失败', true);
    } finally {
      setSyncing(null);
    }
  };

  const handleExportJson = () => {
    downloadWorkspaceJson(getWorkspaceSnapshot());
    showToast('已导出工作台 JSON 备份（不含 API 密钥）');
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result || ''));
        if (!isValidWorkspaceSnapshot(parsed)) {
          showToast('备份文件格式无效，请选择本工具导出的 JSON 文件', true);
          return;
        }
        applyWorkspaceSnapshot(parsed, 'JSON 备份');
      } catch {
        showToast('解析备份文件失败，请检查文件是否完整', true);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div className="space-y-5">
      {/* 当前数据概览 */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div className="p-3 rounded-xl glass-subcard">
          <span className="block text-[11px] text-zinc-400">历史稿件</span>
          <span className="block text-base font-mono font-semibold text-white mt-1 tabular-nums">{historyCount} 篇</span>
        </div>
        <div className="p-3 rounded-xl glass-subcard">
          <span className="block text-[11px] text-zinc-400">内容排期</span>
          <span className="block text-base font-mono font-semibold text-white mt-1 tabular-nums">{scheduleCount} 条</span>
        </div>
        <div className="p-3 rounded-xl glass-subcard">
          <span className="block text-[11px] text-zinc-400">常用素材</span>
          <span className="block text-base font-mono font-semibold text-white mt-1 tabular-nums">{snippetsCount} 条</span>
        </div>
        <div className="p-3 rounded-xl glass-subcard">
          <span className="block text-[11px] text-zinc-400">账号人设</span>
          <span className="block text-base font-mono font-semibold text-white mt-1 tabular-nums">{profilesCount} 个</span>
        </div>
        <div className="p-3 rounded-xl glass-subcard">
          <span className="block text-[11px] text-zinc-400">收藏选题</span>
          <span className="block text-base font-mono font-semibold text-white mt-1 tabular-nums">{savedTopicsCount} 条</span>
        </div>
      </div>

      {/* 同步与备份 */}
      <div className="space-y-2.5">
        <span className="block text-xs font-medium text-zinc-300">同步与迁移（不含 API 密钥与公众号密钥）</span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={syncing !== null}
            onClick={handleServerSave}
            className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs text-zinc-100 disabled:opacity-50"
          >
            <CloudUpload className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
            <span>{syncing === 'save' ? '同步中…' : '同步到本地库'}</span>
          </button>
          <button
            type="button"
            disabled={syncing !== null}
            onClick={handleServerLoad}
            className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs text-zinc-100 disabled:opacity-50"
          >
            <CloudDownload className="w-3.5 h-3.5 text-zinc-300" strokeWidth={1.75} />
            <span>{syncing === 'load' ? '恢复中…' : '从本地库恢复'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="studio-focus micro-press glass-subcard hover:bg-white/[0.08] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs text-zinc-300 hover:text-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>导出 JSON 备份</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="studio-focus micro-press glass-subcard hover:bg-white/[0.08] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs text-zinc-300 hover:text-white transition-colors"
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>导入 JSON 备份</span>
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportJson}
          className="hidden"
        />
      </div>

      {/* 维护操作 */}
      <div className="pt-4 hairline-t flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-zinc-400">本地清理</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetChecklist}
            className="studio-focus px-3 py-1.5 rounded-xl glass-btn text-xs text-zinc-300 hover:text-white"
          >
            重置发布清单
          </button>
          <button
            type="button"
            disabled={historyCount === 0}
            onClick={clearHistory}
            className="studio-focus px-3 py-1.5 rounded-xl text-xs text-red-200 bg-red-500/12 hover:bg-red-500/20 border border-red-400/25 disabled:opacity-40 transition-colors"
          >
            清空历史稿件
          </button>
        </div>
      </div>
    </div>
  );
}
