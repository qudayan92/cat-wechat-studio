import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Dices, RotateCcw, XCircle } from 'lucide-react';
import { getDouyinPlayTypeMeta } from '../lib/douyinCard';
import type { DouyinCardSpec } from '../types';

interface Props {
  card: DouyinCardSpec;
  accountName: string;
  coverImageUrl?: string;
}

export function DouyinCardSimulator({ card, accountName, coverImageUrl }: Props) {
  const [screen, setScreen] = useState<'face' | 'landing'>('face');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [calcWeight, setCalcWeight] = useState<number>(4.5);
  const [extraAnswers, setExtraAnswers] = useState<Record<string, number>>({});

  const meta = getDouyinPlayTypeMeta(card.playType);
  const pickedOption =
    card.cardFace.options.find((o) => o.id === pickedId) || card.cardFace.options[0];

  const handleSelectOption = (optId: string, weightKg?: number) => {
    setPickedId(optId);
    if (typeof weightKg === 'number') setCalcWeight(weightKg);
    setScreen('landing');
  };

  const handleRandomDraw = () => {
    const opts = card.cardFace.options;
    if (opts.length === 0) return;
    const randomOpt = opts[Math.floor(Math.random() * opts.length)];
    setPickedId(randomOpt.id);
    setScreen('landing');
  };

  const totalVotes =
    card.cardFace.options.reduce((sum, o) => sum + (o.votes || 100), 0) + (pickedId ? 1 : 0);

  // 计算器实时公式（落地页可微调体重）
  const foodLow = Math.round(calcWeight * 14);
  const foodHigh = Math.round(calcWeight * 17);
  const waterLow = Math.round(calcWeight * 40);
  const waterHigh = Math.round(calcWeight * 55);

  return (
    <div className="w-full h-full flex flex-col items-center gap-3 overflow-y-auto py-1">
      {/* 顶部双屏切换胶囊 */}
      <div
        className="inline-flex items-center gap-1 p-1 rounded-full glass-segmented shrink-0"
        role="tablist"
        aria-label="抖音兴趣卡双屏预览"
      >
        <button
          type="button"
          role="tab"
          aria-selected={screen === 'face'}
          onClick={() => setScreen('face')}
          className={`studio-focus px-3.5 py-1 rounded-full text-xs transition-colors ${
            screen === 'face'
              ? 'glass-thumb-active font-medium text-white'
              : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
          }`}
        >
          卡面（信息流）
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={screen === 'landing'}
          onClick={() => setScreen('landing')}
          className={`studio-focus px-3.5 py-1 rounded-full text-xs transition-colors ${
            screen === 'landing'
              ? 'glass-thumb-active font-medium text-white'
              : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
          }`}
        >
          落地页（深度体验）
        </button>
      </div>

      {/* 手机容器：真实可交互模拟 */}
      <div className="w-full max-w-[388px] rounded-[40px] wechat-phone-bezel shrink-0">
        <div className="rounded-[32px] bg-[#12141C] text-zinc-100 overflow-hidden flex flex-col min-h-[580px]">
          {/* 状态栏 */}
          <div className="px-6 pt-3 pb-2 flex items-center justify-between text-[11px] font-mono text-zinc-400 border-b border-white/[0.06]">
            <span>09:41</span>
            <span className="px-2 py-0.5 rounded-full bg-[#F08A3C]/20 text-[#FAD0AA] font-sans text-[10px] font-medium">
              {screen === 'face' ? `Feed 卡面 · ${meta.officialType}` : '兴趣卡落地页'}
            </span>
            <span>5G</span>
          </div>

          {screen === 'face' ? (
            <div className="p-5 flex-1 flex flex-col justify-between gap-4 panel-enter">
              <div className="space-y-3.5">
                {coverImageUrl ? (
                  <img
                    src={coverImageUrl}
                    alt={card.cardFace.hookTitle}
                    className="w-full h-44 object-cover rounded-2xl border border-white/[0.1]"
                  />
                ) : (
                  <div className="w-full h-32 rounded-2xl bg-gradient-to-br from-[#F08A3C]/25 via-[#241B17] to-[#171923] border border-[#F08A3C]/25 p-4 flex flex-col justify-between">
                    <span className="text-[11px] text-[#FAD0AA] font-medium">@{accountName}</span>
                    <span className="text-xs text-zinc-300">
                      可在「配图工作区」生成 9:16 视觉图，自动作为兴趣卡背景主图
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-white leading-snug">{card.cardFace.hookTitle}</h2>
                  <p className="text-xs text-zinc-400 leading-relaxed">{card.cardFace.subtitle}</p>
                </div>

                {/* 可真实点击的卡面选项 */}
                <div className="space-y-2 pt-1">
                  {card.cardFace.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption(opt.id, opt.weightKg)}
                      className="studio-focus micro-press w-full text-left px-3.5 py-3 rounded-2xl bg-white/[0.06] hover:bg-[#F08A3C]/18 border border-white/[0.1] hover:border-[#F08A3C]/50 transition-colors flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-zinc-100 leading-snug">{opt.label}</span>
                      {opt.tag && (
                        <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/18 text-[#FAD0AA] text-[10px] shrink-0">
                          {opt.tag}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {card.playType === 'fortune' && (
                  <button
                    type="button"
                    onClick={handleRandomDraw}
                    className="studio-focus micro-press glass-cta-primary w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Dices className="w-4 h-4" strokeWidth={1.8} />
                    <span>随机抽取今日猫签</span>
                  </button>
                )}
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
                <span>{card.cardFace.ctaLabel}</span>
                <span className="text-[#FAD0AA]">点击即进落地页 →</span>
              </div>
            </div>
          ) : (
            <div className="p-5 flex-1 flex flex-col justify-between gap-4 panel-enter">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setScreen('face')}
                    className="studio-focus inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
                    <span>返回卡面</span>
                  </button>
                  {card.playType === 'fortune' && (
                    <button
                      type="button"
                      onClick={handleRandomDraw}
                      className="studio-focus inline-flex items-center gap-1 text-xs text-[#FAD0AA] hover:text-white"
                    >
                      <RotateCcw className="w-3 h-3" strokeWidth={1.8} />
                      <span>再抽一签</span>
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <h2 className="text-base font-bold text-white leading-snug">{card.landingPage.heading}</h2>
                  <p className="text-xs text-zinc-400 leading-relaxed">{card.landingPage.intro}</p>
                </div>

                {/* 选中结果高亮卡 */}
                {pickedOption && (
                  <div className="p-4 rounded-2xl bg-[#F08A3C]/12 border border-[#F08A3C]/35 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#FAD0AA]">{pickedOption.resultTitle}</span>
                      {card.playType === 'challenge' &&
                        (pickedOption.isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={2} />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={2} />
                        ))}
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed">{pickedOption.resultBody}</p>
                  </div>
                )}

                {/* 投票型：实时占比进度条 */}
                {card.playType === 'vote' && (
                  <div className="space-y-2 p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                    {card.cardFace.options.map((o) => {
                      const v = (o.votes || 100) + (o.id === pickedId ? 1 : 0);
                      const pct = Math.round((v / totalVotes) * 100);
                      return (
                        <div key={o.id} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className={o.id === pickedId ? 'text-[#FAD0AA] font-medium' : 'text-zinc-300'}>
                              {o.label}
                            </span>
                            <span className="font-mono text-zinc-400 tabular-nums">{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#F08A3C] to-[#FAD0AA]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 计算器型：落地页交互式体重精算滑块 */}
                {card.playType === 'calculator' && (
                  <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">精调猫咪体重</span>
                      <span className="font-mono font-semibold text-[#FAD0AA]">{calcWeight.toFixed(1)} kg</span>
                    </div>
                    <input
                      type="range"
                      min={1.5}
                      max={10}
                      step={0.5}
                      aria-label="精调猫咪体重"
                      value={calcWeight}
                      onChange={(e) => setCalcWeight(Number(e.target.value))}
                      className="w-full accent-[#F08A3C] cursor-pointer"
                    />
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-black/30">
                        <div className="text-[10px] text-zinc-400">每日建议干粮</div>
                        <div className="text-sm font-mono font-bold text-white">
                          {foodLow}–{foodHigh} g
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-black/30">
                        <div className="text-[10px] text-zinc-400">每日建议饮水</div>
                        <div className="text-sm font-mono font-bold text-emerald-300">
                          {waterLow}–{waterHigh} ml
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 实操要点清单 */}
                {pickedOption && pickedOption.tips.length > 0 && (
                  <ul className="space-y-1.5">
                    {pickedOption.tips.map((tip, idx) => (
                      <li
                        key={idx}
                        className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-xs text-zinc-200 leading-relaxed"
                      >
                        <span className="font-mono text-[#FAD0AA] mr-1.5">{idx + 1}.</span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                )}

                {/* 挑战型：落地页进阶互动题 */}
                {card.playType === 'challenge' && card.landingPage.extraQuestions && (
                  <div className="space-y-2.5 pt-1">
                    {card.landingPage.extraQuestions.map((q) => {
                      const chosen = extraAnswers[q.id];
                      const answered = typeof chosen === 'number';
                      return (
                        <div key={q.id} className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-2">
                          <div className="text-xs font-medium text-zinc-100 leading-relaxed">{q.question}</div>
                          <div className="space-y-1">
                            {q.options.map((optText, i) => {
                              const isPicked = chosen === i;
                              const isRight = i === q.answerIdx;
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => setExtraAnswers((prev) => ({ ...prev, [q.id]: i }))}
                                  className={`studio-focus w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] border transition-colors ${
                                    answered
                                      ? isRight
                                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                                        : isPicked
                                          ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                                          : 'bg-black/20 border-white/[0.06] text-zinc-500'
                                      : 'bg-black/20 border-white/[0.08] text-zinc-200 hover:border-[#F08A3C]/45'
                                  }`}
                                >
                                  {optText}
                                </button>
                              );
                            })}
                          </div>
                          {answered && <p className="text-[11px] text-zinc-400 leading-relaxed">{q.explanation}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-3 border-t border-white/[0.06]">
                <div className="w-full py-2.5 px-3 rounded-xl glass-cta-primary text-center text-xs font-semibold">
                  {card.landingPage.followCta}
                </div>
                <p className="text-[10px] text-zinc-500 leading-relaxed">{card.landingPage.disclaimer}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
