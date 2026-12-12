import { RESOURCES_BY_ID } from '../../data/resources';
import type { ResourceGroup } from '../../data/resources';

/**
 * Fallback-лимиты B2B по группам ресурсов.
 * Только для ресурсов без явного npcB2BDemand (в каталоге v2.0 поле есть у всех 46).
 */
const DEFAULT_BY_GROUP: Record<ResourceGroup, number> = {
  raw: 50_000,
  goods: 20_000,
  industrial: 5_000,
  fuel: 100_000,
  equipment: 100,
};

/** Индивидуальные переопределения (если нужны). */
const OVERRIDES: Record<string, number> = {
  med_equipment: 20,
  it_equipment: 50,
  refrigeration: 200,
  automation: 500,
  windows: 500,
  electronics: 5_000,
  crude_oil: 200_000,
};

/**
 * [GDD §6.2] Месячный B2B-спрос NPC = только npcB2BDemand.
 * B2C — отдельный контур (economy/b2cDemand.ts), в оптовый пул не попадает.
 * Все B2B-продажи (автосбыт заводов 0.90×P, ручная продажа со Склада,
 * слив 0.45×P) делят этот лимит через monthlyNpcSold.
 */
export function getNpcMonthlyDemand(resourceId: string): number {
  const def = RESOURCES_BY_ID[resourceId];
  if (!def) return 0;
  const b2b = def.npcB2BDemand;
  if (typeof b2b === 'number') return Math.max(0, b2b);
  if (OVERRIDES[resourceId] !== undefined) return OVERRIDES[resourceId];
  return DEFAULT_BY_GROUP[def.group] ?? 5_000;
}

export function getRemainingNpcDemand(
  monthlyNpcSold: Record<string, number> | undefined,
  resourceId: string,
): number {
  const demand = getNpcMonthlyDemand(resourceId);
  const sold = monthlyNpcSold?.[resourceId] ?? 0;
  return Math.max(0, demand - sold);
}
