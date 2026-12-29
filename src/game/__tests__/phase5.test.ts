import { clipMs, enemyPose, flamePose, frameAt, lanternPose } from '../clips';
import { ACHIEVEMENTS, newProfile, parseProfile, recordRun } from '../progress';
import {
  type CardId,
  chooseCard,
  critChance,
  flamePositions,
  hurt,
  LIGHT_ESSENCE_HEAL,
  makeEnemy,
  newRun,
  openChest,
  OWL_SWOOP_EVERY,
  OWL_TELEGRAPH,
  redDamage,
  type RunState,
  SHIELD_RECHARGE,
  shieldUp,
  step,
} from '../sim';
import { musicFor, throttle } from '../soundPlan';

function quietRun(seed = 7): RunState {
  const s = newRun(seed);
  s.spawnTimer = 1e9;
  return s;
}

function take(s: RunState, card: CardId) {
  s.status = 'choosing';
  s.choices = [card];
  chooseCard(s, card);
}

/** Steps without the lantern moving; returns the run. */
function run(s: RunState, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) step(s, 1 / 60);
  return s;
}

describe('Protective Shield', () => {
  it('takes one hit, then needs to recharge', () => {
    const s = quietRun();
    take(s, 'shield');
    expect(shieldUp(s)).toBe(true);
    hurt(s, 20);
    expect(s.lantern.light).toBe(s.lantern.maxLight);
    expect(s.sounds).toContain('shieldBlock');
    expect(shieldUp(s)).toBe(false);
    hurt(s, 20);
    expect(s.lantern.light).toBe(s.lantern.maxLight - 20);
    expect(s.sounds).toContain('lanternDamage');
    s.time += SHIELD_RECHARGE;
    expect(shieldUp(s)).toBe(true);
  });
});

describe('Frost Trap', () => {
  it('leaves a freezing ring that freezes shadows walking in', () => {
    const s = quietRun();
    take(s, 'frostTrap');
    run(s, 1.1);
    expect(s.traps).toHaveLength(1);
    const wisp = makeEnemy(s, 'wisp', s.lantern.x + 60, s.lantern.y);
    s.enemies.push(wisp);
    step(s, 1 / 60);
    expect(wisp.frozen).toBeGreaterThan(0);
    expect(s.tally.freezes).toBe(1);
  });
});

describe('Critical Burst', () => {
  it('starts at a 15% chance and can double a hit', () => {
    const s = quietRun();
    expect(critChance(s)).toBe(0);
    take(s, 'critical');
    expect(critChance(s)).toBeCloseTo(0.15);
    s.cards.critical = 40; // certain, for the test
    const f = flamePositions(s).find((p) => p.kind === 'red')!;
    const wisp = makeEnemy(s, 'wisp', f.x, f.y);
    wisp.hp = wisp.maxHp = 1000;
    s.enemies.push(wisp);
    const dmg = redDamage(s);
    step(s, 1 / 60);
    expect(1000 - wisp.hp).toBeCloseTo(dmg * 2);
    expect(s.bursts.some((b) => b.kind === 'crit')).toBe(true);
  });
});

describe('Light Essence', () => {
  it('restores 15% of the lantern when collected', () => {
    const s = quietRun();
    s.lantern.light = 20;
    s.essences.push({ id: s.nextId++, x: s.lantern.x + 5, y: s.lantern.y });
    step(s, 1 / 60);
    expect(s.lantern.light).toBeCloseTo(20 + s.lantern.maxLight * LIGHT_ESSENCE_HEAL, 0);
    expect(s.healedAt).toBeGreaterThanOrEqual(0);
    expect(s.sounds).toContain('lanternRestore');
    expect(s.pickups.some((p) => p.kind === 'essence')).toBe(true);
    expect(lanternPose(s)).not.toBeNull();
  });

  it('comes out of common chests', () => {
    let found = false;
    for (let seed = 1; seed < 30 && !found; seed++) {
      const s = quietRun(seed);
      if (openChest(s, 'common', { x: 300, y: 0 }) === '2 Light Essences') {
        expect(s.essences).toHaveLength(2);
        found = true;
      }
    }
    expect(found).toBe(true);
  });
});

describe('Hollow Owl', () => {
  it('rears up to warn before it dives', () => {
    const s = quietRun();
    const owl = makeEnemy(s, 'owl', s.lantern.x + 300, s.lantern.y);
    s.enemies.push(owl);
    run(s, OWL_SWOOP_EVERY + 0.05);
    expect(owl.mode).toBe('telegraph');
    expect(s.sounds).toContain('shadowCast');
    const pose = enemyPose(s, owl);
    expect(pose.clip).toBe(pose.rig.clips.specialAttack);
    run(s, OWL_TELEGRAPH);
    expect(owl.mode).toBe('swoop');
  });
});

describe('animation clips', () => {
  const clip = { sheet: 0, ms: [100, 100, 200], loop: true };
  it('pick frames by time, wrapping only looping clips', () => {
    expect(clipMs(clip)).toBe(400);
    expect(frameAt(clip, 0)).toBe(0);
    expect(frameAt(clip, 150)).toBe(1);
    expect(frameAt(clip, 399)).toBe(2);
    expect(frameAt(clip, 450)).toBe(0);
    expect(frameAt(clip, 450, false)).toBe(2);
  });

  it('show spawning, getting hit and being frozen', () => {
    const s = quietRun();
    const wisp = makeEnemy(s, 'wisp', s.lantern.x + 400, s.lantern.y);
    expect(enemyPose(s, wisp).clip).toBe(enemyPose(s, wisp).rig.clips.spawn);
    wisp.age = 5;
    expect(enemyPose(s, wisp).clip).toBe(enemyPose(s, wisp).rig.clips.move);
    s.time = 10;
    wisp.hitAt = 9.9;
    expect(enemyPose(s, wisp).clip).toBe(enemyPose(s, wisp).rig.clips.hit);
    wisp.frozen = 1;
    expect(enemyPose(s, wisp)).toMatchObject({ frame: 0, clip: enemyPose(s, wisp).rig.clips.move });
  });

  it('swing a flame when it hits', () => {
    const s = quietRun();
    s.time = 3;
    expect(flamePose(s, 'red').clip).toBe(flamePose(s, 'red').rig.clips.idleMotion);
    s.flameHitAt.red = 2.9;
    expect(flamePose(s, 'red').clip).toBe(flamePose(s, 'red').rig.clips.attack);
  });
});

describe('music', () => {
  it('follows the biomes and the bosses', () => {
    const s = quietRun();
    expect(musicFor(s)).toBe('woodland');
    s.time = 200;
    expect(musicFor(s)).toBe('combat');
    s.enemies.push(makeEnemy(s, 'owl', 0, 0));
    expect(musicFor(s)).toBe('boss');
    s.enemies = [];
    s.time = 460;
    expect(musicFor(s)).toBe('boss');
  });

  it('keeps busy sounds from piling up', () => {
    const last = {};
    expect(throttle(['fireCast', 'fireCast', 'chestOpen'], 1, last)).toEqual(['fireCast', 'chestOpen']);
    expect(throttle(['fireCast', 'chestOpen'], 1.02, last)).toEqual(['chestOpen']);
    expect(throttle(['fireCast'], 1.2, last)).toEqual(['fireCast']);
  });
});

describe('achievements and lifetime statistics', () => {
  function finished(): RunState {
    const s = quietRun();
    s.status = 'won';
    s.time = 600;
    s.kills = 300;
    s.embersCollected = 520;
    s.tally = { freezes: 100, steamBlasts: 3, owlsBeaten: 1, longNightBeaten: 0, chestsOpened: 4 };
    return s;
  }

  it('unlock once, from what happened in a run', () => {
    const first = recordRun(newProfile(), finished(), 1000);
    expect(first.unlocked).toEqual(['firstLight', 'emberMaster', 'frostMaster', 'owlVictory']);
    expect(first.profile.unlocked.firstLight).toBe(1000);
    const again = recordRun(first.profile, finished(), 2000);
    expect(again.unlocked).toEqual([]);
    expect(again.profile.unlocked.firstLight).toBe(1000);
    expect(again.profile.stats).toMatchObject({ runs: 2, dawns: 2, bestTime: 600, totalTime: 1200, kills: 600, embers: 1040, owlsBeaten: 2, chestsOpened: 8 });
  });

  it('need 25 Steam Blasts and The Long Night for the last two', () => {
    const s = finished();
    s.tally.steamBlasts = 25;
    s.tally.longNightBeaten = 1;
    expect(recordRun(newProfile(), s, 0).unlocked).toEqual(ACHIEVEMENTS.map((a) => a.id));
  });

  it('refuse a save that is not a profile', () => {
    expect(() => parseProfile('{"hello":1}')).toThrow('not a Last Lantern');
    const p = parseProfile(JSON.stringify(newProfile()));
    expect(p.settings).toEqual({ music: true, sfx: true });
  });
});
