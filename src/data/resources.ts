// src/data/resources.ts
// Единый каталог 46 активных бизнес-ресурсов. GDD v2.0 §14.1.
// Все бизнесы, производства и биржа ссылаются сюда по id.
// Устаревшие food_energy/drink_energy (личная еда) удалены из каталога.

export type ResourceGroup = 'raw' | 'goods' | 'industrial' | 'equipment' | 'fuel';

/**
 * Теги ресурсов — используются событиями (§13.2) и спасательными контрактами (§11.2).
 * Один ресурс может иметь несколько тегов.
 */
export type ResourceTag =
  | 'coffee'            // зелёный/обжаренный кофе, кофейни
  | 'tea'               // чайный лист, чай, чайные
  | 'bakery'            // мука, сахар, выпечка, пекарни
  | 'drinks'            // напитки, энергетики, завод напитков
  | 'food'              // еда, полуфабрикаты, ресторан
  | 'imported'          // импортные товары (событие "Контейнеры застряли")
  | 'fuel_sensitive'    // топливо, нефть, смазки (событие "Нефтяной шок")
  | 'delivery'          // упаковка, топливо, запчасти (курьеры, логистика)
  | 'medical'           // медикаменты, расходники, клиника
  | 'construction'      // стройматериалы, смеси, окна, металл
  | 'electronics'       // электроника, автоматика, IT-оборудование
  | 'textile'           // ткани, одежда, мед. расходники
  | 'cold'              // холодильное оборудование, напитки (жара)
  | 'luxury';           // дорогие товары (одежда, электроника, спорт)

export interface ResourceDef {
  id: string;
  name: string;
  group: ResourceGroup;
  unit: 'кг' | 'л' | 'шт' | 'упак.' | 'компл.' | 'банка' | 'т' | 'барр.';
  basePrice: number;
  /** ID компаний из companies.ts, которые продают этот ресурс (NPC-опт). */
  sellers: string[];

  /**
   * Доля импорта в поставках (0.0–1.0). GDD §13.2 — "Контейнеры застряли в порту":
   * цена растёт пропорционально (1 + 0.45 × importShare), доступность у NPC −50%.
   */
  importShare: number;

  /** Теги для фильтрации событиями и контрактами. */
  tags: readonly ResourceTag[];

  /**
   * Базовый месячный спрос NPC (B2B-канал, 0.90×P_market). GDD §6.2.
   * Задаётся в единицах ресурса на весь рынок. Калибруется через BALANCE.
   */
  npcB2BDemand: number;

  /**
   * Базовый месячный спрос населения (B2C-канал, P_retail). GDD §6.2.
   * 0 — если ресурс не продаётся в розницу.
   */
  npcB2CDemand: number;
}

export const RESOURCES: ResourceDef[] = [
  // ─── Сырьё (15) ─────────────────────────────────────────────────────────
  {
    id: 'green_coffee', name: 'Зелёный кофе', group: 'raw', unit: 'кг',
    basePrice: 400, sellers: ['coffeeroast', 'chaiko'],
    importShare: 1.00, tags: ['coffee', 'imported'],
    npcB2BDemand: 500, npcB2CDemand: 0,
  },
  {
    id: 'tea_leaf', name: 'Чайный лист', group: 'raw', unit: 'кг',
    basePrice: 600, sellers: ['chaiko'],
    importShare: 0.90, tags: ['tea', 'imported'],
    npcB2BDemand: 300, npcB2CDemand: 0,
  },
  {
    id: 'milk', name: 'Молоко', group: 'raw', unit: 'л',
    basePrice: 60, sellers: ['milkway'],
    importShare: 0.00, tags: ['bakery', 'coffee', 'food'],
    npcB2BDemand: 5_000, npcB2CDemand: 500,
  },
  {
    id: 'flour', name: 'Мука', group: 'raw', unit: 'кг',
    basePrice: 40, sellers: ['magistral'],
    importShare: 0.00, tags: ['bakery'],
    npcB2BDemand: 10_000, npcB2CDemand: 0,
  },
  {
    id: 'sugar', name: 'Сахар', group: 'raw', unit: 'кг',
    basePrice: 55, sellers: ['magistral'],
    importShare: 0.10, tags: ['bakery', 'drinks', 'imported'],
    npcB2BDemand: 4_000, npcB2CDemand: 200,
  },
  {
    id: 'water', name: 'Вода (питьевая)', group: 'raw', unit: 'л',
    basePrice: 10, sellers: ['vodokanalplus'],
    importShare: 0.00, tags: ['drinks', 'construction', 'food'],
    npcB2BDemand: 50_000, npcB2CDemand: 0,
  },
  {
    id: 'potato', name: 'Картофель (сырьё)', group: 'raw', unit: 'кг',
    basePrice: 35, sellers: ['magistral'],
    importShare: 0.00, tags: ['food'],
    npcB2BDemand: 3_000, npcB2CDemand: 0,
  },
  {
    id: 'oil', name: 'Масло растительное', group: 'raw', unit: 'л',
    basePrice: 120, sellers: ['magistral'],
    importShare: 0.10, tags: ['food', 'bakery', 'imported'],
    npcB2BDemand: 1_500, npcB2CDemand: 100,
  },
  {
    id: 'taurine_mix', name: 'Сырьё для энергетиков', group: 'raw', unit: 'кг',
    basePrice: 500, sellers: ['energoboost'],
    importShare: 0.80, tags: ['drinks', 'imported'],
    npcB2BDemand: 200, npcB2CDemand: 0,
  },
  {
    id: 'building_mat', name: 'Стройматериалы', group: 'raw', unit: 'т',
    basePrice: 8_000, sellers: ['steelforge', 'rudprom'],
    importShare: 0.10, tags: ['construction', 'imported'],
    npcB2BDemand: 500, npcB2CDemand: 0,
  },
  {
    id: 'wood', name: 'Древесина', group: 'raw', unit: 'кг',
    basePrice: 200, sellers: ['magistral', 'gorstroy'],
    importShare: 0.00, tags: ['construction'],
    npcB2BDemand: 2_000, npcB2CDemand: 0,
  },
  {
    id: 'textile', name: 'Ткани', group: 'raw', unit: 'кг',
    basePrice: 500, sellers: ['magistral', 'freshmarket'],
    importShare: 0.40, tags: ['textile', 'medical', 'imported'],
    npcB2BDemand: 1_500, npcB2CDemand: 0,
  },
  {
    id: 'glass', name: 'Стекло', group: 'raw', unit: 'кг',
    basePrice: 300, sellers: ['silicon_rus', 'gorstroy'],
    importShare: 0.10, tags: ['construction', 'electronics', 'imported'],
    npcB2BDemand: 1_000, npcB2CDemand: 0,
  },
  {
    id: 'waste', name: 'Отходы', group: 'raw', unit: 'кг',
    basePrice: 20, sellers: ['wasteclean'],
    importShare: 0.00, tags: [],
    npcB2BDemand: 10_000, npcB2CDemand: 0,
  },
  {
    id: 'crude_oil', name: 'Нефть сырая', group: 'raw', unit: 'барр.',
    basePrice: 1_500, sellers: ['petrogrand', 'neftmagistral'],
    importShare: 0.00, tags: ['fuel_sensitive'],
    npcB2BDemand: 2_000, npcB2CDemand: 0,
  },

  // ─── Товары (15) ──────────────────────────────────────────────────────
  {
    id: 'roasted_coffee', name: 'Обжаренный кофе', group: 'goods', unit: 'кг',
    basePrice: 900, sellers: ['coffeeroast'],
    importShare: 0.50, tags: ['coffee', 'imported'],
    npcB2BDemand: 300, npcB2CDemand: 150,
  },
  {
    id: 'tea', name: 'Чай', group: 'goods', unit: 'кг',
    basePrice: 1_200, sellers: ['chaiko'],
    importShare: 0.50, tags: ['tea', 'imported'],
    npcB2BDemand: 200, npcB2CDemand: 100,
  },
  {
    id: 'semi_finished', name: 'Полуфабрикаты', group: 'goods', unit: 'кг',
    basePrice: 250, sellers: ['magistral'],
    importShare: 0.00, tags: ['food'],
    npcB2BDemand: 2_000, npcB2CDemand: 300,
  },
  {
    id: 'food', name: 'Продукты (общее)', group: 'goods', unit: 'кг',
    basePrice: 200, sellers: ['magistral'],
    importShare: 0.00, tags: ['food'],
    npcB2BDemand: 5_000, npcB2CDemand: 2_000,
  },
  {
    id: 'drinks', name: 'Напитки', group: 'goods', unit: 'л',
    basePrice: 100, sellers: ['magistral'],
    importShare: 0.00, tags: ['drinks', 'cold'],
    npcB2BDemand: 3_000, npcB2CDemand: 1_500,
  },
  {
    id: 'snacks', name: 'Снеки', group: 'goods', unit: 'упак.',
    basePrice: 120, sellers: ['snackempire'],
    importShare: 0.10, tags: ['food', 'imported'],
    npcB2BDemand: 1_500, npcB2CDemand: 800,
  },
  {
    id: 'energy_drinks', name: 'Энергетики', group: 'goods', unit: 'банка',
    basePrice: 90, sellers: ['energoboost'],
    importShare: 0.10, tags: ['drinks', 'cold', 'imported'],
    npcB2BDemand: 1_000, npcB2CDemand: 600,
  },
  {
    id: 'pastry', name: 'Выпечка', group: 'goods', unit: 'шт',
    basePrice: 60, sellers: ['sweetlab'],
    importShare: 0.00, tags: ['bakery', 'coffee'],
    npcB2BDemand: 2_000, npcB2CDemand: 1_200,
  },
  {
    id: 'sweets', name: 'Кондитерка', group: 'goods', unit: 'шт',
    basePrice: 80, sellers: ['sweetlab'],
    importShare: 0.00, tags: ['bakery'],
    npcB2BDemand: 1_500, npcB2CDemand: 900,
  },
  {
    id: 'clothes', name: 'Одежда', group: 'goods', unit: 'шт',
    basePrice: 1_500, sellers: ['magistral'],
    importShare: 0.60, tags: ['textile', 'luxury', 'imported'],
    npcB2BDemand: 400, npcB2CDemand: 250,
  },
  {
    id: 'sport_goods', name: 'Спорттовары', group: 'goods', unit: 'шт',
    basePrice: 2_500, sellers: ['magistral'],
    importShare: 0.50, tags: ['luxury', 'imported'],
    npcB2BDemand: 200, npcB2CDemand: 120,
  },
  {
    id: 'meds', name: 'Медикаменты', group: 'goods', unit: 'упак.',
    basePrice: 300, sellers: ['pharmarus', 'vitacore'],
    importShare: 0.50, tags: ['medical', 'imported'],
    npcB2BDemand: 1_000, npcB2CDemand: 600,
  },
  {
    id: 'electronics', name: 'Электроника', group: 'goods', unit: 'шт',
    basePrice: 15_000, sellers: ['silicon_rus', 'digitforge'],
    importShare: 0.80, tags: ['electronics', 'luxury', 'imported'],
    npcB2BDemand: 150, npcB2CDemand: 80,
  },
  {
    id: 'parts', name: 'Запчасти', group: 'goods', unit: 'шт',
    basePrice: 4_000, sellers: ['mechworks'],
    importShare: 0.30, tags: ['delivery', 'imported'],
    npcB2BDemand: 300, npcB2CDemand: 100,
  },
  {
    id: 'chem', name: 'Промышл. химия', group: 'goods', unit: 'л',
    basePrice: 300, sellers: ['magistral', 'energoboost'],
    importShare: 0.10, tags: ['medical', 'imported'],
    npcB2BDemand: 2_000, npcB2CDemand: 0,
  },

  // ─── Промышленные товары (13) — производятся игроком ────────────────────
  {
    id: 'packaging', name: 'Упаковка, тара', group: 'industrial', unit: 'шт',
    basePrice: 50, sellers: [],
    importShare: 0.00, tags: ['delivery'],
    npcB2BDemand: 20_000, npcB2CDemand: 0,
  },
  {
    id: 'construction_mix', name: 'Строительные смеси', group: 'industrial', unit: 'кг',
    basePrice: 500, sellers: [],
    importShare: 0.00, tags: ['construction'],
    npcB2BDemand: 1_000, npcB2CDemand: 0,
  },
  {
    id: 'metal_structures', name: 'Металлоконструкции', group: 'industrial', unit: 'шт',
    basePrice: 3_000, sellers: [],
    importShare: 0.00, tags: ['construction'],
    npcB2BDemand: 200, npcB2CDemand: 0,
  },
  {
    id: 'furniture', name: 'Мебель и торг. обор.', group: 'industrial', unit: 'шт',
    basePrice: 5_000, sellers: [],
    importShare: 0.00, tags: ['construction'],
    npcB2BDemand: 100, npcB2CDemand: 0,
  },
  {
    id: 'refrigeration', name: 'Холодильное обор.', group: 'industrial', unit: 'шт',
    basePrice: 50_000, sellers: [],
    importShare: 0.20, tags: ['cold', 'imported'],
    npcB2BDemand: 20, npcB2CDemand: 0,
  },
  {
    id: 'automation', name: 'Электрощиты и автоматика', group: 'industrial', unit: 'шт',
    basePrice: 20_000, sellers: [],
    importShare: 0.20, tags: ['electronics', 'imported'],
    npcB2BDemand: 30, npcB2CDemand: 0,
  },
  {
    id: 'cleaning', name: 'Чистящие средства', group: 'industrial', unit: 'л',
    basePrice: 200, sellers: [],
    importShare: 0.00, tags: [],
    npcB2BDemand: 5_000, npcB2CDemand: 0,
  },
  {
    id: 'med_supplies', name: 'Мед. расходники', group: 'industrial', unit: 'упак.',
    basePrice: 500, sellers: [],
    importShare: 0.20, tags: ['medical', 'textile', 'imported'],
    npcB2BDemand: 500, npcB2CDemand: 0,
  },
  {
    id: 'filters', name: 'Фильтры и насосы', group: 'industrial', unit: 'шт',
    basePrice: 8_000, sellers: [],
    importShare: 0.10, tags: ['fuel_sensitive', 'imported'],
    npcB2BDemand: 100, npcB2CDemand: 0,
  },
  {
    id: 'recycled', name: 'Вторсырьё (гранулы)', group: 'industrial', unit: 'кг',
    basePrice: 100, sellers: [],
    importShare: 0.00, tags: [],
    npcB2BDemand: 3_000, npcB2CDemand: 0,
  },
  {
    id: 'windows', name: 'Окна и фасады', group: 'industrial', unit: 'шт',
    basePrice: 15_000, sellers: [],
    importShare: 0.00, tags: ['construction'],
    npcB2BDemand: 50, npcB2CDemand: 0,
  },
  {
    id: 'lighting', name: 'Осветительное обор.', group: 'industrial', unit: 'шт',
    basePrice: 3_000, sellers: [],
    importShare: 0.10, tags: ['electronics', 'imported'],
    npcB2BDemand: 150, npcB2CDemand: 0,
  },
  {
    id: 'lubricants', name: 'Смазочные материалы', group: 'industrial', unit: 'л',
    basePrice: 800, sellers: [],
    importShare: 0.00, tags: ['fuel_sensitive', 'delivery'],
    npcB2BDemand: 500, npcB2CDemand: 0,
  },

  // ─── Топливо (1) ────────────────────────────────────────────────────────
  {
    id: 'fuel', name: 'Топливо', group: 'fuel', unit: 'л',
    basePrice: 70, sellers: ['petrogrand', 'neftmagistral'],
    importShare: 0.00, tags: ['fuel_sensitive', 'delivery'],
    npcB2BDemand: 20_000, npcB2CDemand: 0,
  },

  // ─── Оборудование (2) — покупается один раз, CAPEX-ресурс ─────────────
  {
    id: 'med_equipment', name: 'Медоборудование', group: 'equipment', unit: 'компл.',
    basePrice: 2_000_000, sellers: ['cardioline'],
    importShare: 0.70, tags: ['medical', 'imported'],
    npcB2BDemand: 5, npcB2CDemand: 0,
  },
  {
    id: 'it_equipment', name: 'IT-оборудование', group: 'equipment', unit: 'компл.',
    basePrice: 500_000, sellers: ['nexora'],
    importShare: 0.70, tags: ['electronics', 'imported'],
    npcB2BDemand: 20, npcB2CDemand: 0,
  },
];

export const RESOURCES_BY_ID: Record<string, ResourceDef> = Object.fromEntries(
  RESOURCES.map((r) => [r.id, r]),
);

export const RESOURCES_BY_GROUP: Record<ResourceGroup, ResourceDef[]> =
  RESOURCES.reduce((acc, r) => {
    (acc[r.group] ||= []).push(r);
    return acc;
  }, {} as Record<ResourceGroup, ResourceDef[]>);

/** Утилиты для событий: выборка ресурсов по тегу (GDD §13.2). */
export function getResourcesByTag(tag: ResourceTag): ResourceDef[] {
  return RESOURCES.filter((r) => r.tags.includes(tag));
}

/** Ресурсы с ненулевой долей импорта — триггер события "Контейнеры застряли". */
export const IMPORTED_RESOURCES: readonly ResourceDef[] =
  RESOURCES.filter((r) => r.importShare > 0);