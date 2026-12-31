import { TONE_META } from '../constants';
import { getNarrativeArcMeta } from './narrativeArcs';
import { DEFAULT_PLATFORM, getPlatformSpec, type PlatformId } from './platforms';
import type { GenerateParams } from '../types';

export function buildSystemPrompt(platformId: PlatformId = DEFAULT_PLATFORM): string {
  const spec = getPlatformSpec(platformId);
  const slotJson = spec.imageSlots
    .map((slot) => `    {"label": "${slot.label}", "text": "英文prompt (${slot.styleHint})"}`)
    .join(',\n');

  return `你是猫宠垂类跨平台内容主编，当前目标平台为【${spec.name}】。请严格返回合法 JSON 对象（不要用 Markdown 代码块包裹，不要输出 JSON 以外的任何文字），格式如下：
{
  "titles": ["标题1", "标题2", "标题3"],
  "summary": "40-60字核心导读或摘要",
  "article": "适配【${spec.name}】风格的完整 Markdown 正文，段落之间用空行分隔",
  "imagePrompts": [
${slotJson}
  ]
}
平台与写作要求：
- ${spec.promptGuidance}
- 标题控制在 ${spec.titleMaxLen} 字以内，前 13 个字必须出现核心痛点或情绪词，禁止使用“最”“第一”“国家级”等广告法极限词。
- 手机阅读友好：每段不超过 4 行，重点句加粗。
- 去 AI 味表达：禁止高频过渡词（其实、不仅如此、综上所述、值得注意的是、换句话说、总而言之、双向奔赴），长短句混排，多用第一人称具体养猫细节，避免通篇对称模板列表。
- 涉及用药、剂量与诊断时提醒读者咨询执业兽医，不编造具体数据来源。`;
}

export const SYSTEM_PROMPT = buildSystemPrompt(DEFAULT_PLATFORM);

export function buildMasterPrompt(params: GenerateParams): string {
  const spec = getPlatformSpec(params.platform);
  const meta = TONE_META[params.tone];
  const angle = params.angle.trim() || meta.defaultAngle;
  const topic = params.topic.trim() || '猫咪日常科学养护';
  const slotDesc = spec.imageSlots.map((s) => `${s.label}（${s.aspectRatio}）`).join('、');

  const toneDesc = params.toneLabel ? `${params.toneLabel}（${meta.name}）` : meta.name;
  const cat = params.catProfile;
  const coCats = (params.coCats || []).filter((c) => c.id !== cat?.id);
  const catLine = cat
    ? `\n【出镜主角猫咪】：${cat.name}（${cat.breed}，${cat.age}，性格：${cat.personality}；请自然融入真实第一人称养猫细节，配图提示词请保持主角外观：${cat.visualPrompt}）`
    : '';
  const coCatLine =
    cat && coCats.length > 0
      ? `\n【多猫家庭同台剧场】：同屋搭档猫咪为 ${coCats
          .map((c) => `「${c.name}」（${c.breed}，${c.age}，性格：${c.personality}，外观：${c.visualPrompt}）`)
          .join('、')}；请在正文中自然写出多猫争宠、老带新或性格反差对手戏，首张配图提示词请体现双猫/多猫同框互动。`
      : '';
  const arcMeta = getNarrativeArcMeta(params.narrativeArc);
  const arcLine = arcMeta.promptDirective ? `\n${arcMeta.promptDirective}` : '';
  const formulaLine = params.winningFormulaNote?.trim()
    ? `\n【个人账号历史爆款基因参考】：${params.winningFormulaNote.trim()}`
    : '';
  const styleLine = params.styleSample
    ? `\n【个人真实文风参考（严格模仿该样本的口语节奏、断句习惯与真实口癖，禁止 AI 腔）】：\n"""\n${params.styleSample.excerpt.slice(0, 420)}\n"""`
    : '';
  const ad = params.sponsoredBrief;
  const sponsorLine =
    ad?.enabled && ad.brand.trim()
      ? `\n【商单自然植入要求】：合作品牌/产品「${ad.brand.trim()}」；核心卖点：${ad.sellingPoints.trim() || '结合真实养猫痛点自然带出'}；${ad.cta?.trim() ? `引导动作：${ad.cta.trim()}；` : ''}要求以真实使用场景切入、客观克制不生硬，严禁使用“全网第一”“100%根治”等广告法极限词。`
      : '';

  return `你是一位资深猫宠垂类全平台内容主编。请围绕以下参数，为我创作一篇可直接发布在【${spec.name}】的内容全案：

【目标平台】：${spec.name}（${spec.workflowSummary}）
【核心选题】：${topic}
【目标调性】：${toneDesc}
【切入角度】：${angle}
【目标字数】：${params.wordCount}字左右${catLine}${coCatLine}${arcLine}${formulaLine}${styleLine}${sponsorLine}

请严格按以下结构输出：
1. **3个备选标题**（适配${spec.name}，单条不超过${spec.titleMaxLen}字）
2. **核心导读/摘要**（40-60字）
3. **正文内容**（${spec.promptGuidance}）
4. **3组AI配图提示词**（英文Prompt，严格对应比例：${slotDesc}）`;
}

const GENERIC_CAT_SUBJECT_RE =
  /\b(?:a|an)\s+(?:(?:healthy|curious|dramatic|grumpy|small|charismatic|cute|fluffy|playful)\s+)?(?:(?:British Shorthair|orange tabby|ginger|tuxedo|orange|tabby|domestic)\s+)*cat\b/gi;

/** 将配图提示词中的泛指猫咪描述精准替换为主角猫咪外观特征，避免出现“橘猫+布偶猫”冲突 */
export function applyCatVisualToPrompt(basePrompt: string, visualPrompt?: string): string {
  const cleanVisual = (visualPrompt || '').trim();
  if (!cleanVisual) return basePrompt;
  if (basePrompt.toLowerCase().includes(cleanVisual.toLowerCase().slice(0, 14))) {
    return basePrompt;
  }
  const replaced = basePrompt.replace(GENERIC_CAT_SUBJECT_RE, cleanVisual);
  if (replaced !== basePrompt) {
    return replaced;
  }
  return `${basePrompt}, featuring ${cleanVisual}`;
}
