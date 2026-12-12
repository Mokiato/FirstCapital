// src/game/selectors.ts
// Селекторы поверх рантайм-состояния. GDD v2.0: 1 ход = 1 месяц,
// посекундных единиц, города, сделки и праздников нет.

import { TRANSPORT } from '../data/transport';
import { COMPANY_BY_ID } from '../data/companies';
import { OFFICE_COMPANIES_BY_ID } from '../data/officeCompanies';
import type { MarketCompany, CompetitorRuntime } from './domain/types';
import type { GameState } from './store';

export interface SelectorState {
  /** Рантайм-состояние бизнесов (BusinessRuntime). */
  businesses: import('./domain/types').BusinessRuntime[];
  ownedProperty: string[];
  ownedTransport: string[];
  /** [Задача 2] Прогресс по профессиям — для уровня игрока. */
  careerProgress?: Record<string, import('./domain/types').CareerProgress>;
}

/** Репутация от купленного транспорта (влияет на конкурентный спрос). */
export function getTransportReputation(state: SelectorState): number {
  return state.ownedTransport.reduce((acc, id) => {
    const def = TRANSPORT.find((t) => t.id === id);
    return acc + (def ? def.reputation : 0);
  }, 0);
}

export function getReputation(state: SelectorState): number {
  return Math.round(getTransportReputation(state));
}

export function getCompanyLevel(state: SelectorState): number {
  const businessLevels = (state.businesses ?? []).reduce(
    (acc, b) => acc + (b.level ?? 1),
    0,
  );
  const level =
    Math.floor(businessLevels / 5) +
    state.ownedProperty.length +
    state.ownedTransport.length;
  return Math.max(1, Math.min(100, level));
}

// ─── Рейтинг ──────────────────────────────────────────────────────────────

/** Капитал NPC-компании: оценка по размеру + доля рынка. */
export function getNpcCapital(company: MarketCompany): number {
  const def = COMPANY_BY_ID[company.id];
  const baseValuation =
    def?.size === 'large' ? 500_000_000 : 100_000_000;
  return baseValuation + company.marketShare * 2_000_000_000;
}

export interface RatingRow {
  rank: number;
  companyId: string;
  companyName: string;
  sectorId: string;
  capital: number;
  isPlayer: boolean;
}

/** Собрать рейтинг: игрок + топ-N NPC по капиталу. */
export function getCompanyRating(
  companies: MarketCompany[],
  playerCapital: number,
  playerCompanyName: string,
  limit = 30,
): RatingRow[] {
  const rows: Omit<RatingRow, 'rank'>[] = companies.map((c) => ({
    companyId: c.id,
    companyName: c.name,
    sectorId: c.sectorId,
    capital: getNpcCapital(c),
    isPlayer: false,
  }));

  rows.push({
    companyId: 'player',
    companyName: playerCompanyName,
    sectorId: 'player',
    capital: playerCapital,
    isPlayer: true,
  });

  rows.sort((a, b) => b.capital - a.capital);

  return rows.slice(0, limit + 1).map((r, i) => ({ ...r, rank: i + 1 }));
}

/** Оценить давление конкурентов по секторам (для UI-индикатора). */
export function getCompetitorPressure(
  competitors: CompetitorRuntime[],
  sectors: string[],
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const sector of sectors) {
    const rivals = competitors.filter((c) => c.sectorId === sector);
    if (rivals.length === 0) {
      out[sector] = 0;
    } else {
      const avgAggression =
        rivals.reduce((sum, c) => sum + c.aggressiveness, 0) / rivals.length;
      out[sector] = Math.round(avgAggression * 100);
    }
  }
  return out;
}

// ─── Бонусы офисных компаний ──────────────────────────────────────────────

export type OfficeBonuses = {
  constructionDiscount: number;
  itRevenue: number;
  taxReduction: number;
  hireQuality: number;
  turnoverReduction: number;      // [§12.1] −% текучки кадров (HR-бюро)
  hiringCostReduction: number;    // [§12.1] −% стоимости найма (HR-бюро)
  fineReduction: number;
  purchaseDiscount: number;
  contractBonus: number;
  breakdownReduction: number;
  entertainmentRevenue: number;
  insuranceDiscount: number;
  demandBonus: number;
};

/**
 * Собирает бонусы от всех активных офисных компаний.
 * Одинаковые бонусы НЕ суммируются — берётся максимум.
 */
// [§12.2] Правила суммирования бонусов:
//   contractBonus, purchaseDiscount, constructionDiscount — аддитивно (с капом);
//   taxReduction, fineReduction — мультипликативно (1−a)(1−b)…;
//   остальные — max (не суммируются, чтобы не получить >100%).
//
// Капы §12.2:
//   purchaseDiscount     ≤ 20%  (на цену NPC)
//   taxReduction         ≤ 45%  (после мультипликативного перемножения)
//   fineReduction        ≤ 50%  (после мультипликативного перемножения)
//   constructionDiscount ≤ 25%  (денежно-монтажная часть CAPEX)
export function getOfficeBonuses(state: GameState): OfficeBonuses {
  const result: OfficeBonuses = {
    constructionDiscount: 0, itRevenue: 0, taxReduction: 0, hireQuality: 0,
    turnoverReduction: 0, hiringCostReduction: 0,
    fineReduction: 0, purchaseDiscount: 0, contractBonus: 0, breakdownReduction: 0,
    entertainmentRevenue: 0, insuranceDiscount: 0, demandBonus: 0,
  };

  let purchaseSum = 0;
  let constructionSum = 0;
  let contractSum = 0;
  let taxProduct = 1;
  let fineProduct = 1;

  for (const ent of state.enterprises ?? []) {
    if (ent.type !== 'office' || ent.status !== 'operating') continue;
    const def = OFFICE_COMPANIES_BY_ID[ent.defId];
    if (!def) continue;
    for (const b of def.bonuses) {
      switch (b.kind) {
        case 'contractBonus':
          contractSum += b.value;
          break;
        case 'purchaseDiscount':
          purchaseSum += b.value;
          break;
        case 'constructionDiscount':
          constructionSum += b.value;
          break;
        case 'taxReduction':
          taxProduct *= (1 - b.value);
          break;
        case 'fineReduction':
          fineProduct *= (1 - b.value);
          break;
        default:
          // max для hireQuality, turnoverReduction, hiringCostReduction,
          // itRevenue, entertainmentRevenue, insuranceDiscount,
          // breakdownReduction, demandBonus.
          result[b.kind] = Math.max(result[b.kind], b.value);
      }
    }
  }

  // Аддитивные с капом
  result.contractBonus = Math.min(0.50, contractSum);           // §12.2: +15% (Юр.бюро + Лаб.)
  result.purchaseDiscount = Math.min(0.20, purchaseSum);        // §12.2: кап ≤20%
  result.constructionDiscount = Math.min(0.25, constructionSum); // §12.2: кап ≤25%

  // Мультипликативные с капом
  result.taxReduction = Math.min(0.45, 1 - taxProduct);         // §12.2: кап ≤45%
  result.fineReduction = Math.min(0.50, 1 - fineProduct);       // §12.2: кап ≤50%

  return result;
}
/**
 * [Задача 2] Уровень игрока — растёт от опыта во всех профессиях.
 * playerLevel = floor(totalExperience / 100) + 1
 * totalExperience = сумма experience по всем careerProgress.
 *
 * На старте: 0 опыта → уровень 1.
 * 100 опыта (10 кликов «Работать» в одной профессии) → уровень 2.
 */
export function getPlayerLevel(state: SelectorState): number {
  const totalExp = Object.values(state.careerProgress ?? {}).reduce(
    (sum, prog) => sum + (prog.experience ?? 0),
    0,
  );
  return Math.floor(totalExp / 100) + 1;
}

/**
 * [Задача 3] Прогресс до следующего уровня игрока.
 * Возвращает { level, current, next, percent } для прогресс-бара в TopBar.
 */
export function getPlayerLevelProgress(state: SelectorState): {
  level: number;
  current: number;
  next: number;
  percent: number;
} {
  const totalExp = Object.values(state.careerProgress ?? {}).reduce(
    (sum, prog) => sum + (prog.experience ?? 0),
    0,
  );
  const level = Math.floor(totalExp / 100) + 1;
  const current = totalExp % 100;
  const next = 100;
  return {
    level,
    current,
    next,
    percent: next > 0 ? (current / next) * 100 : 0,
  };
}