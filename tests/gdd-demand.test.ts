import { describe, it, expect } from 'vitest';
import { RESOURCES } from '../src/data/resources';
import { getNpcMonthlyDemand, getRemainingNpcDemand } from '../src/game/economy/npcDemand';

describe('GDD 6.2 — B2B-пул отделён от B2C', () => {
  it('getNpcMonthlyDemand = npcB2BDemand для всех 46 ресурсов (без примеси B2C)', () => {
    const errs: string[] = [];
    for (const r of RESOURCES) {
      const got = getNpcMonthlyDemand(r.id);
      if (got !== r.npcB2BDemand) errs.push(`${r.id}: code=${got} gdd=${r.npcB2BDemand}`);
    }
    expect(errs).toEqual([]);
  });
  it('ресурсы с B2C-спросом не получают его в оптовый пул', () => {
    expect(getNpcMonthlyDemand('milk')).toBe(5000);          // не 5500
    expect(getNpcMonthlyDemand('roasted_coffee')).toBe(300); // не 450
    expect(getNpcMonthlyDemand('electronics')).toBe(150);    // не 230
    expect(getNpcMonthlyDemand('food')).toBe(5000);          // не 7000
  });
  it('неизвестный ресурс -> 0', () => {
    expect(getNpcMonthlyDemand('no_such_resource')).toBe(0);
  });
  it('getRemainingNpcDemand вычитает проданное и не уходит в минус', () => {
    expect(getRemainingNpcDemand({ milk: 1000 }, 'milk')).toBe(4000);
    expect(getRemainingNpcDemand({ milk: 999999 }, 'milk')).toBe(0);
    expect(getRemainingNpcDemand(undefined, 'milk')).toBe(5000);
  });
});
