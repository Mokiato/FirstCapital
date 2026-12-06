// src/data/deposits.ts
// [§10.2] Срочные и накопительный вклады.
// Ставки ФИКСИРОВАННЫЕ, не зависят от рейтинга/суммы.

/** Допустимые сроки срочного вклада, мес. */
export type DepositTermMonths = 3 | 6 | 12;

/** [§10.2] Ставки срочных вкладов, доля/мес. */
export const DEPOSIT_RATES_BY_TERM: Record<DepositTermMonths, number> = {
  3:  0.005,   // 0.5% / мес
  6:  0.007,   // 0.7% / мес
  12: 0.009,   // 0.9% / мес
};

/**
 * [§10.2] Накопительный счёт — «под рукой», ставка ниже минимальной срочной,
 * чтобы не конкурировать с вкладами.
 * Балансное решение: 0.3%/мес (ср. мин. срочная 0.5%/мес).
 */
export const SAVINGS_MONTHLY_RATE = 0.003;

/** Вернуть месячную ставку по сроку. Бросает, если срок недопустим. */
export function getDepositMonthlyRate(term: DepositTermMonths): number {
  const rate = DEPOSIT_RATES_BY_TERM[term];
  if (rate === undefined) {
    throw new Error(`Недопустимый срок вклада: ${term}`);
  }
  return rate;
}

/**
 * [§10.2] Простой процент: проценты начисляются за весь срок,
 * тело + проценты выплачиваются в конце срока.
 * Формула: amount × (1 + rate × termMonths).
 */
export function computeDepositPayout(amount: number, rate: number, termMonths: number): number {
  return amount * (1 + rate * termMonths);
}

/** Список доступных сроков для UI. */
export const DEPOSIT_TERMS: ReadonlyArray<{
  months: DepositTermMonths;
  rate: number;
}> = (Object.keys(DEPOSIT_RATES_BY_TERM) as unknown as DepositTermMonths[])
  .map((m) => ({ months: m, rate: DEPOSIT_RATES_BY_TERM[m] }));