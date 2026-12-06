// src/game/config/credit.ts

export interface CreditRateBand {
  maxRating: number;
  monthlyRate: number;
  limitCoefficient: number;
}

export const CREDIT = {
  startRating: 100,
  maxRating: 1000,
  minRating: 0,

  /** [§10.3] Полосы ставок по рейтингу. Шкала 300–900, ставки 1.8–3.0%.
   *  <300 — штрафная ставка 3.5% (игрок начинает со score=100,
   *  до 300 дойдёт за ~4 мес. работы без долгов). */
  bands: [
    { maxRating: 299,  monthlyRate: 0.035, limitCoefficient: 2.0 }, // штраф
    { maxRating: 449,  monthlyRate: 0.030, limitCoefficient: 2.5 },
    { maxRating: 599,  monthlyRate: 0.027, limitCoefficient: 3.0 },
    { maxRating: 749,  monthlyRate: 0.024, limitCoefficient: 3.5 },
    { maxRating: 849,  monthlyRate: 0.021, limitCoefficient: 4.0 },
    { maxRating: 1000, monthlyRate: 0.018, limitCoefficient: 5.0 },
  ] as CreditRateBand[],

  /** [§10.3] Залог: скидка на ставку при netWorth > collateralNetWorthRatio × amount. */
  collateralMultiplier: 0.8,
  collateralNetWorthRatio: 3,
  minRateWithCollateral: 0.012,
  /**
   * [iii] Множитель баланса при расчёте кредитного лимита.
   * Банк видит ваши деньги как «залог» и даёт кредит до `balance × N`.
   * 3 = консервативно; 5 = агрессивно. Подобрано под §10.3.
   */
  collateralBalanceMultiplier: 3,

  /** Сроки кредита в игровых месяцах */
  terms: [3, 6, 12] as const,

  /** Максимум активных кредитов */
  maxActiveLoans: 1,

  /** Штраф за просрочку — % к остатку долга */
  latePenalty: 0.10,

  /** Изменения рейтинга */
  ratingChanges: {
    paymentOnTime: 50,
    earlyPayoff: 75,
    fullPayoff: 100,
    missPayment: -150,
    default: 0,
  },
} as const;

export function creditBandFor(rating: number): CreditRateBand {
  for (const b of CREDIT.bands) {
    if (rating <= b.maxRating) return b;
  }
  return CREDIT.bands[CREDIT.bands.length - 1];
}

/**
 * [§10.3] Итоговая месячная ставка по кредиту.
 * @param rating  creditScore (0–1000)
 * @param hasCollateral  банк даёт скидку, если netWorth > 3 × amount
 */
export function getLoanRateFor(rating: number, hasCollateral: boolean): number {
  const base = creditBandFor(rating).monthlyRate;
  if (!hasCollateral) return base;
  return Math.max(CREDIT.minRateWithCollateral, base * CREDIT.collateralMultiplier);
}

/** Лимит кредита = netMonthlyProfit × limitCoefficient. Никаких доп. ×3. */
export function creditLimitFor(netMonthlyProfit: number, rating: number): number {
  const band = creditBandFor(rating);
  return Math.max(0, netMonthlyProfit * band.limitCoefficient);
}