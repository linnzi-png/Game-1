import { clipMs, fuzzyPose } from '../clips';
import { FUZZY } from '../fuzzyAnim';
import { hurt, newRun, type RunState, step, swapLead } from '../sim';

function quietRun(): RunState {
  const s = newRun(7);
  s.spawnTimer = 1e9;
  return s;
}

const clipName = (p: ReturnType<typeof fuzzyPose>) => Object.keys(FUZZY.clips).find((k) => FUZZY.clips[k] === p.clip);

test('every clip from the pack is in the game, with the pack frame counts', () => {
  const frames = Object.fromEntries(Object.entries(FUZZY.clips).map(([k, c]) => [k, c.ms.length]));
  expect(frames).toEqual({ idle: 6, run: 8, bounce: 6, jump: 6, attack: 5, hurt: 4, defeat: 6, celebration: 6, worried: 1 });
});

test('Fuzzy Sprite idles, and runs while the lantern moves', () => {
  const s = quietRun();
  step(s, 0.5);
  expect(clipName(fuzzyPose(s, false, 0))).toBe('idle');
  expect(clipName(fuzzyPose(s, true, 0))).toBe('run');
});

test('Fuzzy Sprite looks worried when the light is low', () => {
  const s = quietRun();
  s.lantern.light = s.lantern.maxLight * 0.3;
  expect(clipName(fuzzyPose(s, false, 0))).toBe('worried');
  expect(clipName(fuzzyPose(s, true, 0))).toBe('run');
});

test('Fuzzy Sprite flinches when the lantern is hit, then goes back to idle', () => {
  const s = quietRun();
  step(s, 1);
  hurt(s, 5);
  expect(clipName(fuzzyPose(s, true, 0))).toBe('hurt');
  step(s, clipMs(FUZZY.clips.hurt) / 1000 + 0.05);
  expect(clipName(fuzzyPose(s, false, 0))).toBe('idle');
});

test('Fuzzy Sprite hops when the flames swap', () => {
  const s = quietRun();
  s.flames = ['red', 'blue'];
  step(s, 1);
  expect(swapLead(s)).toBe(true);
  expect(clipName(fuzzyPose(s, false, 0))).toBe('jump');
  step(s, clipMs(FUZZY.clips.jump) / 1000 + 0.05);
  expect(clipName(fuzzyPose(s, false, 0))).toBe('idle');
});

test('Fuzzy Sprite celebrates a level-up and dawn, and fades away when the lantern goes out', () => {
  const s = quietRun();
  s.status = 'choosing';
  expect(clipName(fuzzyPose(s, false, 300))).toBe('celebration');
  s.status = 'won';
  expect(clipName(fuzzyPose(s, false, 300))).toBe('celebration');
  s.status = 'lost';
  const start = fuzzyPose(s, false, 0);
  expect(clipName(start)).toBe('defeat');
  expect(start.frame).toBe(0);
  // The defeat clip plays once and holds its last (faded) frame.
  expect(fuzzyPose(s, false, 60_000).frame).toBe(FUZZY.clips.defeat.ms.length - 1);
});

test('the frame box is even around the pivot so a mirrored run lines up', () => {
  expect(Math.abs(FUZZY.w / 2 - FUZZY.rx)).toBeLessThanOrEqual(3);
});
