export const STORAGE_KEYS = {
  API: 'cat_wechat_studio_api_v2',
  CHECKLIST: 'cat_wechat_studio_checklist_v2',
  ACCOUNT: 'cat_wechat_studio_account_v2',
  THEME: 'cat_wechat_studio_theme_v2',
  DRAFT: 'cat_wechat_studio_draft_v2',
  HISTORY: 'cat_wechat_studio_history_v2',
  PROFILES: 'cat_wechat_studio_profiles_v2',
  ACTIVE_PROFILE: 'cat_wechat_studio_active_profile_v2',
  SAVED_TOPICS: 'cat_wechat_studio_saved_topics_v2',
  LAYOUT: 'cat_wechat_studio_layout_v2',
  WECHAT_CREDS: 'cat_wechat_studio_mp_creds_v2',
  PLATFORM: 'cat_wechat_studio_platform_v2',
  SCHEDULE: 'cat_wechat_studio_schedule_v2',
  PLATFORM_TONES: 'cat_wechat_studio_platform_tones_v2',
  USAGE: 'cat_wechat_studio_usage_v2',
  AUDIT_RULES: 'cat_wechat_studio_audit_rules_v2',
  SNIPPETS: 'cat_wechat_studio_snippets_v2',
  CAT_PROFILES: 'cat_wechat_studio_cat_profiles_v2',
  ACTIVE_CAT: 'cat_wechat_studio_active_cat_v2',
  DOUYIN_CARD: 'cat_wechat_studio_douyin_card_v2',
  STYLE_SAMPLES: 'cat_wechat_studio_style_samples_v2',
  ACTIVE_STYLE_SAMPLE: 'cat_wechat_studio_active_style_sample_v2',
  WECHAT_PUSH_LOG: 'cat_wechat_studio_push_log_v2',
  USAGE_BUDGET: 'cat_wechat_studio_usage_budget_v2',
} as const;

export function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStorage<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
