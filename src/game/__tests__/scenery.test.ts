import { CELL, cellScenery, sceneryInView } from '../scenery';

describe('scenery', () => {
  it('is the same every time for the same spot', () => {
    expect(sceneryInView(-500, -900, 500, 900)).toEqual(sceneryInView(-500, -900, 500, 900));
  });

  it('keeps the starting cell clear', () => {
    expect(cellScenery(0, 0)).toEqual({});
  });

  it('places each prop inside its own cell', () => {
    for (let i = -20; i <= 20; i++)
      for (let j = -20; j <= 20; j++) {
        const { prop, decal } = cellScenery(i, j);
        for (const p of [prop, decal]) {
          if (!p) continue;
          expect(Math.floor(p.x / CELL)).toBe(i);
          expect(Math.floor(p.y / CELL)).toBe(j);
        }
      }
  });

  it('uses every prop and decal, with about half the cells empty of props', () => {
    const kinds = new Set<string>();
    let props = 0;
    const n = 60;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const c = cellScenery(i + 1, j);
        if (c.prop) {
          props++;
          kinds.add(c.prop.kind);
        }
        if (c.decal) kinds.add(c.decal.kind);
      }
    expect(kinds).toEqual(new Set(['tree', 'mushrooms', 'bush', 'crystals', 'log', 'boulder', 'arch', 'runeStone', 'pot', 'stones', 'darkness']));
    expect(props / (n * n)).toBeGreaterThan(0.4);
    expect(props / (n * n)).toBeLessThan(0.6);
  });

  it('sorts props back to front and stays small for a phone screen', () => {
    // Check many camera spots on a 430 x 932 screen.
    let most = 0;
    for (let k = 0; k < 200; k++) {
      const x = k * 173 - 17000;
      const y = k * 311 - 31000;
      const { props, decals } = sceneryInView(x, y, x + 430, y + 932);
      for (let n = 1; n < props.length; n++) expect(props[n].y).toBeGreaterThanOrEqual(props[n - 1].y);
      most = Math.max(most, props.length + decals.length);
    }
    expect(most).toBeLessThanOrEqual(30);
  });
});
