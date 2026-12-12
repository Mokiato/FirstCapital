import { describe, it, expect } from 'vitest';
import { buildMarketCompanies } from '../src/game/market/build';
import { tickMarket, applySpeculativeMonthShock } from '../src/game/market/marketEngine';
import { COMPANIES } from '../src/data/companies';
import type { MarketCompany } from '../src/game/domain/types';

const GROWTH: Record<string, number> = { stable: 0.02, moderate: 0.05, volatile: 0.10, speculative: 0.15 };

function co(over: Partial<MarketCompany> = {}): MarketCompany {
  return {
    id: 'test', name: 'Test', sectorId: 's',
    price: '100', basePrice: '100',
    history: [{ minuteIndex: 0, monthIndex: 0, price: '100' }],
    lastChangePct: 0, volatility: 'speculative',
    annualGrowth: 0.15, annualDividendYield: 0,
    monthlyRevenue: '0', monthlyProfit: '0', debt: '0',
    reputation: 65, marketShare: 0.05,
    competitorEligible: false, isActiveCompetitor: false,
    ...over,
  };
}

describe('GDD 11 — рынок: basePrice и рост', () => {
  it('build задаёт basePrice = каталожной цене для всех компаний', () => {
    const built = buildMarketCompanies();
    expect(built.length).toBe(COMPANIES.length);
    for (const b of built) {
      const cat = COMPANIES.find(c => c.id === b.id)!;
      expect(b.basePrice, b.id).toBe(String(cat.basePrice));
    }
  });
  it('annualGrowth по поведению = 0.02/0.05/0.10/0.15', () => {
    for (const b of buildMarketCompanies()) {
      expect(b.annualGrowth, `${b.id}/${b.volatility}`).toBe(GROWTH[b.volatility]);
    }
  });
});

describe('GDD 11 — клэмп цены [base x0.1 … base x100]', () => {
  it('не выше base x100', () => {
    const [next] = tickMarket([co({ price: '20000', basePrice: '100' })],
      { minuteIndex: 1, monthIndex: 1, random: () => 0.5 });
    expect(Number(next.price)).toBeLessThanOrEqual(10000);
  });
  it('не ниже base x0.1', () => {
    const [next] = tickMarket([co({ price: '1', basePrice: '100' })],
      { minuteIndex: 1, monthIndex: 1, random: () => 0.5 });
    expect(Number(next.price)).toBeGreaterThanOrEqual(10);
  });
});

describe('GDD 11 — спекулятивный шок 2x/0.5', () => {
  it('верхний шок x2, pct 100', () => {
    const next = applySpeculativeMonthShock(co({ price: '100' }), () => 0.001);
    expect(Number(next.price)).toBe(200);
    expect(next.lastChangePct).toBe(100);
  });
  it('нижний шок x0.5, pct -50', () => {
    const next = applySpeculativeMonthShock(co({ price: '100' }), () => 0.999);
    expect(Number(next.price)).toBe(50);
    expect(next.lastChangePct).toBe(-50);
  });
  it('не-спекулятивная не шокуется', () => {
    const next = applySpeculativeMonthShock(co({ volatility: 'stable', price: '100' }), () => 0.001);
    expect(next.price).toBe('100');
  });
});
