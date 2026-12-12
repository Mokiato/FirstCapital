// src/game/store-types.ts
// Типы состояния игры. Извлечено из store.ts verbatim.
import type { Quest } from '../types';
import type {
  Money, CapitalSnapshot, BusinessRuntime, PendingDelivery,
  ActiveEvent, NewsItem, ContractRuntime, MarketCompany, StockPosition,
  LoanRuntime, FundPosition, BondPosition, MetalPosition, FixedDeposit,
  ProcessLogEntry, EmployeeRuntime, CompetitorRuntime, CareerProgress,
} from './domain/types';
import type {
  WarehouseRuntime, WarehouseRole, RentalOffer, RentedProperty,
} from './domain/warehouseTypes';
import type { EnterpriseRuntime } from './domain/enterpriseTypes';
import type { LedgerEntry, LedgerDirection } from './economy/ledger';
import type { RatingRow, SelectorState } from './selectors';
import type { EmployeeRole } from './domain/types';

export interface Notification {
  id: string;
  text: string;
  timestamp: number;
}
export interface GameState extends SelectorState {
  companyName: string;
  avatarEmoji: string;
  balance: number;
  /** Decimal-РІРµСЂСЃРёСЏ Р±Р°Р»Р°РЅСЃР°. Р•РґРёРЅСЃС‚РІРµРЅРЅС‹Р№ РёСЃС‚РѕС‡РЅРёРє РїСЂР°РІРґС‹ РґР»СЏ РґРµРЅРµРі. */
  balanceDecimal: Money;
  /** Р–СѓСЂРЅР°Р» С„РёРЅР°РЅСЃРѕРІС‹С… РѕРїРµСЂР°С†РёР№ РёРіСЂРѕРєР° (РѕСЃРЅРѕРІРЅРѕР№ РєРѕС€РµР»С‘Рє). */
  financeJournal: LedgerEntry[];
  /** РЎРєРѕР»СЊРєРѕ РїРѕСЃР»РµРґРЅРёС… РјРµСЃСЏС†РµРІ Р¶СѓСЂРЅР°Р»Р° С…СЂР°РЅРёС‚СЊ. */
  financeJournalKeepMonths: number;
  /** [РћС‚Р»Р°РґРєР°] Р–СѓСЂРЅР°Р» РІСЃРµС… РїСЂРѕС†РµСЃСЃРѕРІ РјРµСЃСЏС†Р°: РЅР°С‡РёСЃР»РµРЅРёСЏ, СЃРїРёСЃР°РЅРёСЏ, РёР·РјРµРЅРµРЅРёСЏ СЃРѕСЃС‚РѕСЏРЅРёСЏ. */
  processLog: ProcessLogEntry[];
  /** РЎРєРѕР»СЊРєРѕ РїРѕСЃР»РµРґРЅРёС… РёРіСЂРѕРІС‹С… РјРµСЃСЏС†РµРІ Р¶СѓСЂРЅР°Р»Р° РїСЂРѕС†РµСЃСЃРѕРІ С…СЂР°РЅРёС‚СЊ. */
  processLogKeepMonths: number;
  totalGameMonths: number;
  bitcoins: number;
  bankDeposit: number;
  totalEarned: number;
  lifetimeGames: number;
  lifetimeUpgrades: number;
  savingsBalance: Money; // РќР°РєРѕРїРёС‚РµР»СЊРЅС‹Р№ СЃС‡С‘С‚
  fixedDeposits: FixedDeposit[]; // Р”Рѕ 10 С€С‚СѓРє
  registeredAt: number;
  quests: Quest[];
  questsDate: string;
  achievementsClaimed: string[];
  settings: { theme: 'dark' | 'light'; sound: boolean; haptics: boolean };
  notifications: Notification[];
  // TODO(Р‘Р»РѕРє 1): СѓРґР°Р»РёС‚СЊ РѕС„С„Р»Р°Р№РЅ-РґРѕС…РѕРґ. РўР— Р·Р°РїСЂРµС‰Р°РµС‚ РѕС„С„Р»Р°Р№РЅ-РїСЂРѕРіСЂРµСЃСЃ.
  // Р РµС„Р°РєС‚РѕСЂРёРЅРі store, СѓРґР°Р»РµРЅРёРµ РїРѕР»РµР№ Рё СЃРІСЏР·Р°РЅРЅРѕРіРѕ UI вЂ” Р‘Р»РѕРє 1.
  favoriteBusinesses: string[];

  // ========== РќРћР’РћР• (Р‘Р»РѕРє 3: РЎС‚Р°С‚РёСЃС‚РёРєР°) ==========
  /** РЎРЅРёРјРєРё РєР°РїРёС‚Р°Р»Р° РїРѕ Р·Р°РІРµСЂС€С‘РЅРЅС‹Рј РёРіСЂРѕРІС‹Рј РјРµСЃСЏС†Р°Рј. РҐСЂР°РЅРёС‚СЃСЏ РґРѕ 120 РјРµСЃСЏС†РµРІ. */
  capitalSnapshots: CapitalSnapshot[];
    // ========== РќРћР’РћР• (Р‘Р»РѕРє 4: Р‘РёР·РЅРµСЃС‹) ==========
  /** Р Р°РЅС‚Р°Р№Рј-СЃРѕСЃС‚РѕСЏРЅРёРµ Р±РёР·РЅРµСЃРѕРІ (РЅРѕРІС‹Рµ BusinessRuntime). */
  businesses: BusinessRuntime[];
    /** Р’СЃРµ СЃРєР»Р°РґС‹ РёРіСЂРѕРєР° (РјР°Р»С‹Р№, СЃСЂРµРґРЅРёР№, Р±РѕР»СЊС€РѕР№, РѕРіСЂРѕРјРЅС‹Р№). */
  warehouses: WarehouseRuntime[];
    /** Р’СЃРµ РїСЂРѕРёР·РІРѕРґСЃС‚РІР° Рё РѕС„РёСЃРЅС‹Рµ РєРѕРјРїР°РЅРёРё РёРіСЂРѕРєР°. */
  enterprises: EnterpriseRuntime[];
  /** ID РєСѓРїР»РµРЅРЅРѕРіРѕ РѕС„РёСЃР°, РЅР°Р·РЅР°С‡РµРЅРЅРѕРіРѕ РіРѕР»РѕРІРЅС‹Рј (РёР»Рё null). */
  headOfficeId: string | null;

  /** Р РµР¶РёРј РёСЃРїРѕР»СЊР·РѕРІР°РЅРёСЏ РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё: personal | rent. */
  propertyMode: Record<string, 'personal' | 'rent'>;

  /** РђРєС‚РёРІРЅС‹Рµ РїСЂРµРґР»РѕР¶РµРЅРёСЏ Р°СЂРµРЅРґР°С‚РѕСЂРѕРІ (РїРѕРєР° РёРіСЂРѕРє РЅРµ РІС‹Р±СЂР°Р»). */
  activeRentalOffers: Record<string, RentalOffer[]>;

  /** РЎРґР°РЅРЅС‹Рµ РІ Р°СЂРµРЅРґСѓ РѕР±СЉРµРєС‚С‹. */
  rentedProperties: Record<string, RentedProperty>;
    /** РћС‚Р»РѕР¶РµРЅРЅС‹Рµ РґРѕСЃС‚Р°РІРєРё СЂРµСЃСѓСЂСЃРѕРІ (РїСЂРёР±С‹РІР°СЋС‚ РІ СѓРєР°Р·Р°РЅРЅС‹Р№ РёРіСЂРѕРІРѕР№ РјРµСЃСЏС†). */
  pendingDeliveries: PendingDelivery[];
    // ========== РќРћР’РћР• (Р‘Р»РѕРє 7: РЎРѕС‚СЂСѓРґРЅРёРєРё) ==========
  /** Р’СЃРµ СЃРѕС‚СЂСѓРґРЅРёРєРё, РїСЂРёРІСЏР·Р°РЅРЅС‹Рµ Рє Р±РёР·РЅРµСЃР°Рј. */
  employees: EmployeeRuntime[];
    /** РРіСЂР° РѕРєРѕРЅС‡РµРЅР° (Р±Р°РЅРєСЂРѕС‚СЃС‚РІРѕ РїРѕСЃР»Рµ Р»РёРєРІРёРґР°С†РёРё Р°РєС‚РёРІРѕРІ). */
  gameOver: boolean;
  /** РЎРєРѕР»СЊРєРѕ РµРґРёРЅРёС† РєР°Р¶РґРѕРіРѕ СЂРµСЃСѓСЂСЃР° NPC РєСѓРїРёР» РІ С‚РµРєСѓС‰РµРј РёРіСЂРѕРІРѕРј РјРµСЃСЏС†Рµ. */
  monthlyNpcSold: Record<string, number>;

  /** РњР°РєСЂРѕСЌРєРѕРЅРѕРјРёС‡РµСЃРєРёР№ РёРЅРґРµРєСЃ СЂС‹РЅРєР° 0.90вЂ“1.10 (GDD В§5.1). */
  marketIndex: number;

  /** РќР°РЅСЏС‚СЊ СЃРѕС‚СЂСѓРґРЅРёРєР° РЅР° Р±РёР·РЅРµСЃ. Р’РѕР·РІСЂР°С‰Р°РµС‚ { ok, reason }. */
  hireEmployee: (businessId: string, role: EmployeeRole) => { ok: boolean; reason?: string };
  // ========== РЈРџР РђР’Р›Р•РќРР• РЎРљР›РђР”РђРњР ==========
  renameWarehouse: (warehouseId: string, name: string) => void;
  hireWarehouseEmployee: (warehouseId: string, role: WarehouseRole) => { ok: boolean; reason?: string };
  dismissWarehouseEmployee: (warehouseId: string, employeeId: string) => void;
  buyWarehouseTruck: (warehouseId: string) => { ok: boolean; reason?: string };
    /** РЈСЃС‚СЂР°РЅРёС‚СЊ СЃРѕР±С‹С‚РёРµ РЅР° СЃРєР»Р°РґРµ (Р·Р°РїР»Р°С‚РёС‚СЊ СЃС‚РѕРёРјРѕСЃС‚СЊ СЂРµРјРѕРЅС‚Р°). */
  resolveWarehouseEvent: (warehouseId: string) => { ok: boolean; reason?: string };
  /** РџСЂРѕРґР°С‚СЊ СЂРµСЃСѓСЂСЃ СЃРѕ СЃРєР»Р°РґР°: B2B 0.90Г— РІ РїСЂРµРґРµР»Р°С… СЃРїСЂРѕСЃР°, СЃР»РёРІ 0.45Г— СЃРІРµСЂС…. */
  sellResourceFromWarehouse: (warehouseId: string, resourceId: string, quantity: number) => { ok: boolean; reason?: string; total?: string };
  /** РћРїР»Р°С‚РёС‚СЊ СЃС‡С‘С‚ Р·Р° РѕР±СЃР»СѓР¶РёРІР°РЅРёРµ СЃРІРѕРµРіРѕ РїР°СЂРєР° (СЂР°СЃС…РѕРґРЅРёРєРё fuel/parts/lubricants). */
  payFleetInvoice: (warehouseId: string) => { ok: boolean; reason?: string };
    // ========== РџР РћРР—Р’РћР”РЎРўР’Рђ Р РћР¤РРЎРќР«Р• РљРћРњРџРђРќРР ==========
  /** РћС‚РєСЂС‹С‚СЊ РїСЂРѕРёР·РІРѕРґСЃС‚РІРѕ РІ РєСѓРїР»РµРЅРЅРѕРј РїСЂРѕРјРїРѕРјРµС‰РµРЅРёРё. */
  openProduction: (premisesId: string, productionId: string) => { ok: boolean; reason?: string };
  /** РћС‚РєСЂС‹С‚СЊ РѕС„РёСЃРЅСѓСЋ РєРѕРјРїР°РЅРёСЋ РІ РєСѓРїР»РµРЅРЅРѕРј РѕС„РёСЃРµ. */
  openOfficeCompany: (officeId: string, companyId: string) => { ok: boolean; reason?: string };
  /** Р—Р°РєСЂС‹С‚СЊ РїСЂРѕРёР·РІРѕРґСЃС‚РІРѕ РёР»Рё РѕС„РёСЃРЅСѓСЋ РєРѕРјРїР°РЅРёСЋ (РїРѕРјРµС‰РµРЅРёРµ РѕСЃС‚Р°С‘С‚СЃСЏ Сѓ РёРіСЂРѕРєР°). */
  closeEnterprise: (enterpriseId: string) => { ok: boolean; reason?: string };
  /** Р§Р°СЃС‚РёС‡РЅРѕ РѕР±РЅРѕРІРёС‚СЊ РїРѕР»СЏ РїСЂРµРґРїСЂРёСЏС‚РёСЏ (СЃС‚СЂР°С…РѕРІРєР°, СЂР°СЃРїСЂРµРґРµР»РµРЅРёРµ РїСЂРѕРґСѓРєС†РёРё Рё С‚.Рї.). */
  updateEnterprise: (enterpriseId: string, patch: Partial<EnterpriseRuntime>) => void;
  /** РќР°Р·РЅР°С‡РёС‚СЊ РіРѕР»РѕРІРЅРѕР№ РѕС„РёСЃ (РёР»Рё СЃРЅСЏС‚СЊ, РїРµСЂРµРґР°РІ null). */
  setHeadOffice: (officeId: string | null) => void;
  /** Р Р°СЃРїСЂРµРґРµР»РµРЅРёРµ РїСЂРѕРґСѓРєС†РёРё РїСЂРѕРёР·РІРѕРґСЃС‚РІР°: resourceId в†’ {toWarehouse, toSell}. */
  setProductionDistribution: (
    enterpriseId: string,
    resourceId: string,
    toWarehouse: number,
    toSell: number,
  ) => void;
    /** РќР°РЅСЏС‚СЊ СЃРѕС‚СЂСѓРґРЅРёРєР° РІ РїСЂРµРґРїСЂРёСЏС‚РёРµ (РїСЂРѕРёР·РІРѕРґСЃС‚РІРѕ РёР»Рё РѕС„РёСЃРЅСѓСЋ РєРѕРјРїР°РЅРёСЋ). */
  hireEnterpriseEmployee: (
    enterpriseId: string,
    role: EmployeeRole,
  ) => { ok: boolean; reason?: string };
    linkWarehouseToEnterprise: (enterpriseId: string, warehouseId: string) => { ok: boolean; reason?: string };
  unlinkWarehouseFromEnterprise: (enterpriseId: string) => void;
  /** РЈРІРѕР»РёС‚СЊ СЃРѕС‚СЂСѓРґРЅРёРєР° РїСЂРµРґРїСЂРёСЏС‚РёСЏ. */
  dismissEnterpriseEmployee: (employeeId: string) => void;
    /** РџСЂРёРІСЏР·Р°С‚СЊ Р±РёР·РЅРµСЃ Рє СЃРєР»Р°РґСѓ (РґР»СЏ РѕРїС‚Р° Рё Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё). */
  linkWarehouseToBusiness: (businessId: string, warehouseId: string) => { ok: boolean; reason?: string };
  /** РћС‚РІСЏР·Р°С‚СЊ Р±РёР·РЅРµСЃ РѕС‚ СЃРєР»Р°РґР° (РІРµСЂРЅСѓС‚СЊ Рє СЂРѕР·РЅРёС†Рµ). */
  unlinkWarehouseFromBusiness: (businessId: string) => void;

  // ========== РђР Р•РќР”Рђ РќР•Р”Р’РР–РРњРћРЎРўР ==========
  togglePropertyMode: (propertyId: string) => void;
  findTenants: (propertyId: string) => void;
  acceptTenant: (propertyId: string, offerId: string) => { ok: boolean; reason?: string };
  evictTenant: (propertyId: string) => { ok: boolean; reason?: string };
  /** РЈРІРѕР»РёС‚СЊ СЃРѕС‚СЂСѓРґРЅРёРєР° РїРѕ id. */
  dismissEmployee: (employeeId: string) => void;
    // ========== РќРћР’РћР• (Р‘Р»РѕРє 8: РЎРѕР±С‹С‚РёСЏ Рё РєРѕРЅС‚СЂР°РєС‚С‹) ==========
  /** РђРєС‚РёРІРЅС‹Рµ СЃРѕР±С‹С‚РёСЏ (СЃ РґР°С‚РѕР№ РѕРєРѕРЅС‡Р°РЅРёСЏ). */
  activeEvents: ActiveEvent[];
  /** РќРѕРІРѕСЃС‚РЅР°СЏ Р»РµРЅС‚Р° (С…СЂР°РЅРёС‚СЃСЏ 12 РёРіСЂРѕРІС‹С… РјРµСЃСЏС†РµРІ). */
  news: NewsItem[];
  /** Р’СЃРµ РєРѕРЅС‚СЂР°РєС‚С‹ (РґРѕСЃС‚СѓРїРЅС‹Рµ / Р°РєС‚РёРІРЅС‹Рµ / Р·Р°РІРµСЂС€С‘РЅРЅС‹Рµ / РїСЂРѕРІР°Р»РµРЅРЅС‹Рµ). */
  contracts: ContractRuntime[];

  /** РџСЂРёРЅСЏС‚СЊ РєРѕРЅС‚СЂР°РєС‚ (available в†’ active). */
  acceptContract: (contractId: string) => void;
  /** Р”РѕСЃС‚Р°РІРёС‚СЊ С‚РѕРІР°СЂ РїРѕ РєРѕРЅС‚СЂР°РєС‚Сѓ СЃ СѓРєР°Р·Р°РЅРЅРѕРіРѕ СЃРєР»Р°РґР°. */
  deliverContract: (
    contractId: string,
    quantity: number,
    warehouseId: string,
  ) => { ok: boolean; reason?: string; deliveredNow?: number; completed?: boolean };

  /** РћР±СЂР°Р±РѕС‚Р°С‚СЊ РїСЂРёР±С‹С‚РёРµ РґРѕСЃС‚Р°РІРѕРє Рє СѓРєР°Р·Р°РЅРЅРѕРјСѓ РјРµСЃСЏС†Сѓ. Р’С‹Р·С‹РІР°РµС‚СЃСЏ РёР· onCompletedMonths. */
  tickDeliveries: (currentMonth: number) => void;

  /** РћС‚РєСЂС‹С‚СЊ Р±РёР·РЅРµСЃ РїРѕ defId. premisesMode вЂ” rent РёР»Рё owned. */
  openBusiness: (
    defId: string,
    premisesMode: 'rent' | 'owned',
    operatingCapital: number,
  ) => { ok: boolean; reason?: string };

  /** РџРѕРІС‹СЃРёС‚СЊ СѓСЂРѕРІРµРЅСЊ Р±РёР·РЅРµСЃР° (СѓР»СѓС‡С€РµРЅРёРµ). */
  upgradeBusinessRuntime: (instanceId: string) => { ok: boolean; reason?: string };

  /** РџРµСЂРµРІРµСЃС‚Рё РґРµРЅСЊРіРё РёР· Р±РёР·РЅРµСЃР° РІ РѕСЃРЅРѕРІРЅРѕР№ РєРѕС€РµР»С‘Рє. */
  withdrawFromBusiness: (instanceId: string, amount: number) => { ok: boolean; reason?: string };
    /** РџРѕРїРѕР»РЅРёС‚СЊ РєР°СЃСЃСѓ Р±РёР·РЅРµСЃР° РёР· РєРѕС€РµР»СЊРєР° РёРіСЂРѕРєР°. */
  addToBusinessCash: (instanceId: string, amount: number) => { ok: boolean; reason?: string };
    /** РћС„РѕСЂРјРёС‚СЊ РєРѕСЂР·РёРЅСѓ РёР· РћРїС‚РѕРІРѕРіРѕ РјР°РіР°Р·РёРЅР°. mode: 'retail' | 'wholesale'. */
  checkoutCart: (
    items: Array<{ resourceId: string; quantity: number }>,
    mode: 'retail' | 'wholesale',
    target: { type: 'warehouse'; warehouseId: string } | { type: 'business'; businessId: string },
  ) => { ok: boolean; reason?: string; total?: string };
  /** Р—Р°С…РІР°С‚РёС‚СЊ СЃРЅРёРјРѕРє С‚РµРєСѓС‰РµРіРѕ РєР°РїРёС‚Р°Р»Р° Р·Р° С‚РµРєСѓС‰РёР№ РёРіСЂРѕРІРѕР№ РјРµСЃСЏС†. */
  captureCapitalSnapshot: () => void;
  
  // ========== РРіСЂРѕРІРѕРµ РІСЂРµРјСЏ (GDD v2.0 В§3.1: 1 С…РѕРґ = 1 РјРµСЃСЏС†) ==========
  onCompletedMonths: (completedMonths: number[]) => void;

  /** Р—Р°РІРµСЂС€РёС‚СЊ С‚РµРєСѓС‰РёР№ РјРµСЃСЏС†: Р¤Р°Р·Р° 3 (Р·Р°РєСЂС‹С‚РёРµ) в†’ Р¤Р°Р·Р° 1 (РЅРѕРІС‹Р№ РјРµСЃСЏС†, СЂС‹РЅРѕРє). */
  endTurn: () => void;

  /** РњРµСЃСЏС‡РЅР°СЏ РїРµСЂРµРѕС†РµРЅРєР° Р°РєС†РёР№. РћРґРёРЅ РІС‹Р·РѕРІ РЅР° С…РѕРґ (РёР· endTurn). */
  tickMarketPrices: () => void;    // ========== РќРћР’РћР• (Р‘Р»РѕРє 9: РќРѕРІС‹Р№ СЂС‹РЅРѕРє Р°РєС†РёР№) ==========
  /** РџРѕР»РЅРѕС†РµРЅРЅС‹Р№ СЂС‹РЅРѕРє 80 РєРѕРјРїР°РЅРёР№ (MarketCompany РёР· domain). */
  marketCompanies: MarketCompany[];
  /** РРЅРґРµРєСЃ РїРѕСЃР»РµРґРЅРµРіРѕ РјРµСЃСЏС‡РЅРѕРіРѕ С‚РёРєР° СЂС‹РЅРєР° (== totalGameMonths РЅР° РјРѕРјРµРЅС‚ С‚РёРєР°). */
  lastMarketTickIndex: number;    // ========== РќРћР’РћР• (Р‘Р»РѕРє 10: РљРѕРЅРєСѓСЂРµРЅС‚С‹ Рё СЂРµР№С‚РёРЅРі) ==========
  /** РђРєС‚РёРІРЅС‹Рµ NPC-РєРѕРЅРєСѓСЂРµРЅС‚С‹ (РЅРµ Р±РѕР»РµРµ 20). */
  competitors: CompetitorRuntime[];
  /** РљСЂРµРґРёС‚С‹ РёРіСЂРѕРєР° (Р°РєС‚РёРІРЅС‹Рµ, РїРѕРіР°С€РµРЅРЅС‹Рµ, РґРµС„РѕР»С‚РЅС‹Рµ). */
  loans: LoanRuntime[];
  /** РљСЂРµРґРёС‚РЅС‹Р№ СЂРµР№С‚РёРЅРі (0вЂ“1000). */
  creditScore: number;
    // ========== РќРћР’РћР• (Р‘Р»РѕРє 12: Р¤РѕРЅРґС‹, РѕР±Р»РёРіР°С†РёРё, РјРµС‚Р°Р»Р»С‹) ==========
  funds: FundPosition[];
  bonds: BondPosition[];
  metals: MetalPosition[];

  /** РџРѕРїРѕР»РЅРёС‚СЊ С„РѕРЅРґ. */
  buyFund: (
    fundId: string,
    amount: number,
  ) => { ok: boolean; reason?: string };

  /** Р’С‹РІРµСЃС‚Рё СЃСЂРµРґСЃС‚РІР° РёР· С„РѕРЅРґР°. */
  withdrawFund: (
    fundId: string,
    amount: number,
  ) => { ok: boolean; reason?: string };

  /** РљСѓРїРёС‚СЊ РѕР±Р»РёРіР°С†РёРё. */
  buyBond: (
    bondId: string,
    quantity: number,
  ) => { ok: boolean; reason?: string };

  /** РљСѓРїРёС‚СЊ РјРµС‚Р°Р»Р» РЅР° СЃСѓРјРјСѓ (РІ СЂСѓР±Р»СЏС…). */
  buyMetal: (
    metalId: string,
    amount: number,
  ) => { ok: boolean; reason?: string };

  /** РџСЂРѕРґР°С‚СЊ РјРµС‚Р°Р»Р». */
  sellMetal: (
    metalId: string,
    quantity: number,
  ) => { ok: boolean; reason?: string };

  /** РњРµСЃСЏС‡РЅР°СЏ РїСЂРёР±С‹Р»СЊ РёРіСЂРѕРєР° (Р±Р°Р·Р° РґР»СЏ СЂР°СЃС‡С‘С‚Р° РєСЂРµРґРёС‚РЅРѕРіРѕ Р»РёРјРёС‚Р°). */
  getMonthlyProfit: () => Money;

  /** РљРѕСЌС„С„РёС†РёРµРЅС‚ Р»РёРјРёС‚Р° РїРѕ С‚РµРєСѓС‰РµРјСѓ СЂРµР№С‚РёРЅРіСѓ. */
  getCreditRatingCoefficient: () => number;
  /** РџРѕРїРѕР»РЅРёС‚СЊ РЅР°РєРѕРїРёС‚РµР»СЊРЅС‹Р№ СЃС‡С‘С‚. */
  depositToSavings: (amount: number) => { ok: boolean; reason?: string };
  /** РЎРЅСЏС‚СЊ СЃ РЅР°РєРѕРїРёС‚РµР»СЊРЅРѕРіРѕ СЃС‡С‘С‚Р° (РїСЂРѕС†РµРЅС‚С‹ СЃРѕС…СЂР°РЅСЏСЋС‚СЃСЏ). */
  withdrawFromSavings: (amount: number) => { ok: boolean; reason?: string };
  /** РћС‚РєСЂС‹С‚СЊ СЃСЂРѕС‡РЅС‹Р№ РІРєР»Р°Рґ (max 10 Р°РєС‚РёРІРЅС‹С…). */
  openFixedDeposit: (amount: number, termMonths: number) => { ok: boolean; reason?: string };
  /** Р—Р°РєСЂС‹С‚СЊ СЃСЂРѕС‡РЅС‹Р№ РІРєР»Р°Рґ РґРѕСЃСЂРѕС‡РЅРѕ (С‚РѕР»СЊРєРѕ С‚РµР»Рѕ, Р±РµР· %). */
  closeFixedDeposit: (id: string) => { ok: boolean; reason?: string };
  /** Р’Р·СЏС‚СЊ РєСЂРµРґРёС‚. Р’РѕР·РІСЂР°С‰Р°РµС‚ { ok, reason } РёР»Рё { ok, loan }. */
  applyForLoan: (
    amount: number,
    termMonths: number,
  ) => { ok: boolean; reason?: string };

  /** Р”РѕСЃСЂРѕС‡РЅРѕ РїРѕРіР°СЃРёС‚СЊ Р°РєС‚РёРІРЅС‹Р№ РєСЂРµРґРёС‚. */
  repayLoanEarly: () => { ok: boolean; reason?: string };

  /** РўРµРєСѓС‰РёР№ С‡РёСЃС‚С‹Р№ РєР°РїРёС‚Р°Р» РёРіСЂРѕРєР° (Money). */
  getPlayerCapital: () => Money;

  /** Р РµР№С‚РёРЅРі: РёРіСЂРѕРє + С‚РѕРї-N РєРѕРјРїР°РЅРёР№ РїРѕ РєР°РїРёС‚Р°Р»Сѓ. */
  getCompanyRating: (limit?: number) => RatingRow[];
  /** РџРѕСЂС‚С„РµР»СЊ РёРіСЂРѕРєР° РІ РЅРѕРІРѕР№ РјРѕРґРµР»Рё. */
  marketPositions: StockPosition[];
  /** РРЅРґРµРєСЃ РјРёРЅСѓС‚РЅРѕРіРѕ С‚РёРєР° (РґР»СЏ РёСЃС‚РѕСЂРёРё PricePoint). */
  marketTickMinuteIndex: number;

  /** РљСѓРїРёС‚СЊ Р°РєС†РёРё РїРѕ companyId (РЅРѕРІС‹Р№ РјРµС‚РѕРґ). */
  buyShares: (companyId: string, shares: number) => { ok: boolean; reason?: string };
  /** РџСЂРѕРґР°С‚СЊ Р°РєС†РёРё РїРѕ companyId. */
  sellShares: (companyId: string, shares: number) => { ok: boolean; reason?: string; profit?: string };
  // TODO(Р‘Р»РѕРє 1): СѓРґР°Р»РёС‚СЊ Р±СѓСЃС‚РµСЂС‹. РўР— Р·Р°РїСЂРµС‰Р°РµС‚ Р±СѓСЃС‚РµСЂС‹ РІ РёРіСЂРµ.
  // Р РµС„Р°РєС‚РѕСЂРёРЅРі store, СѓРґР°Р»РµРЅРёРµ РїРѕР»РµР№ Рё СЃРІСЏР·Р°РЅРЅРѕРіРѕ UI вЂ” Р‘Р»РѕРє 1.

  // actions  // TODO(Р‘Р»РѕРє 1): СѓРґР°Р»РёС‚СЊ РѕС„С„Р»Р°Р№РЅ-РґРѕС…РѕРґ. РўР— Р·Р°РїСЂРµС‰Р°РµС‚ РѕС„С„Р»Р°Р№РЅ-РїСЂРѕРіСЂРµСЃСЃ.
  // Р РµС„Р°РєС‚РѕСЂРёРЅРі store, СѓРґР°Р»РµРЅРёРµ РїРѕР»РµР№ Рё СЃРІСЏР·Р°РЅРЅРѕРіРѕ UI вЂ” Р‘Р»РѕРє 1.
  buyProperty: (id: string) => void;
  buyTransport: (id: string) => void;
  claimQuest: (id: string) => void;
  claimAchievement: (id: string) => void;
  setCompanyName: (name: string) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleSetting: (key: 'sound' | 'haptics') => void;
  setSetting: <K extends keyof GameState['settings']>(
    key: K,
    value: GameState['settings'][K]
  ) => void;
  toggleFavorite: (id: string) => void;
  currentCareerId: string | null;
careerProgress: Record<string, CareerProgress>;
  energy: number;
lastRestMonth: number;
  /** Р›РёС‡РЅС‹Р№ РёРЅРІРµРЅС‚Р°СЂСЊ: { foodId: quantity }. РћС‚РґРµР»СЊРЅРѕ РѕС‚ СЃРєР»Р°РґР° Р±РёР·РЅРµСЃРѕРІ. */
  personalInventory: Record<string, number>;
changeCareer: (careerId: string) => void;
workCareer: () => { ok: boolean; reason?: string };
rest: () => { ok: boolean; reason?: string };
  /** РљСѓРїРёС‚СЊ Р±Р»СЋРґРѕ РІ В«Р”РѕСЃС‚Р°РІРєРµ РЅР° РґРѕРјВ» (РєР»Р°РґС‘С‚ РІ Р»РёС‡РЅС‹Р№ РёРЅРІРµРЅС‚Р°СЂСЊ). */
  buyFoodItem: (foodId: string, quantity: number) => { ok: boolean; reason?: string };
  /** РЎСЉРµСЃС‚СЊ Р±Р»СЋРґРѕ РёР· РёРЅРІРµРЅС‚Р°СЂСЏ вЂ” РІРѕСЃСЃС‚Р°РЅР°РІР»РёРІР°РµС‚ СЌРЅРµСЂРіРёСЋ. */
  consumeFoodItem: (foodId: string) => { ok: boolean; reason?: string };
  pushNotification: (text: string) => void;
  dismissNotification: (id: string) => void;
  /** [РћС‚Р»Р°РґРєР°] РћС‡РёСЃС‚РёС‚СЊ Р¶СѓСЂРЅР°Р» РїСЂРѕС†РµСЃСЃРѕРІ. */
  clearProcessLog: () => void;
  refreshQuestsIfNeeded: () => void;

  // DevTools actions
  addBalance: (amount: number) => void;
  hardReset: () => void;
    /** Р—Р°РїРёСЃР°С‚СЊ РґРѕС…РѕРґ/СЂР°СЃС…РѕРґ РёРіСЂРѕРєР°. РћР±РЅРѕРІР»СЏРµС‚ balanceDecimal, balance Рё Р¶СѓСЂРЅР°Р». */
  recordTransaction: (input: {
    direction: LedgerDirection;
    amount: Money | number;
    category: string;
    description: string;
    allowNegative?: boolean;
    relatedEntityId?: string;
  }) => { ok: boolean; reason?: string };

  /** РџРѕР»СѓС‡РёС‚СЊ РґРѕС…РѕРґ/СЂР°СЃС…РѕРґ Р·Р° РјРµСЃСЏС† РёР· Р¶СѓСЂРЅР°Р»Р°. */
  getMonthLedger: (monthIndex: number) => {
    income: Money;
    expenses: Money;
    net: Money;
    entries: LedgerEntry[];
  };
    /** Р”РѕС…РѕРґ/СЂР°СЃС…РѕРґ Р·Р° РјРµСЃСЏС†, СЃРіСЂСѓРїРїРёСЂРѕРІР°РЅРЅС‹Рµ РїРѕ РєР°С‚РµРіРѕСЂРёСЏРј. */
  getMonthLedgerByCategory: (monthIndex: number) => {
    income: Record<string, Money>;
    expenses: Record<string, Money>;
  };
  
  // ========== РќРћР’РћР• (Р‘Р»РѕРє 1: РРіСЂРѕРІРѕРµ РІСЂРµРјСЏ) ==========
  /** Р’РѕР·РІСЂР°С‰Р°РµС‚ payload СЃРѕС…СЂР°РЅРµРЅРёСЏ (РІСЃРµ РґР°РЅРЅС‹Рµ Р±РµР· С„СѓРЅРєС†РёР№). */
  getSavePayload: () => Record<string, unknown>;
  saveGame: () => void;
  loadGame: (saveData: any) => void;
}
