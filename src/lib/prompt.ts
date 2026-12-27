import { TONE_META } from '../constants';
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

  return `你是一位资深猫宠垂类全平台内容主编。请围绕以下参数，为我创作一篇可直接发布在【${spec.name}】的内容全案：

【目标平台】：${spec.name}（${spec.workflowSummary}）
【核心选题】：${topic}
【目标调性】：${toneDesc}
【切入角度】：${angle}
【目标字数】：${params.wordCount}字左右

请严格按以下结构输出：
1. **3个备选标题**（适配${spec.name}，单条不超过${spec.titleMaxLen}字）
2. **核心导读/摘要**（40-60字）
3. **正文内容**（${spec.promptGuidance}）
4. **3组AI配图提示词**（英文Prompt，严格对应比例：${slotDesc}）`;
}
