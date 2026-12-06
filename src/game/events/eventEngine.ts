import type { ActiveEvent, EventTemplate } from '../domain/types';

function makeId(templateId: string, month: number): string {
  return `${templateId}-${month}-${Math.random().toString(36).slice(2, 8)}`;
}

export function rollMonthlyEvent(
  templates: EventTemplate[], activeEvents: ActiveEvent[], currentMonth: number,
  chance = 0.8, random: () => number = Math.random,
): { activeEvents: ActiveEvent[]; createdEvent?: ActiveEvent } {
  // [§11.1] События храним +1 месяц после завершения:
  //   - tickMarketPrices сравнит efNow(m) и efPrev(m−1), чтобы откатить
  //     только анонс (65%), оставив реализацию (35% × HI) в цене;
  //   - UI покажет «событие завершилось».
  // Влияние на sectorDemand/resourcePrice НЕ продлевается (там фильтр endsAtMonth >= currentMonth).
  const stillActive = activeEvents.filter((e) => e.endsAtMonth >= currentMonth - 1);
  if (random() > chance || templates.length === 0) return { activeEvents: stillActive };
  const available = templates.filter((t) => !stillActive.some((e) => e.templateId === t.id));
  if (available.length === 0) return { activeEvents: stillActive };
  const totalWeight = available.reduce((sum, t) => sum + Math.max(0, t.weight), 0);
  if (totalWeight <= 0) return { activeEvents: stillActive };
  let roll = random() * totalWeight;
  let selected = available[0];
  for (const t of available) { roll -= Math.max(0, t.weight); if (roll <= 0) { selected = t; break; } }
  const duration = Math.max(1, selected.durationMonths);
  const createdEvent: ActiveEvent = {
    id: makeId(selected.id, currentMonth),
    templateId: selected.id,
    title: selected.title,
    description: selected.description,
    startedAtMonth: currentMonth + 1,
    endsAtMonth: currentMonth + duration,
    effects: selected.effects,
  };
  return { activeEvents: [...stillActive, createdEvent], createdEvent };
}

export function getSectorDemandMultiplier(activeEvents: ActiveEvent[], sectorId: string, currentMonth: number): number {
  return activeEvents.filter((e) => e.startedAtMonth <= currentMonth && e.endsAtMonth >= currentMonth).flatMap((e) => e.effects)
    .filter((ef) => ef.kind === 'sectorDemand' && ef.targetId === sectorId)
    .reduce((m, ef) => m * ef.multiplier, 1);
}

export function getSectorCostMultiplier(activeEvents: ActiveEvent[], sectorId: string, currentMonth: number): number {
  return activeEvents.filter((e) => e.startedAtMonth <= currentMonth && e.endsAtMonth >= currentMonth).flatMap((e) => e.effects)
    .filter((ef) => ef.kind === 'sectorCost' && ef.targetId === sectorId)
    .reduce((m, ef) => m * ef.multiplier, 1);
}

export function getResourcePriceMultiplier(activeEvents: ActiveEvent[], resourceId: string, currentMonth: number): number {
  return activeEvents.filter((e) => e.startedAtMonth <= currentMonth && e.endsAtMonth >= currentMonth).flatMap((e) => e.effects)
    .filter((ef) => ef.kind === 'resourcePrice' && ef.targetId === resourceId)
    .reduce((m, ef) => m * ef.multiplier, 1);
}

export function getCompanyPriceMultiplier(activeEvents: ActiveEvent[], companyId: string, currentMonth: number): number {
  return activeEvents.filter((e) => e.startedAtMonth <= currentMonth && e.endsAtMonth >= currentMonth).flatMap((e) => e.effects)
    .filter((ef) => ef.kind === 'companyPrice' && ef.targetId === companyId)
    .reduce((m, ef) => m * ef.multiplier, 1);
}

/**
 * [§11.1] EventExpectationFactor — ожидания рынка от анонсированных событий.
 *
 * Кумулятивный множитель цены для компании на текущий месяц:
 *   - Если событие АНОНСИРОВАНО в этом месяце (startedAtMonth === currentMonth + 1),
 *     закладываем 65% ожидаемого эффекта.
 *   - Если событие АКТИВНО (startedAtMonth ≤ currentMonth ≤ endsAtMonth),
 *     закладываем 65% + 35% × HealthIndex (здоровая компания реализует больше,
 *     кризисная — меньше; §11.1 п.2).
 *   - После завершения (endsAtMonth < currentMonth) — эффект = 1.0.
 *
 * Вызывающий код получает прирост сигнала как efNow / efPrev − 1.
 */
export function getEventExpectationFactor(
  activeEvents: ActiveEvent[],
  companyId: string,
  currentMonth: number,
  healthIndex: number,
): number {
  let factor = 1;
  for (const e of activeEvents) {
    // Суммарный effect события именно по этой компании
    const companyEffect = e.effects
      .filter((ef) => ef.kind === 'companyPrice' && ef.targetId === companyId)
      .reduce((m, ef) => m * ef.multiplier, 1);
    if (companyEffect === 1) continue;

    const delta = companyEffect - 1;

    if (e.endsAtMonth < currentMonth) {
      // [§11.1 вариант 2] Событие завершено: анонс снят, реализация осталась.
      // 35% × HI остаётся в цене навсегда (или до следующей коррекции).
      factor *= 1 + delta * 0.35 * healthIndex;
    } else if (e.startedAtMonth === currentMonth + 1) {
      // Анонс (за 1 месяц до старта) — 65%
      factor *= 1 + delta * 0.65;
    } else if (e.startedAtMonth <= currentMonth && e.endsAtMonth >= currentMonth) {
      // Активно — 65% + 35% × HI
      factor *= 1 + delta * (0.65 + 0.35 * healthIndex);
    }
    // Ещё не анонсировано (startedAtMonth > currentMonth + 1) — не влияет
  }
  return factor;
}
