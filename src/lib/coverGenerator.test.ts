import { describe, expect, it } from 'vitest';
import { wrapCoverLines } from './coverGenerator';

describe('coverGenerator helpers', () => {
  it('wraps long CJK titles into at most two clean lines with ellipsis', () => {
    const lines = wrapCoverLines('猫咪不爱喝水怎么办？泌尿道闭塞预警与五个实操骗水技巧全拆解', 14, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
  });

  it('keeps short titles on a single line and provides fallback for empty text', () => {
    expect(wrapCoverLines('科学养猫指南', 14, 2)).toEqual(['科学养猫指南']);
    expect(wrapCoverLines('   ', 14, 2)).toEqual(['猫宠精选推文']);
  });
});
