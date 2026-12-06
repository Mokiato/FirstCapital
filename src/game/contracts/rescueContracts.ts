// src/game/contracts/rescueContracts.ts
// [§11.2] Спасательные контракты — срочные лоты для компаний с упавшим HealthIndex.
// - Триггер: company.healthIndex < RESCUE_HI_THRESHOLD (0.70)
// - В списке не больше одного rescue-контракта на компанию
// - Лот: ресурс, который эта компания продаёт (sellers), 500 кг / 300 л / 20 шт
// - Срок: 2 месяца
// - Награда: 1.30 × рыночной стоимости (срочная премия)
//   + contractBonus офисов применится в deliverContractGoods (§12.2)

import type { ContractRuntime, MarketCompany } from '../domain/types';
import { RESOURCES } from '../../data/resources';
import { RESCUE_HI_THRESHOLD } from '../market/health';

const RESCUE_DEADLINE_MONTHS = 2;
const RESCUE_REWARD_MULTIPLIER = 1.30;

/** Количество по единице измерения — по §11.2 (500 кг / 20 шт). */
function qtyByUnit(unit: string): number {
  switch (unit) {
    case 'кг': return 500;
    case 'л': return 300;
    case 'барр.': return 100;
    case 'т': return 5;
    default: return 20;
  }
}

/**
 * Сгенерировать rescue-контракт для одной компании.
 * Возвращает null, если:
 *  - HI компании выше порога
 *  - у компании нет ресурсов в sellers (нечего поставлять)
 */
export function buildRescueContractFor(
  company: MarketCompany,
  currentMonth: number,
): ContractRuntime | null {
  const hi = company.healthIndex ?? 1.0;
  if (hi >= RESCUE_HI_THRESHOLD) return null;

  // Все ресурсы, которые эта компания поставляет (RESOURCES[].sellers)
  const supplied = RESOURCES.filter((r) => r.sellers.includes(company.id));
  if (supplied.length === 0) return null;

  // Детерминированный выбор: берём первый по алфавиту id,
  // чтобы при повторных вызовах не было Random-дрожания.
  const resource = [...supplied].sort((a, b) => a.id.localeCompare(b.id))[0];

  const qty = qtyByUnit(resource.unit);
  const baseCost = resource.basePrice * qty;
  const reward = Math.round(baseCost * RESCUE_REWARD_MULTIPLIER);

  return {
    id: `rescue_${company.id}_${currentMonth}_${Math.random().toString(36).slice(2, 6)}`,
    title: `🚨 Спасение «${company.name}»: ${resource.name}`,
    description: `HealthIndex компании упал до ${hi.toFixed(2)}. Поставьте ${qty} ${resource.unit} «${resource.name}» за ${RESCUE_DEADLINE_MONTHS} мес. — и компания восстановится.`,
    clientCompanyId: company.id,
    resourceId: resource.id,
    requiredQuantity: qty,
    deliveredQuantity: 0,
    reward: String(reward),
    createdAtMonth: currentMonth,
    deadlineMonth: currentMonth + RESCUE_DEADLINE_MONTHS,
    status: 'available',
    kind: 'rescue',
    rescuedCompanyId: company.id,
  };
}

/**
 * Пройти по всем компаниям и сгенерировать rescue-контракты для тех,
 * у кого HI < 0.70 и ещё нет активного/доступного rescue-контракта.
 */
export function generateRescueContracts(
  companies: MarketCompany[],
  existingContracts: ContractRuntime[],
  currentMonth: number,
): ContractRuntime[] {
  const out: ContractRuntime[] = [];

  for (const company of companies) {
    const alreadyHasRescue = existingContracts.some(
      (c) =>
        c.kind === 'rescue' &&
        c.rescuedCompanyId === company.id &&
        (c.status === 'available' || c.status === 'active'),
    );
    if (alreadyHasRescue) continue;

    const contract = buildRescueContractFor(company, currentMonth);
    if (contract) out.push(contract);
  }

  return out;
}