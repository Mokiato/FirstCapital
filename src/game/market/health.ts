// src/game/market/health.ts
// [§11.1] HealthIndex компании — «здоровье» эмитента.
// Диапазон [0.35; 1.60]. Входит в формулу цены как множитель:
//   SharePrice = Base × (1+Drift)^t × HealthIndex × EventExpectationFactor
//
// Балансное решение (GDD задаёт только диапазон и контрольные точки §11.2):
//   reputation / 65                              → ~1.00 при средней репутации 65
//   − 0.20 × min(1, debt / (revenue × 6))        → штраф за долг ≥ 6 мес выручки
//   + 0.10 × min(1, profit / (revenue × 0.15))   → бонус за маржу ≥ 15%
//   + 0.10 × min(1, share / 0.15)                → бонус за долю рынка ≥ 15%
// Итог clamp в [0.35; 1.60].
//
// Контрольные точки:
//   Старт (rep=65, долг=0, маржа=10%, доля=5%)       → 1.00
//   Кризис поставщика (rep=30, долг=1 год выручки)  → ~0.46 (§11.2: 0.45–0.70)
//   Восстановление (rep=63, долг=0, доля=5%)         → ~1.03 (§11.2: → 1.05)

import type { MarketCompany } from '../domain/types';

// [§11.1] База репутации: 0.5 + rep/130.
// Контрольная точка GDD §11.2: rep=30 → 0.73 (после штрафа за долг → ~0.55, диапазон 0.45–0.70 ✅)
//                           rep=65 → 1.00 (после бонусов → ~1.10 «здоровая»)
//                           rep=90 → 1.19 (с бонусами → ~1.39, ниже капа 1.60)
const REPUTATION_BASE_OFFSET = 0.5;
const REPUTATION_BASE_DIVISOR = 130;
const DEBT_PENALTY_MAX = 0.20;
const DEBT_CRITICAL_MULTIPLE = 6;
const MARGIN_BONUS_MAX = 0.10;
const MARGIN_TARGET = 0.15;
const SHARE_BONUS_MAX = 0.10;
const SHARE_TARGET = 0.15;

const HI_MIN = 0.35;
const HI_MAX = 1.60;
// [§11.2] Порог, ниже которого для компании генерируется спасательный контракт.
export const RESCUE_HI_THRESHOLD = 0.70;

// [§11.2] Целевое восстановление после успешного контракта.
export const RESCUE_HI_TARGET = 1.05;

// [§11.2] Штраф к HI при провале контракта.
export const RESCUE_FAIL_HI_DROP = 0.10;
export function computeHealthIndex(company: MarketCompany): number {
  // Fallback: «здоровая» репутация по умолчанию (см. REPUTATION_BASE_OFFSET + DIVISOR).
  const reputation = company.reputation ?? 65;
  const revenue = Number(company.monthlyRevenue ?? 0);
  const profit = Number(company.monthlyProfit ?? 0);
  const debt = Number(company.debt ?? 0);
  const share = company.marketShare ?? 0;

  // 1. Репутация
  const repScore = REPUTATION_BASE_OFFSET + reputation / REPUTATION_BASE_DIVISOR;

  // 2. Штраф за долг (0..0.20)
  const debtRatio = revenue > 0
    ? Math.min(1, debt / (revenue * DEBT_CRITICAL_MULTIPLE))
    : 0;
  const debtPenalty = DEBT_PENALTY_MAX * debtRatio;

  // 3. Бонус за маржу (0..0.10)
  const margin = revenue > 0 ? Math.max(0, profit / revenue) : 0;
  const marginBonus = MARGIN_BONUS_MAX * Math.min(1, margin / MARGIN_TARGET);

  // 4. Бонус за долю рынка (0..0.10)
  const shareBonus = SHARE_BONUS_MAX * Math.min(1, share / SHARE_TARGET);

  const raw = repScore - debtPenalty + marginBonus + shareBonus;
  return Math.max(HI_MIN, Math.min(HI_MAX, raw));
}