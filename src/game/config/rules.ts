// src/game/config/rules.ts
// Зафиксированные правила игры v2.0. Не изменяются в процессе игры.
// Реликты v1.0 удалены: реалтайм (speeds, monthRealMsAtX1) и персональная
// еда/энергия (workCooldownMonths, energyOnlyForWork) — ноль использований.

export const RULES = {
  /** Оффлайн-доход отсутствует */
  offlineIncome: false,
  /** Время останавливается при закрытии игры */
  pauseOnClose: true,

  /** Рыночный тик = 1 на игровой месяц (GDD 3.1, 12 тиков/год) */
  marketTicksPerMonth: 1,

  /** Крупные события */
  eventsAveragePerMonth: 1,
  /** Хранение новостей */
  newsRetentionMonths: 12,

  /** Бустеры удалены из игры */
  boostersEnabled: false,
  /** Покупки только за внутриигровую валюту */
  realMoneyPurchases: false,

  /** Город — отдельный режим, не влияет на экономику */
  cityIsSeparateMode: true,

  /** Максимум одновременно активных конкурентов */
  maxActiveCompetitors: 20,

  /** Сохранения несовместимы со старыми версиями */
  legacySaveCompatibility: false,
} as const;
