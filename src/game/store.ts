import { create } from 'zustand';
import { toast } from 'sonner';
import { CAREERS_BY_ID } from '../data/careers';
import { useClockStore } from './simulation/clockStore';
import { getMonthLabel } from './simulation/clock';
import { tickMarket } from './market/marketEngine';
import { computeHealthIndex } from './market/health';
import { getEventExpectationFactor } from './events/eventEngine';
import {
  getNpcUnitPrice,
  getB2BUnitPrice,
  getDumpUnitPrice,
  getExternalDeliveryFee,
  type PriceContext,
} from './economy/pricing';
import { isFleetOperational, settleFleetInvoice } from './logistics/fleet';
import {
  buildCapexPlan,
  getCapexPackage,
  getCapexDiscount,
  consumeCapexFromWarehouses,
} from './economy/capex';
import { REAL_ESTATE } from '../data/realEstate';
import { TRANSPORT } from '../data/transport';
import { runMonthlyProcessors } from './simulation/processors';
import { calculateCapital } from './economy/capital';
import { buildMarketCompanies } from './market/build';
import { BALANCE } from './config/balance';
import { BUSINESSES } from '../data/businesses';
import { PRODUCTIONS_BY_ID } from '../data/productions';
import { OFFICE_COMPANIES_BY_ID } from '../data/officeCompanies';
import { buyShares, sellShares, type TradePolicy } from './market/trading';
import { getOfficeBonuses } from './selectors';
import { TAXES } from './config/taxes';
import { EMPLOYEE_ROLES_BY_ID, isManagementRole, computeWorkerSalaries } from '../data/employees';
import { getRemainingNpcDemand } from './economy/npcDemand';
import { trimProcessLog } from './debug/processLog';

import type { WarehouseRuntime, WarehouseEmployee, WarehouseRole, RentalOffer } from './domain/warehouseTypes';
import type { EnterpriseRuntime } from './domain/enterpriseTypes';
import type { Money, Warehouse, PendingDelivery, EmployeeRuntime, EmployeeRole, FixedDeposit, CapitalSnapshot } from './domain/types';
import {
  hireEmployee as hireEmployeeEngine,
  dismissEmployee as dismissEmployeeEngine,
} from './staff/employeeEngine';
import { acceptContract as acceptContractEngine, deliverContractGoods } from './contracts/contractEngine';
import {
  businessDefToRuntime,
  findDefForRuntime,
} from './business/adapters';
import { RESOURCES_BY_ID } from '../data/resources';
import {
  getDepositMonthlyRate,
  type DepositTermMonths,
} from '../data/deposits';
import { FOOD_ITEMS_BY_ID } from '../data/food';
import {
  createLoan,
  repayLoanEarly as repayLoanEarlyEngine,
} from './finance/creditEngine';
import {
  addMoneyToFund,
  withdrawFromFund as withdrawFromFundEngine,
} from './finance/investmentEngine';
import {
  FUND_DEFINITIONS_BY_ID,
  BOND_DEFINITIONS_BY_ID,
  getMetalDef,
  createMetalPosition,
} from './finance/adapters';
import { creditBandFor } from './config/credit';
import {
  moneyAdd,
  moneySub,
  moneyToNumber,
  toDecimal,
  formatMoney,
} from './domain/money';
import { getCompanyLevel, getCompanyRating } from './selectors';
import { ACHIEVEMENTS, pickDailyQuests, QUEST_POOL } from './questsAndAchievements';
import { saveToStorage } from './persistence/save';
import { browserStorage } from './persistence/browserStorage';
import { applyWalletTransaction } from './economy/ledger';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

import type { GameState, Notification } from './store-types';
export type { GameState, Notification };

const TRADE_POLICY: TradePolicy = {
  commissionRate: TAXES.brokerFee,
  capitalGainsTaxRate: TAXES.realizedStockProfit,
};
/**
 * Р’Р·РІРµС€РµРЅРЅС‹Р№ РІС‹Р±РѕСЂ РЅР°РіСЂР°РґС‹ РёР· РїСѓР»Р° РєРµР№СЃР°.
 * Р’РѕР·РІСЂР°С‰Р°РµС‚ { type, amount, cosmeticId? } РёР»Рё null.
 */
export const useGameStore = create<GameState>()((set, get) => ({
  companyName: 'РњРѕСЏ РРјРїРµСЂРёСЏ',
  avatarEmoji: 'рџЏў',
  balance: 100_000,
  balanceDecimal: '100000',
  financeJournal: [],
  financeJournalKeepMonths: 24,
  processLog: [],
  processLogKeepMonths: 12,
  bitcoins: 0,
  bankDeposit: 0,
  totalEarned: 0,
  lifetimeGames: 0,
  lifetimeUpgrades: 0,
  registeredAt: Date.now(),
  ownedProperty: [],
  ownedTransport: [],
  quests: pickDailyQuests(Date.now()),
  questsDate: todayKey(),
  achievementsClaimed: [],
  settings: { theme: 'dark', sound: true, haptics: true },
  notifications: [],
  // TODO(Р‘Р»РѕРє 1): СѓРґР°Р»РёС‚СЊ РѕС„С„Р»Р°Р№РЅ-РґРѕС…РѕРґ. РўР— Р·Р°РїСЂРµС‰Р°РµС‚ РѕС„С„Р»Р°Р№РЅ-РїСЂРѕРіСЂРµСЃСЃ.
  // Р РµС„Р°РєС‚РѕСЂРёРЅРі store, СѓРґР°Р»РµРЅРёРµ РїРѕР»РµР№ Рё СЃРІСЏР·Р°РЅРЅРѕРіРѕ UI вЂ” Р‘Р»РѕРє 1.
  favoriteBusinesses: [],
  currentCareerId: null,
  careerProgress: {},
  energy: 100,
  lastRestMonth: -1,
  personalInventory: {},
  capitalSnapshots: [],
  businesses: [],
  warehouses: [],
  propertyMode: {},
  activeRentalOffers: {},
  rentedProperties: {},
  enterprises: [],
  headOfficeId: null,
  pendingDeliveries: [],
  employees: [],
  activeEvents: [],
  news: [],
  contracts: [],
  marketCompanies: buildMarketCompanies(),
  marketPositions: [],
  marketTickMinuteIndex: 0,
  competitors: [],
  loans: [],
  creditScore: 100,
  funds: [],
  bonds: [],
  metals: [],
  // TODO(Р‘Р»РѕРє 1): СѓРґР°Р»РёС‚СЊ Р±СѓСЃС‚РµСЂС‹. РўР— Р·Р°РїСЂРµС‰Р°РµС‚ Р±СѓСЃС‚РµСЂС‹ РІ РёРіСЂРµ.
  // Р РµС„Р°РєС‚РѕСЂРёРЅРі store, СѓРґР°Р»РµРЅРёРµ РїРѕР»РµР№ Рё СЃРІСЏР·Р°РЅРЅРѕРіРѕ UI вЂ” Р‘Р»РѕРє 1.
  totalGameMonths: 0,
  lastMarketTickIndex: 0,
  savingsBalance: '0',
  fixedDeposits: [],
  gameOver: false,
  monthlyNpcSold: {},
  marketIndex: 1,

  pushNotification: (text) =>
    set((s) => ({
      notifications: [{ id: `${Date.now()}_${Math.random()}`, text, timestamp: Date.now() }, ...s.notifications].slice(0, 30),
    })),

  // ========== Р‘Р›РћРљ 1: РћР±СЂР°Р±РѕС‚РєР° Р·Р°РІРµСЂС€РµРЅРёСЏ РёРіСЂРѕРІС‹С… РјРµСЃСЏС†РµРІ ==========
onCompletedMonths: (completedMonths) => {
  if (completedMonths.length === 0) return;

  const targetMonth = Math.max(...completedMonths);
  // Р’РђР–РќРћ: РѕР±РЅРѕРІР»СЏРµРј РјРµСЃСЏС† Р”Рћ РїСЂРѕС†РµСЃСЃРѕСЂРѕРІ, С‡С‚РѕР±С‹ recordTransaction,
  // captureCapitalSnapshot Рё cooldown'С‹ (СЂР°Р±РѕС‚Р°, РѕС‚РґС‹С…, РєРѕРЅС‚СЂР°РєС‚С‹, РєСЂРµРґРёС‚С‹)
  // СЂР°Р±РѕС‚Р°Р»Рё СЃ РїСЂР°РІРёР»СЊРЅС‹Рј monthIndex.
  set({ totalGameMonths: targetMonth });

    get().tickDeliveries(targetMonth);

    const next = runMonthlyProcessors(get(), completedMonths);
    // [РћС‚Р»Р°РґРєР°] РћР±СЂРµР·Р°РµРј Р¶СѓСЂРЅР°Р» РїСЂРѕС†РµСЃСЃРѕРІ: С‚РѕР»СЊРєРѕ РїРѕСЃР»РµРґРЅРёРµ processLogKeepMonths.
    const trimmed = trimProcessLog(next, targetMonth);
    set(trimmed);

    get().captureCapitalSnapshot();
  },
  // ========== РҐРћР” РР“Р РћРљРђ (GDD v2.0 В§3.1вЂ“3.3) ==========
  // РљРЅРѕРїРєР° В«Р—Р°РІРµСЂС€РёС‚СЊ РјРµСЃСЏС†В»: Р¤Р°Р·Р° 3 вЂ” Р·Р°РєСЂС‹С‚РёРµ РјРµСЃСЏС†Р° С‡РµСЂРµР· РїСЂРѕС†РµСЃСЃРѕСЂС‹,
  // Р·Р°С‚РµРј Р¤Р°Р·Р° 1 вЂ” РЅРѕРІС‹Р№ РјРµСЃСЏС†: РјРµСЃСЏС‡РЅР°СЏ РїРµСЂРµРѕС†РµРЅРєР° Р°РєС†РёР№, Р°РІС‚РѕСЃРѕС…СЂР°РЅРµРЅРёРµ.
  endTurn: () => {
    const s = get();
    if (s.gameOver) return;

    const closedMonth = useClockStore.getState().nextMonth();
    get().onCompletedMonths([closedMonth]);
    get().tickMarketPrices();
    get().saveGame();

    toast.success(getMonthLabel(closedMonth), {
      description: 'РњРµСЃСЏС† Р·Р°РєСЂС‹С‚. РћС‚С‡С‘С‚С‹ Рё СЂС‹РЅРѕРє РѕР±РЅРѕРІР»РµРЅС‹.',
    });
  },

  // ========== Р‘Р›РћРљ 9: РњРµСЃСЏС‡РЅС‹Р№ С‚РёРє СЂС‹РЅРєР° (12 С‚РёРєРѕРІ/РіРѕРґ, GDD В§3.1) ==========
  tickMarketPrices: () => {
    const s = get();
    const monthIndex = s.totalGameMonths;

    // РќРµ Р±РѕР»РµРµ РѕРґРЅРѕРіРѕ С‚РёРєР° РЅР° РёРіСЂРѕРІРѕР№ РјРµСЃСЏС†.
    if (monthIndex <= s.lastMarketTickIndex) return;

    const activeEvents = s.activeEvents ?? [];

    // в”Ђв”Ђ 1. [В§11.1] РџРµСЂРµСЃС‡С‘С‚ HealthIndex Рё РЅР°РєРѕРїР»РµРЅРёРµ СЃРёРіРЅР°Р»РѕРІ в”Ђв”Ђ
    const companiesWithHI = s.marketCompanies.map((c) => {
      const prevHI = c.healthIndex ?? computeHealthIndex(c);
      const newHI = computeHealthIndex(c);
      return { ...c, previousHealthIndex: prevHI, healthIndex: newHI };
    });

    const companySignals: Record<string, number> = {};
    for (const c of companiesWithHI) {
      const prevHI = c.previousHealthIndex ?? 1.0;
      const newHI = c.healthIndex ?? 1.0;

      // РџСЂРёСЂРѕСЃС‚ С†РµРЅС‹ РѕС‚ РёР·РјРµРЅРµРЅРёСЏ HI (0.50 в†’ 1.05 РґР°С‘С‚ Г—2.1 в†’ В§11.2)
      const hiReturn = prevHI > 0 ? newHI / prevHI - 1 : 0;

      // РџСЂРёСЂРѕСЃС‚ С†РµРЅС‹ РѕС‚ СЃРѕР±С‹С‚РёР№ (Р°РЅРѕРЅСЃ 65% + СЂРµР°Р»РёР·Р°С†РёСЏ 35% Г— HI)
      const efNow = getEventExpectationFactor(activeEvents, c.id, monthIndex, newHI);
      const efPrev = getEventExpectationFactor(activeEvents, c.id, monthIndex - 1, newHI);
      const eventReturn = efPrev > 0 ? efNow / efPrev - 1 : 0;

      const totalSignal = hiReturn + eventReturn;
      if (Math.abs(totalSignal) > 1e-6) {
        companySignals[c.id] = totalSignal;
      }
    }

    // в”Ђв”Ђ 2. РўРёРє СЂС‹РЅРєР° (С‚РѕР»СЊРєРѕ price/history вЂ” HI СѓР¶Рµ РїРµСЂРµСЃС‡РёС‚Р°РЅ) в”Ђв”Ђ
    const nextCompanies = tickMarket(companiesWithHI, {
      minuteIndex: monthIndex,
      monthIndex,
      companySignals,
    });

    set({
      marketCompanies: nextCompanies,
      lastMarketTickIndex: monthIndex,
      marketTickMinuteIndex: monthIndex,
    });
  },  // ========== Р‘Р›РћРљ 1: Р—Р°РіСЂСѓР·РєР° СЃРѕС…СЂР°РЅРµРЅРёСЏ ==========
  getSavePayload: () => {
    const s = get();
    const payload: Record<string, unknown> = {};
    for (const key of Object.keys(s)) {
      const value = (s as unknown as Record<string, unknown>)[key];
      if (typeof value !== 'function') {
        payload[key] = value;
      }
    }
    return payload;
  },
    // ========== Р’РљР›РђР”Р« ==========
  depositToSavings: (amount) => {
    const s = get();
    if (amount <= 0) return { ok: false, reason: 'РЎСѓРјРјР° РґРѕР»Р¶РЅР° Р±С‹С‚СЊ Р±РѕР»СЊС€Рµ 0' };
    if (moneyToNumber(s.balanceDecimal) < amount) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount,
      category: 'savings_deposit',
      description: 'РџРѕРїРѕР»РЅРµРЅРёРµ РЅР°РєРѕРїРёС‚РµР»СЊРЅРѕРіРѕ СЃС‡С‘С‚Р°',
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set((st) => ({
      savingsBalance: moneyAdd(st.savingsBalance, String(amount)),
    }));
    return { ok: true };
  },

  withdrawFromSavings: (amount) => {
    const s = get();
    if (amount <= 0) return { ok: false, reason: 'РЎСѓРјРјР° РґРѕР»Р¶РЅР° Р±С‹С‚СЊ Р±РѕР»СЊС€Рµ 0' };
    if (Number(s.savingsBalance) < amount) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РЅР° СЃС‡С‘С‚Рµ' };
    }

    const tx = get().recordTransaction({
      direction: 'income',
      amount,
      category: 'savings_withdraw',
      description: 'РЎРЅСЏС‚РёРµ СЃ РЅР°РєРѕРїРёС‚РµР»СЊРЅРѕРіРѕ СЃС‡С‘С‚Р°',
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set((st) => ({
      savingsBalance: moneySub(st.savingsBalance, String(amount)),
    }));
    return { ok: true };
  },

  openFixedDeposit: (amount, termMonths) => {
    const s = get();
    if (amount <= 0) return { ok: false, reason: 'РЎСѓРјРјР° РґРѕР»Р¶РЅР° Р±С‹С‚СЊ Р±РѕР»СЊС€Рµ 0' };
    if (![3, 6, 12].includes(termMonths)) {
      return { ok: false, reason: 'РЎСЂРѕРє: 3, 6 РёР»Рё 12 РјРµСЃСЏС†РµРІ' };
    }
    if (s.fixedDeposits.length >= 10) {
      return { ok: false, reason: 'РњР°РєСЃРёРјСѓРј 10 Р°РєС‚РёРІРЅС‹С… РІРєР»Р°РґРѕРІ' };
    }
    if (moneyToNumber(s.balanceDecimal) < amount) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    // [В§10.2] РЎС‚Р°РІРєР° СЃС‚СЂРѕРіРѕ РёР· DEPOSIT_RATES_BY_TERM (0.5 / 0.7 / 0.9 %/РјРµСЃ).
    const term = termMonths as DepositTermMonths;
    const monthlyRate = getDepositMonthlyRate(term);

    const tx = get().recordTransaction({
      direction: 'expense',
      amount,
      category: 'deposit_open',
      description: `РЎСЂРѕС‡РЅС‹Р№ РІРєР»Р°Рґ РЅР° ${termMonths} РјРµСЃ`,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    const deposit: FixedDeposit = {
      id: `dep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      amount: String(amount),
      termMonths: term,
      monthsLeft: term,
      monthlyRate,
    };

    set((st) => ({ fixedDeposits: [...st.fixedDeposits, deposit] }));
    toast.success(`Р’РєР»Р°Рґ РѕС‚РєСЂС‹С‚: ${formatMoney(String(amount))}`, {
      description: `РЎСЂРѕРє ${termMonths} РјРµСЃ В· +${(monthlyRate * 100).toFixed(1)}%/РјРµСЃ`,
    });
    return { ok: true };
  },

  closeFixedDeposit: (id) => {
    const s = get();
    const deposit = s.fixedDeposits.find((d) => d.id === id);
    if (!deposit) return { ok: false, reason: 'Р’РєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };

    const tx = get().recordTransaction({
      direction: 'income',
      amount: deposit.amount,
      category: 'deposit_close_early',
      description: 'Р”РѕСЃСЂРѕС‡РЅРѕРµ Р·Р°РєСЂС‹С‚РёРµ РІРєР»Р°РґР° (Р±РµР· %)',
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set((st) => ({
      fixedDeposits: st.fixedDeposits.filter((d) => d.id !== id),
    }));
    toast.info('Р’РєР»Р°Рґ Р·Р°РєСЂС‹С‚ РґРѕСЃСЂРѕС‡РЅРѕ', {
      description: 'РџСЂРѕС†РµРЅС‚С‹ РЅРµ РЅР°С‡РёСЃР»РµРЅС‹',
    });
    return { ok: true };
  },

    buyFund: (fundId, amount) => {
    const s = get();
    const def = FUND_DEFINITIONS_BY_ID[fundId];
    if (!def) return { ok: false, reason: 'Р¤РѕРЅРґ РЅРµ РЅР°Р№РґРµРЅ' };
    if (amount <= 0) return { ok: false, reason: 'РЎСѓРјРјР° РґРѕР»Р¶РЅР° Р±С‹С‚СЊ Р±РѕР»СЊС€Рµ 0' };
    if (moneyToNumber(s.balanceDecimal) < amount) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount,
      category: 'fund_deposit',
      description: `Р¤РѕРЅРґ: ${def.name}`,
      relatedEntityId: fundId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    const existing = s.funds.find((f) => f.fundId === fundId);
    const nextPosition = addMoneyToFund(existing, fundId, String(amount));

    const newFunds = existing
      ? s.funds.map((f) => (f.fundId === fundId ? nextPosition : f))
      : [...s.funds, nextPosition];

    set({ funds: newFunds });
    return { ok: true };
  },

  withdrawFund: (fundId, amount) => {
    const s = get();
    const existing = s.funds.find((f) => f.fundId === fundId);
    if (!existing) return { ok: false, reason: 'Р¤РѕРЅРґ РЅРµ РЅР°Р№РґРµРЅ РІ РїРѕСЂС‚С„РµР»Рµ' };
    if (amount <= 0) return { ok: false, reason: 'РЎСѓРјРјР° РґРѕР»Р¶РЅР° Р±С‹С‚СЊ Р±РѕР»СЊС€Рµ 0' };

    const result = withdrawFromFundEngine(existing, String(amount));
    if (!result.ok) return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ РІ С„РѕРЅРґРµ' };

    const tx = get().recordTransaction({
      direction: 'income',
      amount: result.withdrawn,
      category: 'fund_withdraw',
      description: `Р’С‹РІРѕРґ РёР· С„РѕРЅРґР°`,
      relatedEntityId: fundId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    const newFunds = s.funds
      .map((f) => (f.fundId === fundId ? result.position : f))
      .filter((f) => Number(f.currentValue) > 0);

    set({ funds: newFunds });
    return { ok: true };
  },

  buyBond: (bondId, quantity) => {
    const s = get();
    const def = BOND_DEFINITIONS_BY_ID[bondId];
    if (!def) return { ok: false, reason: 'РћР±Р»РёРіР°С†РёСЏ РЅРµ РЅР°Р№РґРµРЅР°' };
    if (quantity <= 0) return { ok: false, reason: 'РљРѕР»РёС‡РµСЃС‚РІРѕ > 0' };

    const totalCost = Number(def.purchasePrice) * quantity;
    if (moneyToNumber(s.balanceDecimal) < totalCost) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: totalCost,
      category: 'bond_buy',
      description: `РћР±Р»РёРіР°С†РёРё: ${def.name} Г— ${quantity}`,
      relatedEntityId: bondId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    const existing = s.bonds.find((b) => b.bondId === bondId);
    if (existing) {
      set({
        bonds: s.bonds.map((b) =>
          b.bondId === bondId
            ? {
                ...b,
                quantity: b.quantity + quantity,
                currentValue: String(
                  Number(b.currentValue) + Number(def.faceValue) * quantity,
                ),
              }
            : b,
        ),
      });
    } else {
      set({
        bonds: [
          ...s.bonds,
          {
            bondId,
            quantity,
            currentValue: String(Number(def.faceValue) * quantity),
            monthsToMaturity: def.maturityMonths,
          },
        ],
      });
    }

    return { ok: true };
  },

  buyMetal: (metalId, amount) => {
    const s = get();
    const def = getMetalDef(metalId);
    if (!def) return { ok: false, reason: 'РњРµС‚Р°Р»Р» РЅРµ РЅР°Р№РґРµРЅ' };
    if (amount <= 0) return { ok: false, reason: 'РЎСѓРјРјР° > 0' };

    if (moneyToNumber(s.balanceDecimal) < amount) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    const existing = s.metals.find((m) => m.metalId === metalId);
    const currentPrice = existing ? Number(existing.currentPrice) : def.basePrice;
    const quantity = amount / currentPrice;

    const tx = get().recordTransaction({
      direction: 'expense',
      amount,
      category: 'metal_buy',
      description: `РњРµС‚Р°Р»Р»: ${def.name}`,
      relatedEntityId: metalId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    if (existing) {
      set({
        metals: s.metals.map((m) =>
          m.metalId === metalId
            ? { ...m, quantity: m.quantity + quantity }
            : m,
        ),
      });
    } else {
      set({
        metals: [...s.metals, createMetalPosition(metalId, quantity)],
      });
    }

    return { ok: true };
  },

  sellMetal: (metalId, quantity) => {
    const s = get();
    const existing = s.metals.find((m) => m.metalId === metalId);
    if (!existing) return { ok: false, reason: 'РњРµС‚Р°Р»Р»Р° РЅРµС‚ РІ РїРѕСЂС‚С„РµР»Рµ' };
    if (quantity <= 0 || quantity > existing.quantity) {
      return { ok: false, reason: 'РќРµРєРѕСЂСЂРµРєС‚РЅРѕРµ РєРѕР»РёС‡РµСЃС‚РІРѕ' };
    }

    const def = getMetalDef(metalId);
    const proceeds = existing.currentPrice
      ? Number(existing.currentPrice) * quantity
      : (def?.basePrice ?? 0) * quantity;

    const tx = get().recordTransaction({
      direction: 'income',
      amount: proceeds,
      category: 'metal_sell',
      description: `РџСЂРѕРґР°Р¶Р° РјРµС‚Р°Р»Р»Р°: ${def?.name ?? metalId}`,
      relatedEntityId: metalId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    const remaining = existing.quantity - quantity;
    set({
      metals: s.metals
        .map((m) => (m.metalId === metalId ? { ...m, quantity: remaining } : m))
        .filter((m) => m.quantity > 0),
    });

    return { ok: true };
  },
  getMonthlyProfit: () => {
    const s = get();
    let monthly = 0;
    for (const runtime of s.businesses ?? []) {
      const monthlyGross =
        Number(runtime.baseMonthlyRevenue ?? 0) * (runtime.level ?? 1);
      const monthlyExpenses =
        Number(runtime.monthlyPayroll ?? 0) +
        Number(runtime.monthlyRent ?? 0) +
        Number(runtime.monthlyUtilities ?? 0) +
        Number(runtime.monthlyMaintenance ?? 0);
      monthly += Math.max(0, monthlyGross - monthlyExpenses);
    }

    // [iii] Р—Р°СЂРїР»Р°С‚Р° РѕС‚ СЂР°Р±РѕС‚С‹ вЂ” РёРіСЂРѕРє Р±РµР· Р±РёР·РЅРµСЃРѕРІ С‚РѕР¶Рµ РґРѕР»Р¶РµРЅ РёРјРµС‚СЊ РґРѕС…РѕРґ
    // РґР»СЏ СЂР°СЃС‡С‘С‚Р° РєСЂРµРґРёС‚РЅРѕРіРѕ Р»РёРјРёС‚Р°. РЈСЂРѕРІРµРЅСЊ РїСЂРѕС„РµСЃСЃРёРё РґР°С‘С‚ multiplier.
    const careerId = s.currentCareerId;
    if (careerId) {
      const career = CAREERS_BY_ID[careerId];
      const prog = s.careerProgress?.[careerId];
      if (career && prog) {
        const stage = Math.max(
          0,
          Math.min(prog.stageIndex, career.levelMultipliers.length - 1),
        );
        monthly += career.baseIncome * (career.levelMultipliers[stage] ?? 1);
      }
    }

    return String(Math.round(monthly));
  },

  getCreditRatingCoefficient: () => {
    return creditBandFor(get().creditScore).limitCoefficient;
  },

  applyForLoan: (amount, termMonths) => {
    const s = get();
    const activeLoan = s.loans.find((l) => l.status === 'active');

    // [В§10.3] Р—Р°Р»РѕРі: Р±Р°РЅРє СЃР°Рј РґР°С‘С‚ СЃРєРёРґРєСѓ РЅР° СЃС‚Р°РІРєСѓ, РµСЃР»Рё netWorth > 3 Г— amount.
    const netWorth = Number(get().getPlayerCapital());
    const hasCollateral = netWorth > 3 * amount;

    // [iii] Р‘Р°Р»Р°РЅСЃ РёРґС‘С‚ РІ Р»РёРјРёС‚ РѕС‚РґРµР»СЊРЅС‹Рј СЃР»Р°РіР°РµРјС‹Рј (balance Г— collateralBalanceMultiplier).
    const balance = Number(s.balanceDecimal);

    const result = createLoan({
      amount: String(Math.round(amount)),
      monthlyProfit: get().getMonthlyProfit(),
      creditScore: s.creditScore,
      ratingCoefficient: get().getCreditRatingCoefficient(),
      termMonths,
      currentMonth: Math.floor(s.totalGameMonths),
      existingLoan: activeLoan ?? null,
      hasCollateral,
      balance,
    });

    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    // Р—Р°С‡РёСЃР»РёС‚СЊ РґРµРЅСЊРіРё РЅР° Р±Р°Р»Р°РЅСЃ
    const tx = get().recordTransaction({
      direction: 'income',
      amount: result.loan.originalPrincipal,
      category: 'loan_disbursement',
      description: `РџРѕР»СѓС‡РµРЅ РєСЂРµРґРёС‚`,
      relatedEntityId: result.loan.id,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР° Р·Р°С‡РёСЃР»РµРЅРёСЏ' };

    set({ loans: [...s.loans, result.loan] });
    toast.success(`РљСЂРµРґРёС‚ РѕРґРѕР±СЂРµРЅ: ${formatMoney(result.loan.originalPrincipal)}`, {
      description: `РџР»Р°С‚С‘Р¶: ${formatMoney(result.loan.monthlyPayment)} / РјРµСЃ`,
    });
    return { ok: true };
  },

  repayLoanEarly: () => {
    const s = get();
    const activeLoan = s.loans.find((l) => l.status === 'active');
    if (!activeLoan) return { ok: false, reason: 'РќРµС‚ Р°РєС‚РёРІРЅРѕРіРѕ РєСЂРµРґРёС‚Р°' };

    const result = repayLoanEarlyEngine(
      activeLoan,
      s.balanceDecimal,
      s.creditScore,
    );

    if (!result.completed) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ РґР»СЏ РїРѕР»РЅРѕРіРѕ РїРѕРіР°С€РµРЅРёСЏ' };
    }

    // РЎРїРёСЃР°С‚СЊ РґРµРЅСЊРіРё
    const tx = get().recordTransaction({
      direction: 'expense',
      amount: result.paid,
      category: 'loan_principal',
      description: `Р”РѕСЃСЂРѕС‡РЅРѕРµ РїРѕРіР°С€РµРЅРёРµ`,
      relatedEntityId: activeLoan.id,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set({
      loans: s.loans.map((l) =>
        l.id === activeLoan.id ? result.loan : l,
      ),
      creditScore: result.creditScore,
    });

    toast.success('РљСЂРµРґРёС‚ РїРѕРіР°С€РµРЅ РґРѕСЃСЂРѕС‡РЅРѕ');
    return { ok: true };
  },
    getPlayerCapital: () => {
    const s = get();

    const businessValues: string[] = [];
    for (const runtime of s.businesses ?? []) {
      const cash = Number(runtime.cashBalance ?? 0);
      const monthlyGross =
        Number(runtime.baseMonthlyRevenue ?? 0) * (runtime.level ?? 1);
      const monthlyExpenses =
        Number(runtime.monthlyPayroll ?? 0) +
        Number(runtime.monthlyRent ?? 0) +
        Number(runtime.monthlyUtilities ?? 0) +
        Number(runtime.monthlyMaintenance ?? 0);
      const monthlyProfit = Math.max(0, monthlyGross - monthlyExpenses);
      businessValues.push(
        String(cash + monthlyProfit * BALANCE.businessAppraisalMultiplier),
      );
    }
    const realEstateValues = s.ownedProperty
      .map((id) => {
        const def = REAL_ESTATE.find((r) => r.id === id);
        return def ? String(def.price) : null;
      })
      .filter((v): v is string => v !== null);

    const transportValues = s.ownedTransport
      .map((id) => {
        const def = TRANSPORT.find((t) => t.id === id);
        return def ? String(def.price) : null;
      })
      .filter((v): v is string => v !== null);

    const stockPositions = (s.marketPositions ?? []).map((pos) => {
      const company = s.marketCompanies.find((c) => c.id === pos.companyId);
      return {
        shares: pos.shares,
        currentPrice: company?.price ?? '0',
      };
    });

    const fundValues: string[] = (s.funds ?? []).map((f) => f.currentValue);
    const bondValues: string[] = (s.bonds ?? []).map((b) => b.currentValue);
    const metalValues: string[] = (s.metals ?? []).map((m) =>
      String(Number(m.currentPrice) * m.quantity),
    );

    // РЎРєР»Р°Рґ РїРѕРєР° СѓС‡РёС‚С‹РІР°РµС‚СЃСЏ РІ fundValues (РІ Р‘Р»РѕРєРµ 15 РІС‹РЅРµСЃРµРј РѕС‚РґРµР»СЊРЅРѕ)
    const inventoryValue: string[] = [];
    for (const wh of s.warehouses ?? []) {
      for (const item of Object.values(wh.items ?? {})) {
        inventoryValue.push(
          String(Number(item.averageUnitCost ?? 0) * item.quantity),
        );
      }
    }

    // РќР°РєРѕРїРёС‚РµР»СЊРЅС‹Р№ СЃС‡С‘С‚ Рё РІРєР»Р°РґС‹ = С‡Р°СЃС‚СЊ РєР°РїРёС‚Р°Р»Р° (СЃРІРѕР±РѕРґРЅРѕ/Р·Р°РјРѕСЂРѕР¶РµРЅРѕ).
    const depositsValue =
      Number(s.savingsBalance ?? 0) +
      (s.fixedDeposits ?? []).reduce((sum, d) => sum + Number(d.amount), 0);

    const breakdown = calculateCapital({
      cash: moneyAdd(s.balanceDecimal, String(Math.round(depositsValue))),
      businessValues,
      fundValues: [...fundValues, ...inventoryValue],
      bondValues,
      metalValues,
      stockPositions,
      realEstateValues,
      transportValues,
      liabilities: (s.loans ?? [])
        .filter((l) => l.status === 'active')
        .map((l) => l.balance),
    });

    return breakdown.netWorth;
  },

  getCompanyRating: (limit = 30) => {
    const s = get();
    const playerCapital = moneyToNumber(get().getPlayerCapital());
    return getCompanyRating(
      s.marketCompanies,
      playerCapital,
      s.companyName,
      limit,
    );
  },
  captureCapitalSnapshot: () => {
    const s = get();
    const monthIndex = s.totalGameMonths;

    // в”Ђв”Ђ РќРµРґРІРёР¶РёРјРѕСЃС‚СЊ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const realEstateValues: string[] = s.ownedProperty
      .map((id) => {
        const def = REAL_ESTATE.find((r) => r.id === id);
        return def ? String(def.price) : null;
      })
      .filter((v): v is string => v !== null);

    // в”Ђв”Ђ РўСЂР°РЅСЃРїРѕСЂС‚ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const transportValues: string[] = s.ownedTransport
      .map((id) => {
        const def = TRANSPORT.find((t) => t.id === id);
        return def ? String(def.price) : null;
      })
      .filter((v): v is string => v !== null);

    // в”Ђв”Ђ РђРєС†РёРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const stockPositions = (s.marketPositions ?? []).map((pos) => {
      const company = s.marketCompanies.find((c) => c.id === pos.companyId);
      return {
        shares: pos.shares,
        currentPrice: company?.price ?? '0',
      };
    });

    // в”Ђв”Ђ Р‘РёР·РЅРµСЃС‹ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const businessValues: string[] = [];
    for (const runtime of s.businesses ?? []) {
      const cash = Number(runtime.cashBalance ?? 0);
      const monthlyGross =
        Number(runtime.baseMonthlyRevenue ?? 0) * (runtime.level ?? 1);
      const monthlyExpenses =
        Number(runtime.monthlyPayroll ?? 0) +
        Number(runtime.monthlyRent ?? 0) +
        Number(runtime.monthlyUtilities ?? 0) +
        Number(runtime.monthlyMaintenance ?? 0);
      const monthlyProfit = Math.max(0, monthlyGross - monthlyExpenses);
      businessValues.push(
        String(cash + monthlyProfit * BALANCE.businessAppraisalMultiplier),
      );
    }

    // в”Ђв”Ђ Р¤РѕРЅРґС‹ (#11) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const fundValues: string[] = (s.funds ?? []).map(
      (p) => p.currentValue,
    );

    // в”Ђв”Ђ РћР±Р»РёРіР°С†РёРё (#11) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const bondValues: string[] = (s.bonds ?? []).map(
      (p) => p.currentValue,
    );

    // в”Ђв”Ђ РњРµС‚Р°Р»Р»С‹ (#11) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const metalValues: string[] = (s.metals ?? []).map((p) =>
      String(Number(p.currentPrice) * p.quantity),
    );

    // в”Ђв”Ђ РћР±СЏР·Р°С‚РµР»СЊСЃС‚РІР° РїРѕ РєСЂРµРґРёС‚Р°Рј (#11) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const liabilities: string[] = (s.loans ?? [])
      .filter((l) => l.status === 'active')
      .map((l) => String(Number(l.balance) + Number(l.arrears ?? 0)));

    // в”Ђв”Ђ Р Р°СЃС‡С‘С‚ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const breakdown = calculateCapital({
      cash: s.balanceDecimal,
      businessValues,
      fundValues,
      bondValues,
      metalValues,
      stockPositions,
      realEstateValues,
      transportValues,
      liabilities,
    });

    const snapshot: CapitalSnapshot = {
      monthIndex,
      capital: breakdown.netWorth,
      breakdown: {
        cash: breakdown.cash,
        businesses: breakdown.businesses,
        funds: breakdown.funds,
        bonds: breakdown.bonds,
        metals: breakdown.metals,
        stocks: breakdown.stocks,
        realEstate: breakdown.realEstate,
        transport: breakdown.transport,
        liabilities: breakdown.liabilities,
      },
    };

    // РЈРґР°Р»СЏРµРј СЃРЅРёРјРѕРє Р·Р° СЌС‚РѕС‚ Р¶Рµ РјРµСЃСЏС† (РµСЃР»Рё Р±С‹Р») Рё РґРѕР±Р°РІР»СЏРµРј РЅРѕРІС‹Р№
    const filtered = s.capitalSnapshots.filter((p) => p.monthIndex !== monthIndex);
    const trimmed = [...filtered, snapshot].slice(-120);

    set({ capitalSnapshots: trimmed });
  },
    // ========== Р‘Р›РћРљ 4: Р‘РёР·РЅРµСЃС‹ ==========
  openBusiness: (defId, premisesMode, operatingCapital) => {
    const s = get();
    const def = BUSINESSES.find((b) => b.id === defId);
    if (!def) return { ok: false, reason: 'Р‘РёР·РЅРµСЃ РЅРµ РЅР°Р№РґРµРЅ' };

    // в”Ђв”Ђ Р Р°СЃС‡С‘С‚ СЃС‚РѕРёРјРѕСЃС‚Рё РѕС‚РєСЂС‹С‚РёСЏ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const equipment = def.startingEquipment ?? def.fixedCosts * 2;
    const premises = premisesMode === 'owned'
      ? (def.premisesPrice ?? def.fixedCosts * 24)
      : 0;
    const firstMonthRent = premisesMode === 'rent' ? def.fixedCosts * 0.7 : 0;
    const firstMonthUtilities = def.fixedCosts * 0.3;

    const priceCtx: PriceContext = {
      marketIndex: s.marketIndex ?? 1,
      activeEvents: s.activeEvents ?? [],
      monthIndex: Math.floor(s.totalGameMonths),
    };
    const procDiscount = getOfficeBonuses(s).purchaseDiscount;

    // в”Ђв”Ђ Р Р°Р·РѕРІРѕРµ РѕР±РѕСЂСѓРґРѕРІР°РЅРёРµ РїРѕ РєР°РЅР°Р»Сѓ 1 (1.00 Г— P_market) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    let requiredEquipmentCost = 0;
    for (const [resId, qty] of Object.entries(def.requiredEquipment ?? {})) {
      requiredEquipmentCost += getNpcUnitPrice(resId, priceCtx, procDiscount) * qty;
    }

    // в”Ђв”Ђ РЎС‚Р°СЂС‚РѕРІС‹Рµ СЂРµСЃСѓСЂСЃС‹: keyResources Г— 1 РјРµСЃСЏС† РїРѕ 1.00 Г— P_market в”Ђв”Ђ
    let initialResourcesCost = 0;
    const initialInventory: Record<string, { quantity: number; averageUnitCost: Money }> = {};
    for (const [resId, qty] of Object.entries(def.keyResources)) {
      const unitCost = getNpcUnitPrice(resId, priceCtx, procDiscount);
      initialResourcesCost += unitCost * qty;
      initialInventory[resId] = { quantity: qty, averageUnitCost: String(unitCost) };
    }

    // в”Ђв”Ђ CAPEX-РїР°РєРµС‚ СЃС‚СЂРѕРёС‚РµР»СЊСЃС‚РІР° (GDD В§7.3) в”Ђв”Ђ
    const capexPlan = buildCapexPlan(
      getCapexPackage(def.id, premisesMode === 'owned'),
      s.warehouses,
      priceCtx,
      {
        procurementDiscount: procDiscount,
        capexDiscount: getCapexDiscount({
          hasConstructionCo: s.businesses.some(
            (b) => b.defId === 'construction_co' && b.status === 'operating',
          ),
          hasProjectBureau: s.enterprises.some(
            (e) => e.defId === 'off_project_bureau' && e.status === 'operating',
          ),
        }),
      },
    );

      // [В§12.2] РЎРєРёРґРєР° constructionDiscount СѓР¶Рµ РїСЂРёРјРµРЅРµРЅР° РІ capex.ts:getCapexDiscount
      // (Р°РґРґРёС‚РёРІРЅРѕ: РџСЂРѕРµРєС‚РЅРѕРµ Р±СЋСЂРѕ +10%, РЎС‚СЂРѕРёС‚. РєРѕРјРїР°РЅРёСЏ +15%, РєР°Рї в‰¤25%).
      // РЈСЃС‚Р°СЂРµРІС€Р°СЏ v1.0-Р»РѕРіРёРєР° constructionMult (РїСЂРёРјРµРЅСЏР»Р°СЃСЊ Рє equipment/premises
      // С‚РѕР»СЊРєРѕ РґР»СЏ construction_co) СѓРґР°Р»РµРЅР° вЂ” РѕРЅР° РґР°РІР°Р»Р° РґРІРѕР№РЅСѓСЋ СЃРєРёРґРєСѓ.
      const total =
        Math.round(
          equipment + premises + firstMonthRent + firstMonthUtilities +
            requiredEquipmentCost + initialResourcesCost + operatingCapital,
        ) + capexPlan.marketTotal;
    if (moneyToNumber(s.balanceDecimal) < total) {
      return {
        ok: false,
        reason: `РќСѓР¶РЅРѕ ${Math.ceil(total)} в‚Ѕ, РµСЃС‚СЊ ${Math.floor(moneyToNumber(s.balanceDecimal))} в‚Ѕ`,
      };
    }

    // в”Ђв”Ђ РЎРїРёСЃР°С‚СЊ РґРµРЅСЊРіРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const tx = get().recordTransaction({
      direction: 'expense',
      amount: total,
      category: 'business_open',
      description: `РћС‚РєСЂС‹С‚РёРµ: ${def.name}`,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРїРёСЃР°С‚СЊ РґРµРЅСЊРіРё' };

    // в”Ђв”Ђ РЎРѕР·РґР°С‚СЊ BusinessRuntime в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const runtime = businessDefToRuntime(def, { premisesMode });
    runtime.cashBalance = String(operatingCapital);
    runtime.inventory = initialInventory;

    set({
      businesses: [...s.businesses, runtime],
      warehouses: consumeCapexFromWarehouses(s.warehouses, capexPlan),
    });

    toast.success(`РћС‚РєСЂС‹С‚ Р±РёР·РЅРµСЃ: В«${def.name}В»`, {
      description: capexPlan.warehouseUnits > 0
        ? `CAPEX: СЃРѕ СЃРєР»Р°РґР° ${capexPlan.warehouseUnits} РµРґ. + СЂС‹РЅРѕРє ${formatMoney(String(capexPlan.marketTotal))}`
        : `CAPEX-РїР°РєРµС‚: ${formatMoney(String(capexPlan.marketTotal))}`,
    });
    return { ok: true };
  },

  upgradeBusinessRuntime: (instanceId) => {
    const s = get();
    const idx = s.businesses.findIndex((b) => b.id === instanceId);
    if (idx < 0) return { ok: false, reason: 'Р‘РёР·РЅРµСЃ РЅРµ РЅР°Р№РґРµРЅ' };

    const runtime = s.businesses[idx];
    const def = findDefForRuntime(runtime, BUSINESSES);
    if (!def) return { ok: false, reason: 'Р”Р°РЅРЅС‹Рµ Р±РёР·РЅРµСЃР° РЅРµ РЅР°Р№РґРµРЅС‹' };

    const nextLevel = runtime.level + 1;
    const equipment = def.startingEquipment ?? def.fixedCosts * 2;

      // [В§12.2] РЎРєРёРґРєР° constructionDiscount вЂ” РЅР° РґРµРЅРµР¶РЅРѕ-РјРѕРЅС‚Р°Р¶РЅСѓСЋ С‡Р°СЃС‚СЊ CAPEX.
      // РЈР»СѓС‡С€РµРЅРёРµ (equipment Г— ratio Г— level) вЂ” СЌС‚Рѕ СЃС‚РѕРёРјРѕСЃС‚СЊ РѕР±РѕСЂСѓРґРѕРІР°РЅРёСЏ,
      // РЅРµ СЃС‚СЂРѕРёС‚РµР»СЊРЅС‹Р№ CAPEX. РЎРєРёРґРєР° РЅРµ РїСЂРёРјРµРЅСЏРµС‚СЃСЏ (СѓСЃС‚Р°СЂРµРІС€РёР№ v1.0 constructionMult СѓРґР°Р»С‘РЅ).
      const cost = Math.round(
        equipment * BALANCE.upgradeCostRatio * runtime.level,
      );

    if (moneyToNumber(s.balanceDecimal) < cost) {
      return { ok: false, reason: `РќСѓР¶РЅРѕ ${cost} в‚Ѕ` };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: cost,
      category: 'business_upgrade',
      description: `РЈР»СѓС‡С€РµРЅРёРµ: ${runtime.name} в†’ СѓСЂ.${nextLevel}`,
      relatedEntityId: instanceId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРїРёСЃР°С‚СЊ РґРµРЅСЊРіРё' };

    set({
      businesses: s.businesses.map((b) =>
        b.id === instanceId ? { ...b, level: nextLevel } : b,
      ),
    });
    toast.success(`В«${runtime.name}В» СѓР»СѓС‡С€РµРЅ РґРѕ СѓСЂ.${nextLevel}`);
    return { ok: true };
  },

  withdrawFromBusiness: (instanceId, amount) => {
    const s = get();
    const idx = s.businesses.findIndex((b) => b.id === instanceId);
    if (idx < 0) return { ok: false, reason: 'Р‘РёР·РЅРµСЃ РЅРµ РЅР°Р№РґРµРЅ' };

    const runtime = s.businesses[idx];
    const amountMoney = String(Math.max(0, Math.floor(amount)));
    if (Number(amountMoney) <= 0) return { ok: false, reason: 'РќРµРєРѕСЂСЂРµРєС‚РЅР°СЏ СЃСѓРјРјР°' };
    if (Number(runtime.cashBalance) < Number(amountMoney)) {
      return { ok: false, reason: 'РЈ Р±РёР·РЅРµСЃР° РЅРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    // РЎРїРёСЃР°С‚СЊ СЃ Р±РёР·РЅРµСЃР°
    const nextCash = String(Number(runtime.cashBalance) - Number(amountMoney));

    // Р—Р°С‡РёСЃР»РёС‚СЊ РЅР° player balance
    const tx = get().recordTransaction({
      direction: 'income',
      amount: amountMoney,
      category: 'business_withdraw',
      description: `РџРµСЂРµРІРѕРґ РёР·: ${runtime.name}`,
      relatedEntityId: instanceId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР° РїРµСЂРµРІРѕРґР°' };

    set({
      businesses: s.businesses.map((b) =>
        b.id === instanceId ? { ...b, cashBalance: nextCash } : b,
      ),
    });
    return { ok: true };
  },
    addToBusinessCash: (instanceId, amount) => {
    const s = get();
    const idx = s.businesses.findIndex((b) => b.id === instanceId);
    if (idx < 0) return { ok: false, reason: 'Р‘РёР·РЅРµСЃ РЅРµ РЅР°Р№РґРµРЅ' };

    const runtime = s.businesses[idx];
    const amountMoney = String(Math.max(0, Math.floor(amount)));
    if (Number(amountMoney) <= 0) {
      return { ok: false, reason: 'РќРµРєРѕСЂСЂРµРєС‚РЅР°СЏ СЃСѓРјРјР°' };
    }
    if (moneyToNumber(s.balanceDecimal) < Number(amountMoney)) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ РЅР° РєРѕС€РµР»СЊРєРµ' };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: amountMoney,
      category: 'business_deposit',
      description: `РџРѕРїРѕР»РЅРµРЅРёРµ РєР°СЃСЃС‹: ${runtime.name}`,
      relatedEntityId: instanceId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР° РїРµСЂРµРІРѕРґР°' };

    set({
      businesses: s.businesses.map((b) =>
        b.id === instanceId
          ? {
              ...b,
              cashBalance: String(
                Number(b.cashBalance) + Number(amountMoney),
              ),
            }
          : b,
      ),
    });
    return { ok: true };
  },

  hireEmployee: (businessId, role) => {
    const s = get();
    const business = s.businesses.find((b) => b.id === businessId);
    if (!business) return { ok: false, reason: 'Р‘РёР·РЅРµСЃ РЅРµ РЅР°Р№РґРµРЅ' };

    const def = EMPLOYEE_ROLES_BY_ID[role];
    if (!def) return { ok: false, reason: 'РќРµРёР·РІРµСЃС‚РЅР°СЏ СЂРѕР»СЊ' };

    const businessDef = BUSINESSES.find((b) => b.id === business.defId);
    const workerStaff = businessDef?.workerStaff ?? {};

    // в”Ђв”Ђ РџСЂРѕРІРµСЂРєР° Р»РёРјРёС‚РѕРІ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const isMgmt = isManagementRole(role);
    if (!isMgmt) {
      const maxCount = workerStaff[role] ?? 0;
      if (maxCount === 0) {
        return { ok: false, reason: 'Р­С‚Р° СЂРѕР»СЊ РЅРµРґРѕСЃС‚СѓРїРЅР° РґР»СЏ СЌС‚РѕРіРѕ Р±РёР·РЅРµСЃР°' };
      }
      const currentCount = s.employees.filter(
        (e) => e.businessId === businessId && e.role === role,
      ).length;
      if (currentCount >= maxCount) {
        return { ok: false, reason: 'Р›РёРјРёС‚ РїРѕ СЌС‚РѕР№ СЂРѕР»Рё РґРѕСЃС‚РёРіРЅСѓС‚' };
      }
    }

    // в”Ђв”Ђ Р—Р°СЂРїР»Р°С‚Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    // Р Р°Р±РѕС‡РёРµ: РґРѕР»СЏ РєР°С‚Р°Р»РѕР¶РЅРѕРіРѕ Р¤РћРў (GDD В§9.1). РЈРїСЂР°РІР»РµРЅС†С‹: РІРёР»РєР° + СЃРІРµСЂС… Р¤РћРў.
    const workerSalaries = computeWorkerSalaries(businessDef?.payroll ?? 0, workerStaff);
    const salary = !isMgmt && workerSalaries[role]
      ? workerSalaries[role]
      : role === 'hr'
        ? Math.round(def.salaryMin * 0.9)
        : Math.round(def.salaryMin + Math.random() * (def.salaryMax - def.salaryMin));

    const months = Math.round(
      def.contractMinMonths +
        Math.random() * (def.contractMaxMonths - def.contractMinMonths),
    );

    const officeBonuses = getOfficeBonuses(s);
    const baseQual = 1 + Math.floor(Math.random() * 3);
    const boostedQual = Math.min(
      5,
      baseQual + Math.round(officeBonuses.hireQuality * 5),
    );

    const employee: EmployeeRuntime = {
      id: `emp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      businessId,
      role,
      name: def.name,
      qualification: boostedQual,
      monthlySalary: String(salary),
      monthsEmployed: 0,
      monthsRemaining: months,
    };

    const result = hireEmployeeEngine(s.employees, employee);
    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    let nextEmployees = result.employees;

    // в”Ђв”Ђ HR: Р°РІС‚РѕР·Р°РїРѕР»РЅРµРЅРёРµ РІСЃРµС… РІР°РєР°РЅСЃРёР№ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (role === 'hr') {
      // GDD В§9.2: С€С‚Р°С‚РЅС‹Р№ HR Р·Р°РєСЂС‹РІР°РµС‚ СЂР°Р±РѕС‡РёРµ РІР°РєР°РЅСЃРёРё.
      // РЈРїСЂР°РІР»СЏСЋС‰РёР№ Рё Р±СѓС…РіР°Р»С‚РµСЂ вЂ” РѕСЃРѕР·РЅР°РЅРЅС‹Р№ РЅР°Р№Рј РёРіСЂРѕРєРѕРј СЃРІРµСЂС… Р±Р°Р·РѕРІРѕРіРѕ Р¤РћРў.
      const toHire: Array<{ role: EmployeeRole; count: number }> =
        Object.entries(workerStaff).map(([r, c]) => ({
          role: r as EmployeeRole,
          count: c,
        }));
      for (const item of toHire) {
        const currentCount = nextEmployees.filter(
          (e) => e.businessId === businessId && e.role === item.role,
        ).length;
        const needed = item.count - currentCount;
        if (needed <= 0) continue;

        const roleDef = EMPLOYEE_ROLES_BY_ID[item.role];
        if (!roleDef) continue;

        for (let i = 0; i < needed; i++) {
          const newSalary = workerSalaries[item.role] ?? Math.round(roleDef.salaryMin * 0.9);
          const newMonths = Math.round(
            roleDef.contractMinMonths +
              Math.random() * (roleDef.contractMaxMonths - roleDef.contractMinMonths),
          );
          const newBaseQual = 1 + Math.floor(Math.random() * 3);
          const newQual = Math.min(
            5,
            newBaseQual + Math.round(officeBonuses.hireQuality * 5),
          );

          nextEmployees.push({
            id: `emp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            businessId,
            role: item.role,
            name: roleDef.name,
            qualification: newQual,
            monthlySalary: String(newSalary),
            monthsEmployed: 0,
            monthsRemaining: newMonths,
          });
        }
      }
    }

    set({ employees: nextEmployees });

    const hiredCount = nextEmployees.length - s.employees.length;
    if (role === 'hr' && hiredCount > 1) {
      toast.success(`РќР°РЅСЏС‚ HR: ${def.name}`, {
        description: `HR РїРѕРґРѕР±СЂР°Р» РµС‰С‘ ${hiredCount - 1} СЃРѕС‚СЂСѓРґРЅРёРєРѕРІ`,
      });
    } else {
      toast.success(`РќР°РЅСЏС‚: ${def.name}`, {
        description: `${salary.toLocaleString('ru-RU')} в‚Ѕ / РјРµСЃ, ${months} РјРµСЃ`,
      });
    }
    return { ok: true };
  },

  dismissEmployee: (employeeId) => {
    const s = get();
    set({ employees: dismissEmployeeEngine(s.employees, employeeId) });
  },
    // ========== РЎРљР›РђР”Р« ==========
  renameWarehouse: (warehouseId, name) => {
    set((st) => ({
      warehouses: st.warehouses.map((w) =>
        w.id === warehouseId ? { ...w, customName: name.trim() || w.customName } : w,
      ),
    }));
  },

  sellResourceFromWarehouse: (warehouseId, resourceId, quantity) => {
    const s = get();
    const wh = s.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, reason: 'РќРµРєРѕСЂСЂРµРєС‚РЅРѕРµ РєРѕР»РёС‡РµСЃС‚РІРѕ' };
    }

    const item = wh.items[resourceId];
    if (!item || item.quantity < quantity) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ С‚РѕРІР°СЂР° РЅР° СЃРєР»Р°РґРµ' };
    }

    const res = RESOURCES_BY_ID[resourceId];
    if (!res) return { ok: false, reason: 'Р РµСЃСѓСЂСЃ РЅРµ РЅР°Р№РґРµРЅ' };

    // в”Ђв”Ђ РљР°РЅР°Р» 3 (B2B 0.90Г—) РІ РїСЂРµРґРµР»Р°С… СЃРїСЂРѕСЃР° + РєР°РЅР°Р» 5 (СЃР»РёРІ 0.45Г—) СЃРІРµСЂС… в”Ђв”Ђ
    const priceCtx: PriceContext = {
      marketIndex: s.marketIndex ?? 1,
      activeEvents: s.activeEvents ?? [],
      monthIndex: Math.floor(s.totalGameMonths),
    };
    const remaining = getRemainingNpcDemand(s.monthlyNpcSold, resourceId);
    const b2bQty = Math.min(quantity, remaining);
    const dumpQty = quantity - b2bQty;
    const soldQty = quantity;

    const total =
      getB2BUnitPrice(resourceId, priceCtx) * b2bQty +
      getDumpUnitPrice(resourceId, priceCtx) * dumpQty;

    const tx = s.recordTransaction({
      direction: 'income',
      amount: total,
      category: 'warehouse_sale',
      description: `РџСЂРѕРґР°Р¶Р°: ${b2bQty} ${res.unit} ${res.name} РїРѕ B2B${
        dumpQty > 0 ? ` + ${dumpQty} СЃР»РёРІ СЃРІРµСЂС… СЃРїСЂРѕСЃР°` : ''
      }`,
      relatedEntityId: warehouseId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РќРµ СѓРґР°Р»РѕСЃСЊ РїСЂРѕРІРµСЃС‚Рё С‚СЂР°РЅР·Р°РєС†РёСЋ' };

    set((st) => ({
      warehouses: st.warehouses.map((w) => {
        if (w.id !== warehouseId) return w;
        const nextItems = { ...w.items };
        const nextQty = (nextItems[resourceId]?.quantity ?? 0) - soldQty;
        if (nextQty <= 0) {
          delete nextItems[resourceId];
        } else {
          nextItems[resourceId] = { ...nextItems[resourceId], quantity: nextQty };
        }
        return { ...w, items: nextItems };
      }),
      monthlyNpcSold: {
        ...st.monthlyNpcSold,
        [resourceId]: (st.monthlyNpcSold[resourceId] ?? 0) + b2bQty,
      },
    }));

    return { ok: true, total: String(total), soldQty: soldQty};
  },

  hireWarehouseEmployee: (warehouseId, role) => {
    const s = get();
    const wh = s.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };

    // Р›РёРјРёС‚С‹ РїРѕ СЂР°Р·РјРµСЂСѓ СЃРєР»Р°РґР°. Р’РѕРґРёС‚РµР»СЊ вЂ” 1 РЅР° РіСЂСѓР·РѕРІРёРє (GDD В§5.3).
    const limits = {
      small:  { storekeeper: 1, loader: 1, manager: 1, hr: 1, accountant: 1, driver: 1 },
      medium: { storekeeper: 2, loader: 2, manager: 1, hr: 1, accountant: 1, driver: 1 },
      large:  { storekeeper: 3, loader: 3, manager: 1, hr: 1, accountant: 1, driver: 1 },
      huge:   { storekeeper: 3, loader: 5, manager: 1, hr: 1, accountant: 1, driver: 1 },
    }[wh.size];

    const current = wh.employees.filter((e) => e.role === role).length;
    if (current >= limits[role]) {
      return { ok: false, reason: 'Р›РёРјРёС‚ РїРѕ СЌС‚РѕР№ СЂРѕР»Рё РЅР° СЃРєР»Р°РґРµ РґРѕСЃС‚РёРіРЅСѓС‚' };
    }

    const salaries: Record<WarehouseRole, [number, number]> = {
      manager:     [80_000, 120_000],
      hr:          [50_000, 80_000],
      accountant:  [40_000, 70_000],
      storekeeper: [40_000, 60_000],
      loader:      [30_000, 50_000],
      driver:      [45_000, 65_000],
    };
    const [minSal, maxSal] = salaries[role];
    const salary = Math.round(minSal + Math.random() * (maxSal - minSal));

    const names: Record<WarehouseRole, string> = {
      manager: 'РЈРїСЂР°РІР»СЏСЋС‰РёР№ СЃРєР»Р°РґРѕРј',
      hr: 'HR-СЃРїРµС†РёР°Р»РёСЃС‚',
      accountant: 'Р‘СѓС…РіР°Р»С‚РµСЂ',
      storekeeper: 'РљР»Р°РґРѕРІС‰РёРє',
      loader: 'Р“СЂСѓР·С‡РёРє',
      driver: 'Р’РѕРґРёС‚РµР»СЊ',
    };

    const emp: WarehouseEmployee = {
      id: `whe_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      warehouseId,
      role,
      name: names[role],
      monthlySalary: salary,
      monthsEmployed: 0,
    };

    set((st) => ({
      warehouses: st.warehouses.map((w) =>
        w.id === warehouseId ? { ...w, employees: [...w.employees, emp] } : w,
      ),
    }));
    toast.success(`РќР°РЅСЏС‚: ${emp.name}`, {
      description: `${salary.toLocaleString('ru-RU')} в‚Ѕ / РјРµСЃ`,
    });
    return { ok: true };
  },

  dismissWarehouseEmployee: (warehouseId, employeeId) => {
    set((st) => ({
      warehouses: st.warehouses.map((w) =>
        w.id === warehouseId
          ? { ...w, employees: w.employees.filter((e) => e.id !== employeeId) }
          : w,
      ),
    }));
  },

  buyWarehouseTruck: (warehouseId) => {
    const s = get();
    const wh = s.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };
    if (wh.hasTrucks) return { ok: false, reason: 'Р“СЂСѓР·РѕРІРёРє СѓР¶Рµ РєСѓРїР»РµРЅ' };

    const prices = { small: 500_000, medium: 1_500_000, large: 3_000_000, huge: 5_000_000 };
    const price = prices[wh.size];

    if (moneyToNumber(s.balanceDecimal) < price) {
      return { ok: false, reason: `РќСѓР¶РЅРѕ ${price.toLocaleString('ru-RU')} в‚Ѕ` };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: price,
      category: 'warehouse_truck',
      description: `Р“СЂСѓР·РѕРІРёРє РґР»СЏ СЃРєР»Р°РґР°: ${wh.customName}`,
      relatedEntityId: warehouseId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set((st) => ({
      warehouses: st.warehouses.map((w) =>
        w.id === warehouseId ? { ...w, hasTrucks: true } : w,
      ),
    }));
    toast.success('Р“СЂСѓР·РѕРІРёРє РєСѓРїР»РµРЅ', {
      description: 'РќР°Р№РјРёС‚Рµ РІРѕРґРёС‚РµР»СЏ вЂ” Р±РµР· РЅРµРіРѕ РїР°СЂРє РЅРµ СЂР°Р±РѕС‚Р°РµС‚',
    });
    return { ok: true };
  },

  payFleetInvoice: (warehouseId) => {
    const s = get();
    const wh = s.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };
    if (!wh.fleetInvoice) return { ok: false, reason: 'РќРµС‚ РЅРµРѕРїР»Р°С‡РµРЅРЅРѕРіРѕ СЃС‡С‘С‚Р°' };

    const settled = settleFleetInvoice(wh, wh.fleetInvoice);
    const cost = Math.round(settled.purchaseCost);

    if (cost > 0) {
      const tx = get().recordTransaction({
        direction: 'expense',
        amount: cost,
        category: 'fleet_upkeep',
        description: `РћР±СЃР»СѓР¶РёРІР°РЅРёРµ РїР°СЂРєР° В«${wh.customName}В»: С‚РѕРїР»РёРІРѕ, Р·Р°РїС‡Р°СЃС‚Рё, СЃРјР°Р·РєР°`,
        relatedEntityId: warehouseId,
      });
      if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    set((st) => ({
      warehouses: st.warehouses.map((w) =>
        w.id === warehouseId ? { ...w, items: settled.items, fleetInvoice: undefined } : w,
      ),
    }));

    toast.success('РЎС‡С‘С‚ Р·Р° РїР°СЂРє РѕРїР»Р°С‡РµРЅ', {
      description: cost > 0
        ? `Р”РѕРєСѓРїР»РµРЅРѕ СЂР°СЃС…РѕРґРЅРёРєРѕРІ РЅР° ${formatMoney(String(cost))}`
        : 'Р’СЃРµ СЂР°СЃС…РѕРґРЅРёРєРё РІР·СЏС‚С‹ СЃРѕ СЃРєР»Р°РґР°',
    });
    return { ok: true };
  },
    checkoutCart: (items, mode, target) => {
    if (items.length === 0) return { ok: false, reason: 'РљРѕСЂР·РёРЅР° РїСѓСЃС‚Р°' };
    const s = get();

    // в”Ђв”Ђ 1. РќР°Р№С‚Рё СЃРєР»Р°Рґ (РґР»СЏ РѕРїС‚Р° РѕР±СЏР·Р°С‚РµР»РµРЅ) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    let wh: WarehouseRuntime | null = null;
    let whIdx = -1;
    if (target.type === 'warehouse') {
      whIdx = (s.warehouses ?? []).findIndex((w) => w.id === target.warehouseId);
      if (whIdx < 0) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };
      wh = s.warehouses[whIdx];
    }

    // в”Ђв”Ђ 2. Р’Р°Р»РёРґР°С†РёСЏ СЂРµР¶РёРјР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (mode === 'wholesale' && !wh) {
      return { ok: false, reason: 'РћРїС‚ РґРѕСЃС‚СѓРїРµРЅ С‚РѕР»СЊРєРѕ РїСЂРё РїРѕРєСѓРїРєРµ РЅР° СЃРєР»Р°Рґ' };
    }

    // в”Ђв”Ђ 3. РљР°РЅР°Р» 1: 1.00 Г— P_market Г— (1 в€’ СЃРєРёРґРєР°), РєР°Рї 20% в”Ђв”Ђ
    const officeBonuses = getOfficeBonuses(s);
    const currentMonthForEvents = Math.floor(s.totalGameMonths);
    const priceCtx: PriceContext = {
      marketIndex: s.marketIndex ?? 1,
      activeEvents: s.activeEvents ?? [],
      monthIndex: currentMonthForEvents,
    };
    const hasOwnTransport = isFleetOperational(wh);

    // в”Ђв”Ђ 4. РЎС‚РѕРёРјРѕСЃС‚СЊ С‚РѕРІР°СЂРѕРІ + РЅР°С‘РјРЅР°СЏ РґРѕСЃС‚Р°РІРєР° (+12%, РјРёРЅ. 2 500 в‚Ѕ) в”Ђв”Ђ
    let goodsCost = 0;
    let totalQty = 0;
    for (const item of items) {
      if (item.quantity <= 0) continue;
      const res = RESOURCES_BY_ID[item.resourceId];
      if (!res) return { ok: false, reason: `Р РµСЃСѓСЂСЃ ${item.resourceId} РЅРµ РЅР°Р№РґРµРЅ` };
      goodsCost += getNpcUnitPrice(item.resourceId, priceCtx, officeBonuses.purchaseDiscount) * item.quantity;
      totalQty += item.quantity;
    }
    const deliveryFee = getExternalDeliveryFee(goodsCost, hasOwnTransport);
    const totalCost = goodsCost + deliveryFee;
    // Р”РѕСЃС‚Р°РІРєР° СЂР°Р·РјР°Р·С‹РІР°РµС‚СЃСЏ РїРѕ СЃРµР±РµСЃС‚РѕРёРјРѕСЃС‚Рё РїР°СЂС‚РёРё.
    const landedMult = goodsCost > 0 ? totalCost / goodsCost : 1;
    if (totalQty <= 0) return { ok: false, reason: 'РќРµРєРѕСЂСЂРµРєС‚РЅРѕРµ РєРѕР»РёС‡РµСЃС‚РІРѕ' };
    if (moneyToNumber(s.balanceDecimal) < totalCost) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РґРµРЅРµРі' };
    }

    // в”Ђв”Ђ 5. РџСЂРѕРІРµСЂРєР° РјРµСЃС‚Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (wh) {
      const usedInWh = Object.values(wh.items).reduce((sum, i) => sum + i.quantity, 0);
      const reservedInWh = Object.values(wh.reserved ?? {}).reduce((sum, v) => sum + v, 0);
      const inTransitToWh = s.pendingDeliveries
        .filter((d) => d.warehouseId === wh!.id)
        .reduce((sum, d) => sum + d.quantity, 0);
      const free = wh.capacity - usedInWh - reservedInWh - inTransitToWh;
      if (totalQty > free) {
        return { ok: false, reason: `РќРµ С…РІР°С‚Р°РµС‚ РјРµСЃС‚Р° РЅР° СЃРєР»Р°РґРµ (СЃРІРѕР±РѕРґРЅРѕ ${free})` };
      }
    }

    if (target.type === 'business') {
      // РРЅРІРµРЅС‚Р°СЂСЊ Р±РёР·РЅРµСЃР°: РѕРіСЂР°РЅРёС‡РµРЅРёРµ 1 000 000 (РІРёСЂС‚СѓР°Р»СЊРЅРѕРµ)
      const biz = s.businesses.find((b) => b.id === target.businessId);
      if (!biz) return { ok: false, reason: 'Р‘РёР·РЅРµСЃ РЅРµ РЅР°Р№РґРµРЅ' };
      const usedInBiz = Object.values(biz.inventory ?? {}).reduce((sum, i) => sum + i.quantity, 0);
      const inTransitToBiz = s.pendingDeliveries
        .filter((d) => d.businessId === target.businessId)
        .reduce((sum, d) => sum + d.quantity, 0);
      const free = 1_000_000 - usedInBiz - inTransitToBiz;
      if (totalQty > free) {
        return { ok: false, reason: `РќРµ С…РІР°С‚Р°РµС‚ РјРµСЃС‚Р° РІ Р±РёР·РЅРµСЃРµ (СЃРІРѕР±РѕРґРЅРѕ ${free})` };
      }
    }

    // в”Ђв”Ђ 6. РЎРїРёСЃР°С‚СЊ РґРµРЅСЊРіРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    const tx = get().recordTransaction({
      direction: 'expense',
      amount: Math.round(totalCost),
      category: 'business_purchase',
      description: `Р—Р°РєСѓРїРєР° (${mode === 'wholesale' ? 'РѕРїС‚' : 'СЂРѕР·РЅРёС†Р°'}): ${items.length} РїРѕР·.`,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    // в”Ђв”Ђ 7. Р”РѕСЃС‚Р°РІРєР°: РјРіРЅРѕРІРµРЅРЅРѕ (РѕРїС‚ + РіСЂСѓР·РѕРІРёРє) РёР»Рё С‡РµСЂРµР· РјРµСЃСЏС† в”Ђв”Ђ
    const currentMonth = Math.floor(s.totalGameMonths);
    const isInstant = mode === 'wholesale' && isFleetOperational(wh);
    const arrivalAtMonth = isInstant ? currentMonth : currentMonth + 1;

    if (isInstant && wh) {
      // РљР»Р°РґС‘Рј СЃСЂР°Р·Сѓ РІ СЃРєР»Р°Рґ
      const newItems = { ...wh.items };
      for (const item of items) {
        const res = RESOURCES_BY_ID[item.resourceId];
        if (!res) continue;
        const unitCost = getNpcUnitPrice(item.resourceId, priceCtx, officeBonuses.purchaseDiscount) * landedMult;
        const existing = newItems[item.resourceId];
        if (existing) {
          const newQty = existing.quantity + item.quantity;
          const oldCost = Number(existing.averageUnitCost) * existing.quantity;
          const addCost = unitCost * item.quantity;
          newItems[item.resourceId] = {
            resourceId: item.resourceId,
            quantity: newQty,
            averageUnitCost: String((oldCost + addCost) / newQty),
          };
        } else {
          newItems[item.resourceId] = {
            resourceId: item.resourceId,
            quantity: item.quantity,
            averageUnitCost: String(unitCost),
          };
        }
      }
      set((st) => ({
        warehouses: st.warehouses.map((w) =>
          w.id === wh!.id
            ? { ...w, items: newItems, fleetVolumeMonth: (w.fleetVolumeMonth ?? 0) + goodsCost }
            : w,
        ),
      }));
      toast.success(`Р—Р°РєР°Р· РґРѕСЃС‚Р°РІР»РµРЅ РјРіРЅРѕРІРµРЅРЅРѕ (СЃРІРѕР№ РїР°СЂРє)`, {
        description: `${items.length} РїРѕР·РёС†РёР№ РЅР° СЃРєР»Р°РґРµ В«${wh.customName}В»`,
      });
    } else {
      // Р”РѕСЃС‚Р°РІРєР° С‡РµСЂРµР· РјРµСЃСЏС†
      const newDeliveries: PendingDelivery[] = items.map((item) => {
        const cost = getNpcUnitPrice(item.resourceId, priceCtx, officeBonuses.purchaseDiscount) * item.quantity * landedMult;        return {
          id: `del_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          resourceId: item.resourceId,
          quantity: item.quantity,
          orderedAtMonth: currentMonth,
          arrivalAtMonth,
          cost: String(Math.round(cost)),
          warehouseId: target.type === 'warehouse' ? target.warehouseId : undefined,
          businessId: target.type === 'business' ? target.businessId : undefined,
        };
      });
      set((st) => ({ pendingDeliveries: [...st.pendingDeliveries, ...newDeliveries] }));
      toast.success('Р—Р°РєР°Р· РѕС„РѕСЂРјР»РµРЅ', {
        description: `РџСЂРёР±СѓРґРµС‚ С‡РµСЂРµР· 1 РјРµСЃСЏС†`,
      });
    }

    return { ok: true, total: String(Math.round(totalCost)) };
  },
  // ========== РџР РћРР—Р’РћР”РЎРўР’Рђ Р РћР¤РРЎРќР«Р• РљРћРњРџРђРќРР ==========
  openProduction: (premisesId, productionId) => {
    const s = get();
    const def = PRODUCTIONS_BY_ID[productionId];
    if (!def) return { ok: false, reason: 'РџСЂРѕРёР·РІРѕРґСЃС‚РІРѕ РЅРµ РЅР°Р№РґРµРЅРѕ' };

    // РџСЂРѕРІРµСЂРєР°: РїРѕРјРµС‰РµРЅРёРµ РєСѓРїР»РµРЅРѕ Рё СЌС‚Рѕ РїСЂРѕРјРїРѕРјРµС‰РµРЅРёРµ
    if (!s.ownedProperty.includes(premisesId)) {
      return { ok: false, reason: 'РџРѕРјРµС‰РµРЅРёРµ РЅРµ РєСѓРїР»РµРЅРѕ' };
    }
    const premises = REAL_ESTATE.find((r) => r.id === premisesId);
    if (!premises || premises.category !== 'industrial') {
      return { ok: false, reason: 'Р­С‚Рѕ РЅРµ РїСЂРѕРјС‹С€Р»РµРЅРЅРѕРµ РїРѕРјРµС‰РµРЅРёРµ' };
    }

    // РџСЂРѕРІРµСЂРєР°: РїРѕРјРµС‰РµРЅРёРµ РЅРµ Р·Р°РЅСЏС‚Рѕ РґСЂСѓРіРёРј РїСЂРѕРёР·РІРѕРґСЃС‚РІРѕРј
    const occupied = s.enterprises.find(
      (e) => e.premisesId === premisesId && e.status !== 'closed',
    );
    if (occupied) return { ok: false, reason: 'РџРѕРјРµС‰РµРЅРёРµ СѓР¶Рµ Р·Р°РЅСЏС‚Рѕ' };

    // Р Р°СЃС‡С‘С‚ СЃС‚РѕРёРјРѕСЃС‚Рё РїРѕ РєР°РЅР°Р»Сѓ 1 (1.00 Г— P_market)
    const priceCtx: PriceContext = {
      marketIndex: s.marketIndex ?? 1,
      activeEvents: s.activeEvents ?? [],
      monthIndex: Math.floor(s.totalGameMonths),
    };
    const procDiscount = getOfficeBonuses(s).purchaseDiscount;
    const equipment = def.startingEquipment;
    const requiredEquipCost = Object.entries(def.requiredEquipment ?? {}).reduce(
      (sum, [resId, qty]) => sum + getNpcUnitPrice(resId, priceCtx, procDiscount) * qty,
      0,
    );
    const initialInv: Record<string, { quantity: number; averageUnitCost: Money }> = {};
    let initialCost = 0;
    for (const [resId, qty] of Object.entries(def.keyResources)) {
      const unitCost = getNpcUnitPrice(resId, priceCtx, procDiscount);
      initialCost += unitCost * qty;
      initialInv[resId] = { quantity: qty, averageUnitCost: String(unitCost) };
    }
    const firstMonthRent = Math.round(premises.rentalIncome * 0.5);
    const capexPlan = buildCapexPlan(getCapexPackage(productionId, true), s.warehouses, priceCtx, {
      procurementDiscount: procDiscount,
      capexDiscount: getCapexDiscount({
        hasConstructionCo: s.businesses.some(
          (b) => b.defId === 'construction_co' && b.status === 'operating',
        ),
        hasProjectBureau: s.enterprises.some(
          (e) => e.defId === 'off_project_bureau' && e.status === 'operating',
        ),
      }),
    });
    const total = equipment + requiredEquipCost + initialCost + firstMonthRent + capexPlan.marketTotal;

    if (moneyToNumber(s.balanceDecimal) < total) {
      return { ok: false, reason: `РќСѓР¶РЅРѕ ${Math.ceil(total).toLocaleString('ru-RU')} в‚Ѕ` };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: Math.round(total),
      category: 'production_open',
      description: `РћС‚РєСЂС‹С‚РёРµ РїСЂРѕРёР·РІРѕРґСЃС‚РІР°: ${def.name}`,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    const runtime: EnterpriseRuntime = {
      id: `ent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'production',
      defId: productionId,
      premisesId,
      level: 1,
      status: 'operating',
      cashBalance: '0',
      inventory: initialInv,
      employees: [],
      monthlyPayroll: '0',
      monthlyRent: String(firstMonthRent),
      monthlyUtilities: String(Math.round(premises.rentalIncome * 0.2)),
      monthlyMaintenance: String(Math.round(premises.rentalIncome * 0.15)),
      taxRate: TAXES.businessProfit,
      baseMonthlyRevenue: String(def.baseRevenue),
      demandMultiplier: 1,
      productivityMultiplier: 1,
      startedAtMonth: Math.floor(s.totalGameMonths),
      productionDistribution: {},
    };

    set((st) => ({
      enterprises: [...st.enterprises, runtime],
      warehouses: consumeCapexFromWarehouses(st.warehouses, capexPlan),
    }));
    toast.success(`РџСЂРѕРёР·РІРѕРґСЃС‚РІРѕ РѕС‚РєСЂС‹С‚Рѕ: ${def.name}`, {
      description: premises.name,
    });
    return { ok: true };
  },

  openOfficeCompany: (officeId, companyId) => {
    const s = get();
    const def = OFFICE_COMPANIES_BY_ID[companyId];
    if (!def) return { ok: false, reason: 'РћС„РёСЃРЅР°СЏ РєРѕРјРїР°РЅРёСЏ РЅРµ РЅР°Р№РґРµРЅР°' };

    if (!s.ownedProperty.includes(officeId)) {
      return { ok: false, reason: 'РћС„РёСЃ РЅРµ РєСѓРїР»РµРЅ' };
    }
    const office = REAL_ESTATE.find((r) => r.id === officeId);
    if (!office || office.category !== 'office') {
      return { ok: false, reason: 'Р­С‚Рѕ РЅРµ РѕС„РёСЃ' };
    }

    const occupied = s.enterprises.find(
      (e) => e.premisesId === officeId && e.status !== 'closed',
    );
    if (occupied) return { ok: false, reason: 'РћС„РёСЃ СѓР¶Рµ Р·Р°РЅСЏС‚' };

    const priceCtx: PriceContext = {
      marketIndex: s.marketIndex ?? 1,
      activeEvents: s.activeEvents ?? [],
      monthIndex: Math.floor(s.totalGameMonths),
    };
    const procDiscount = getOfficeBonuses(s).purchaseDiscount;
    const requiredEquipCost = Object.entries(def.requiredEquipment ?? {}).reduce(
      (sum, [resId, qty]) => sum + getNpcUnitPrice(resId, priceCtx, procDiscount) * qty,
      0,
    );
    const firstMonthRent = Math.round(office.rentalIncome * 0.5);
    const capexPlan = buildCapexPlan(getCapexPackage(companyId, true), s.warehouses, priceCtx, {
      procurementDiscount: procDiscount,
      capexDiscount: getCapexDiscount({
        hasConstructionCo: s.businesses.some(
          (b) => b.defId === 'construction_co' && b.status === 'operating',
        ),
        hasProjectBureau: s.enterprises.some(
          (e) => e.defId === 'off_project_bureau' && e.status === 'operating',
        ),
      }),
    });
    const total = def.startingEquipment + requiredEquipCost + firstMonthRent + capexPlan.marketTotal;

    if (moneyToNumber(s.balanceDecimal) < total) {
      return { ok: false, reason: `РќСѓР¶РЅРѕ ${Math.ceil(total).toLocaleString('ru-RU')} в‚Ѕ` };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: Math.round(total),
      category: 'office_open',
      description: `РћС‚РєСЂС‹С‚РёРµ РѕС„РёСЃРЅРѕР№ РєРѕРјРїР°РЅРёРё: ${def.name}`,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    const runtime: EnterpriseRuntime = {
      id: `ent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'office',
      defId: companyId,
      premisesId: officeId,
      level: 1,
      status: 'operating',
      cashBalance: '0',
      inventory: {},
      employees: [],
      monthlyPayroll: '0',
      monthlyRent: String(firstMonthRent),
      monthlyUtilities: String(Math.round(office.rentalIncome * 0.2)),
      monthlyMaintenance: String(Math.round(office.rentalIncome * 0.15)),
      taxRate: TAXES.businessProfit,
      baseMonthlyRevenue: String(def.baseRevenue),
      demandMultiplier: 1,
      productivityMultiplier: 1,
      startedAtMonth: Math.floor(s.totalGameMonths),
    };

    set((st) => ({
      enterprises: [...st.enterprises, runtime],
      warehouses: consumeCapexFromWarehouses(st.warehouses, capexPlan),
    }));
    toast.success(`РљРѕРјРїР°РЅРёСЏ РѕС‚РєСЂС‹С‚Р°: ${def.name}`, {
      description: office.name,
    });
    return { ok: true };
  },

  updateEnterprise: (enterpriseId, patch) => {
    set((st) => ({
      enterprises: st.enterprises.map((e) =>
        e.id === enterpriseId ? { ...e, ...patch } : e,
      ),
    }));
  },

  closeEnterprise: (enterpriseId) => {
    const s = get();
    const ent = s.enterprises.find((e) => e.id === enterpriseId);
    if (!ent) return { ok: false, reason: 'РќРµ РЅР°Р№РґРµРЅРѕ' };

    // Р’РѕР·РІСЂР°С‚ РѕСЃС‚Р°С‚РєР° СЃ РєР°СЃСЃС‹
    const cash = Number(ent.cashBalance);
    if (cash > 0) {
      get().recordTransaction({
        direction: 'income',
        amount: cash,
        category: 'enterprise_close',
        description: `Р—Р°РєСЂС‹С‚РёРµ: РІРѕР·РІСЂР°С‚ РѕСЃС‚Р°С‚РєР°`,
      });
    }

    set((st) => ({
      enterprises: st.enterprises.map((e) =>
        e.id === enterpriseId ? { ...e, status: 'closed' } : e,
      ),
    }));
    toast.info('РљРѕРјРїР°РЅРёСЏ Р·Р°РєСЂС‹С‚Р°, РїРѕРјРµС‰РµРЅРёРµ СЃРІРѕР±РѕРґРЅРѕ');
    return { ok: true };
  },

  setHeadOffice: (officeId) => {
    if (officeId === null) {
      set({ headOfficeId: null });
      return;
    }
    const s = get();
    if (!s.ownedProperty.includes(officeId)) return;
    const office = REAL_ESTATE.find((r) => r.id === officeId);
    if (!office || office.category !== 'office') return;
    set({ headOfficeId: officeId });
    toast.success(`Р“РѕР»РѕРІРЅРѕР№ РѕС„РёСЃ: ${office.name}`);
  },

  setProductionDistribution: (enterpriseId, resourceId, toWarehouse, toSell) => {
    set((st) => ({
      enterprises: st.enterprises.map((e) =>
        e.id === enterpriseId
          ? {
              ...e,
              productionDistribution: {
                ...(e.productionDistribution ?? {}),
                [resourceId]: { toWarehouse, toSell },
              },
            }
          : e,
      ),
    }));
  },
  hireEnterpriseEmployee: (enterpriseId, role) => {
    const s = get();
    const ent = s.enterprises.find((e) => e.id === enterpriseId);
    if (!ent) return { ok: false, reason: 'РџСЂРµРґРїСЂРёСЏС‚РёРµ РЅРµ РЅР°Р№РґРµРЅРѕ' };

    const def = EMPLOYEE_ROLES_BY_ID[role];
    if (!def) return { ok: false, reason: 'РќРµРёР·РІРµСЃС‚РЅР°СЏ СЂРѕР»СЊ' };

    const entDef = ent.type === 'production'
      ? PRODUCTIONS_BY_ID[ent.defId]
      : OFFICE_COMPANIES_BY_ID[ent.defId];
    const workerStaff = entDef?.workerStaff ?? {};

    const isMgmt = isManagementRole(role);
    if (!isMgmt) {
      const maxCount = workerStaff[role] ?? 0;
      if (maxCount === 0) {
        return { ok: false, reason: 'Р­С‚Р° СЂРѕР»СЊ РЅРµРґРѕСЃС‚СѓРїРЅР° РґР»СЏ СЌС‚РѕРіРѕ РїСЂРµРґРїСЂРёСЏС‚РёСЏ' };
      }
      const currentCount = s.employees.filter(
        (e) => e.businessId === enterpriseId && e.role === role,
      ).length;
      if (currentCount >= maxCount) {
        return { ok: false, reason: 'Р›РёРјРёС‚ РїРѕ СЌС‚РѕР№ СЂРѕР»Рё РґРѕСЃС‚РёРіРЅСѓС‚' };
      }
    }

    const salary = role === 'hr'
      ? Math.round(def.salaryMin * 0.9)
      : Math.round(def.salaryMin + Math.random() * (def.salaryMax - def.salaryMin));

    const months = Math.round(
      def.contractMinMonths +
        Math.random() * (def.contractMaxMonths - def.contractMinMonths),
    );

    const officeBonuses = getOfficeBonuses(s);
    const baseQual = 1 + Math.floor(Math.random() * 3);
    const boostedQual = Math.min(
      5,
      baseQual + Math.round(officeBonuses.hireQuality * 5),
    );

    const employee: EmployeeRuntime = {
      id: `emp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      businessId: enterpriseId,
      role,
      name: def.name,
      qualification: boostedQual,
      monthlySalary: String(salary),
      monthsEmployed: 0,
      monthsRemaining: months,
    };

    const result = hireEmployeeEngine(s.employees, employee);
    if (!result.ok) return { ok: false, reason: result.reason };

    let nextEmployees = result.employees;

    if (role === 'hr') {
      const toHire: Array<{ role: EmployeeRole; count: number }> = [
        { role: 'manager', count: 1 },
        { role: 'accountant', count: 1 },
        ...Object.entries(workerStaff).map(([r, c]) => ({
          role: r as EmployeeRole,
          count: c,
        })),
      ];

      for (const item of toHire) {
        const currentCount = nextEmployees.filter(
          (e) => e.businessId === enterpriseId && e.role === item.role,
        ).length;
        const needed = item.count - currentCount;
        if (needed <= 0) continue;

        const roleDef = EMPLOYEE_ROLES_BY_ID[item.role];
        if (!roleDef) continue;

        for (let i = 0; i < needed; i++) {
          const newSalary = Math.round(roleDef.salaryMin * 0.9);
          const newMonths = Math.round(
            roleDef.contractMinMonths +
              Math.random() * (roleDef.contractMaxMonths - roleDef.contractMinMonths),
          );
          const newBaseQual = 1 + Math.floor(Math.random() * 3);
          const newQual = Math.min(
            5,
            newBaseQual + Math.round(officeBonuses.hireQuality * 5),
          );

          nextEmployees.push({
            id: `emp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            businessId: enterpriseId,
            role: item.role,
            name: roleDef.name,
            qualification: newQual,
            monthlySalary: String(newSalary),
            monthsEmployed: 0,
            monthsRemaining: newMonths,
          });
        }
      }
    }

    set({ employees: nextEmployees });

    const hiredCount = nextEmployees.length - s.employees.length;
    if (role === 'hr' && hiredCount > 1) {
      toast.success(`РќР°РЅСЏС‚ HR: ${def.name}`, {
        description: `HR РїРѕРґРѕР±СЂР°Р» РµС‰С‘ ${hiredCount - 1} СЃРѕС‚СЂСѓРґРЅРёРєРѕРІ`,
      });
    } else {
      toast.success(`РќР°РЅСЏС‚: ${def.name}`, {
        description: `${salary.toLocaleString('ru-RU')} в‚Ѕ / РјРµСЃ`,
      });
    }
    return { ok: true };
  },

  dismissEnterpriseEmployee: (employeeId) => {
    const s = get();
    set({ employees: dismissEmployeeEngine(s.employees, employeeId) });
  },
    resolveWarehouseEvent: (warehouseId) => {
    const s = get();
    const wh = s.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };
    if (!wh.activeEvent || wh.activeEvent.resolved) {
      return { ok: false, reason: 'РќРµС‚ Р°РєС‚РёРІРЅРѕРіРѕ СЃРѕР±С‹С‚РёСЏ' };
    }

    const cost = wh.activeEvent.cost;
    if (moneyToNumber(s.balanceDecimal) < cost) {
      return { ok: false, reason: `РќСѓР¶РЅРѕ ${cost.toLocaleString('ru-RU')} в‚Ѕ` };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: cost,
      category: 'warehouse_repair',
      description: `РЈСЃС‚СЂР°РЅРµРЅРёРµ СЃРѕР±С‹С‚РёСЏ РЅР° СЃРєР»Р°РґРµ В«${wh.customName}В»`,
      relatedEntityId: warehouseId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set((st) => ({
      warehouses: st.warehouses.map((w) =>
        w.id === warehouseId
          ? { ...w, activeEvent: w.activeEvent ? { ...w.activeEvent, resolved: true } : undefined, blockedUntilMonth: undefined }
          : w,
      ),
    }));
    toast.success('РЎРѕР±С‹С‚РёРµ СѓСЃС‚СЂР°РЅРµРЅРѕ, СЃРєР»Р°Рґ СЃРЅРѕРІР° СЂР°Р±РѕС‚Р°РµС‚');
    return { ok: true };
  },
    linkWarehouseToEnterprise: (enterpriseId, warehouseId) => {
    const s = get();
    const ent = s.enterprises.find((e) => e.id === enterpriseId);
    if (!ent) return { ok: false, reason: 'РџСЂРµРґРїСЂРёСЏС‚РёРµ РЅРµ РЅР°Р№РґРµРЅРѕ' };
    const wh = s.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };

    set((st) => ({
      enterprises: st.enterprises.map((e) =>
        e.id === enterpriseId ? { ...e, linkedWarehouseId: warehouseId } : e,
      ),
    }));
    toast.success(`РџСЂРёРІСЏР·Р°РЅРѕ Рє СЃРєР»Р°РґСѓ В«${wh.customName}В»`);
    return { ok: true };
  },

  unlinkWarehouseFromEnterprise: (enterpriseId) => {
    set((st) => ({
      enterprises: st.enterprises.map((e) =>
        e.id === enterpriseId ? { ...e, linkedWarehouseId: undefined } : e,
      ),
    }));
  },
    linkWarehouseToBusiness: (businessId, warehouseId) => {
    const s = get();
    const business = s.businesses.find((b) => b.id === businessId);
    if (!business) return { ok: false, reason: 'Р‘РёР·РЅРµСЃ РЅРµ РЅР°Р№РґРµРЅ' };
    const wh = s.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };

    set((st) => ({
      businesses: st.businesses.map((b) =>
        b.id === businessId ? { ...b, linkedWarehouseId: warehouseId } : b,
      ),
    }));
    toast.success(`В«${business.name}В» РїСЂРёРІСЏР·Р°РЅ Рє СЃРєР»Р°РґСѓ В«${wh.customName}В»`);
    return { ok: true };
  },

  unlinkWarehouseFromBusiness: (businessId) => {
    const s = get();
    const business = s.businesses.find((b) => b.id === businessId);
    const whId = business?.linkedWarehouseId;

    set((st) => ({
      businesses: st.businesses.map((b) =>
        b.id === businessId ? { ...b, linkedWarehouseId: undefined } : b,
      ),
      warehouses: whId
        ? st.warehouses.map((w) => {
            if (w.id !== whId) return w;
            const newReserved = { ...w.reserved };
            delete newReserved[businessId];
            return { ...w, reserved: newReserved };
          })
        : st.warehouses,
    }));
  },

  // ========== РђР Р•РќР”Рђ РќР•Р”Р’РР–РРњРћРЎРўР ==========
  togglePropertyMode: (propertyId) => {
    set((st) => {
      const current = st.propertyMode[propertyId] ?? 'personal';
      return {
        propertyMode: {
          ...st.propertyMode,
          [propertyId]: current === 'personal' ? 'rent' : 'personal',
        },
      };
    });
  },

  findTenants: (propertyId) => {
    const property = REAL_ESTATE.find((r) => r.id === propertyId);
    if (!property) return;

    const names = [
      'РђР»РµРєСЃРµР№ РЎРјРёСЂРЅРѕРІ', 'РњР°СЂРёСЏ РРІР°РЅРѕРІР°', 'Р”РјРёС‚СЂРёР№ РљРѕР·Р»РѕРІ', 'РђРЅРЅР° РџРµС‚СЂРѕРІР°',
      'РЎРµСЂРіРµР№ Р’РѕР»РєРѕРІ', 'Р•Р»РµРЅР° РЎРѕРєРѕР»РѕРІР°', 'РџР°РІРµР» РњРѕСЂРѕР·РѕРІ', 'РћР»СЊРіР° Р›РµР±РµРґРµРІР°',
    ];
    const durations = [6, 9, 12, 16, 18, 24, 36];

    const offers: RentalOffer[] = Array.from({ length: 3 }).map((_, i) => {
      const variation = 0.7 + Math.random() * 0.6;
      return {
        id: `${propertyId}_offer_${Date.now()}_${i}`,
        name: names[Math.floor(Math.random() * names.length)],
        rentPrice: Math.round(property.rentalIncome * variation),
        duration: durations[Math.floor(Math.random() * durations.length)],
      };
    });

    set((st) => ({
      activeRentalOffers: { ...st.activeRentalOffers, [propertyId]: offers },
    }));
  },

  acceptTenant: (propertyId, offerId) => {
    const s = get();
    const offer = s.activeRentalOffers[propertyId]?.find((o) => o.id === offerId);
    if (!offer) return { ok: false, reason: 'РџСЂРµРґР»РѕР¶РµРЅРёРµ РЅРµ РЅР°Р№РґРµРЅРѕ' };

    set((st) => {
      const newRented = { ...st.rentedProperties };
      newRented[propertyId] = {
        id: propertyId,
        tenantName: offer.name,
        rentPrice: offer.rentPrice,
        monthsLeft: offer.duration,
        totalMonths: offer.duration,
      };
      const newOffers = { ...st.activeRentalOffers };
      delete newOffers[propertyId];
      return {
        rentedProperties: newRented,
        activeRentalOffers: newOffers,
        propertyMode: { ...st.propertyMode, [propertyId]: 'rent' },
      };
    });
    toast.success(`РђСЂРµРЅРґР°С‚РѕСЂ РЅР°Р№РґРµРЅ: ${offer.name}`, {
      description: `${offer.rentPrice.toLocaleString('ru-RU')} в‚Ѕ/РјРµСЃ В· ${offer.duration} РјРµСЃ`,
    });
    return { ok: true };
  },

  evictTenant: (propertyId) => {
    const s = get();
    const rental = s.rentedProperties[propertyId];
    if (!rental) return { ok: false, reason: 'РќРµС‚ Р°СЂРµРЅРґР°С‚РѕСЂР°' };

    const penalty = rental.rentPrice;
    const tx = get().recordTransaction({
      direction: 'expense',
      amount: penalty,
      category: 'rental_penalty',
      description: `РЁС‚СЂР°С„ Р·Р° РІС‹СЃРµР»РµРЅРёРµ Р°СЂРµРЅРґР°С‚РѕСЂР° ${rental.tenantName}`,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set((st) => {
      const newRented = { ...st.rentedProperties };
      delete newRented[propertyId];
      return {
        rentedProperties: newRented,
        propertyMode: { ...st.propertyMode, [propertyId]: 'personal' },
      };
    });
    toast.info('РђСЂРµРЅРґР°С‚РѕСЂ РІС‹СЃРµР»РµРЅ (С€С‚СЂР°С„ ' + penalty.toLocaleString('ru-RU') + ' в‚Ѕ)');
    return { ok: true };
  },
    acceptContract: (contractId) => {
    const s = get();
    const idx = s.contracts.findIndex((c) => c.id === contractId);
    if (idx < 0) return;

    const contract = s.contracts[idx];
    const next = acceptContractEngine(contract, Math.floor(s.totalGameMonths));
    set({
      contracts: s.contracts.map((c) => (c.id === contractId ? next : c)),
    });
    toast.success(`РљРѕРЅС‚СЂР°РєС‚ РїСЂРёРЅСЏС‚: ${contract.title}`);
  },

  deliverContract: (contractId, quantity, warehouseId) => {
    const s = get();
    const idx = s.contracts.findIndex((c) => c.id === contractId);
    if (idx < 0) return { ok: false, reason: 'РљРѕРЅС‚СЂР°РєС‚ РЅРµ РЅР°Р№РґРµРЅ' };

    const whIdx = s.warehouses.findIndex((w) => w.id === warehouseId);
    if (whIdx < 0) return { ok: false, reason: 'РЎРєР»Р°Рґ РЅРµ РЅР°Р№РґРµРЅ' };

    const contract = s.contracts[idx];
    const wh = s.warehouses[whIdx];
    const adaptedWh: Warehouse = { capacity: wh.capacity, items: wh.items };

    const result = deliverContractGoods({
      contract,
      warehouse: adaptedWh,
      requestedQuantity: quantity,
      currentMonth: Math.floor(s.totalGameMonths),
      balance: s.balanceDecimal,
    });

    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    // РћР±РЅРѕРІРёС‚СЊ РІС‹Р±СЂР°РЅРЅС‹Р№ СЃРєР»Р°Рґ Рё РєРѕРЅС‚СЂР°РєС‚
    set((st) => ({
      warehouses: st.warehouses.map((w) =>
        w.id === warehouseId ? { ...w, items: result.warehouse.items } : w,
      ),
      contracts: st.contracts.map((c) =>
        c.id === contractId ? result.contract : c,
      ),
    }));

      // РќР°РіСЂР°РґР° РїСЂРё Р·Р°РІРµСЂС€РµРЅРёРё
      if (result.completed) {
        const officeBonuses = getOfficeBonuses(get());
        const boostedReward = Math.round(
          Number(result.contract.reward) * (1 + officeBonuses.contractBonus),
        );

        get().recordTransaction({
          direction: 'income',
          amount: boostedReward,
          category: 'contract_reward',
          description: `РљРѕРЅС‚СЂР°РєС‚: ${contract.title}${officeBonuses.contractBonus > 0 ? ` (+${Math.round(officeBonuses.contractBonus * 100)}%)` : ''}`,
          relatedEntityId: contractId,
        });

        // [В§11.2] РЎРїР°СЃР°С‚РµР»СЊРЅС‹Р№ РєРѕРЅС‚СЂР°РєС‚ РІС‹РїРѕР»РЅРµРЅ в†’ HealthIndex РєРѕРјРїР°РЅРёРё
        // РІРѕСЃСЃС‚Р°РЅР°РІР»РёРІР°РµС‚СЃСЏ РґРѕ RESCUE_HI_TARGET (1.05). РђРєС†РёРё РѕС‚СЃРєР°РєРёРІР°СЋС‚
        // РЅР° +50вЂ“100% РїСЂРё СЃР»РµРґСѓСЋС‰РµРј tickMarketPrices (prevHI в†’ newHI).
        if (contract.kind === 'rescue' && contract.rescuedCompanyId) {
          const targetCompanyId = contract.rescuedCompanyId;
          set((st) => ({
            marketCompanies: st.marketCompanies.map((c) => {
              if (c.id !== targetCompanyId) return c;
              const prevHI = c.healthIndex ?? 1.0;
              return {
                ...c,
                previousHealthIndex: prevHI,
                healthIndex: 1.05,
              };
            }),
          }));
        }

        set((st) => ({
          news: [
            {
            id: `news_contract_${Date.now()}`,
            monthIndex: Math.floor(st.totalGameMonths),
            title: 'вњ… РљРѕРЅС‚СЂР°РєС‚ РІС‹РїРѕР»РЅРµРЅ',
            body: `${contract.title} В· +${result.contract.reward} в‚Ѕ`,
            companyId: contract.clientCompanyId,
            category: 'contract',
          },
          ...st.news,
        ].slice(0, 200),
      }));
    }

    return {
      ok: true,
      deliveredNow: result.deliveredNow,
      completed: result.completed,
    };
  },
  tickDeliveries: (currentMonth) => {
    const s = get();
    if (s.pendingDeliveries.length === 0) return;

    const arrived: PendingDelivery[] = [];
    const stillInTransit: PendingDelivery[] = [];

    for (const d of s.pendingDeliveries) {
      if (d.arrivalAtMonth <= currentMonth) arrived.push(d);
      else stillInTransit.push(d);
    }

    if (arrived.length === 0) return;

    const warehouses = (s.warehouses ?? []).map((w) => ({
      ...w,
      items: { ...w.items },
    }));
    const businesses = (s.businesses ?? []).map((b) => ({
      ...b,
      inventory: b.inventory ? { ...b.inventory } : undefined,
    }));
    const remainingDeliveries: PendingDelivery[] = [...stillInTransit];

    for (const d of arrived) {
      const actualUnitCost = d.quantity > 0 ? Number(d.cost) / d.quantity : 0;

      // в”Ђв”Ђ 1. РЎРєР»Р°Рґ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
      if (d.warehouseId) {
        const whIdx = warehouses.findIndex((w) => w.id === d.warehouseId);
        if (whIdx < 0) {
          remainingDeliveries.push(d);
          continue;
        }
        const wh = warehouses[whIdx];

        // C.2.2: СЃРєР»Р°Рґ Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅ СЃРѕР±С‹С‚РёРµРј в†’ РЅРµ РїСЂРёРЅРёРјР°РµРј
        if (wh.activeEvent && !wh.activeEvent.resolved) {
          remainingDeliveries.push(d);
          continue;
        }

        const used = Object.values(wh.items).reduce((sum, i) => sum + i.quantity, 0);
        const reservedTotal = Object.values(wh.reserved ?? {}).reduce((sum, v) => sum + v, 0);
        const free = wh.capacity - used - reservedTotal;
        if (d.quantity > free) {
          remainingDeliveries.push(d);
          continue;
        }

        const existing = wh.items[d.resourceId];
        if (existing) {
          const newQty = existing.quantity + d.quantity;
          const oldCost = Number(existing.averageUnitCost) * existing.quantity;
          const addCost = actualUnitCost * d.quantity;
          wh.items[d.resourceId] = {
            ...existing,
            quantity: newQty,
            averageUnitCost: String((oldCost + addCost) / newQty),
          };
        } else {
          wh.items[d.resourceId] = {
            resourceId: d.resourceId,
            quantity: d.quantity,
            averageUnitCost: String(actualUnitCost),
          };
        }
        continue;
      }

      // в”Ђв”Ђ 2. Р‘РёР·РЅРµСЃ (СЂРѕР·РЅРёС†Р° РЅР°РїСЂСЏРјСѓСЋ) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
      if (d.businessId) {
        const bizIdx = businesses.findIndex((b) => b.id === d.businessId);
        if (bizIdx < 0) {
          remainingDeliveries.push(d);
          continue;
        }
        const biz = businesses[bizIdx];
        if (!biz.inventory) biz.inventory = {};
        const existing = biz.inventory[d.resourceId];
        if (existing) {
          const newQty = existing.quantity + d.quantity;
          const oldCost = Number(existing.averageUnitCost) * existing.quantity;
          const addCost = actualUnitCost * d.quantity;
          biz.inventory[d.resourceId] = {
            quantity: newQty,
            averageUnitCost: String((oldCost + addCost) / newQty),
          };
        } else {
          biz.inventory[d.resourceId] = {
            quantity: d.quantity,
            averageUnitCost: String(actualUnitCost),
          };
        }
        continue;
      }

      // в”Ђв”Ђ 3. Р‘РµР·Р°РґСЂРµСЃРЅР°СЏ РґРѕСЃС‚Р°РІРєР° (СЃС‚Р°СЂРѕРµ СЃРѕС…СЂР°РЅРµРЅРёРµ) вЂ” РїРѕС‚РµСЂСЏРЅР° в”Ђв”Ђ
      toast.error(`Р”РѕСЃС‚Р°РІРєР° РїРѕС‚РµСЂСЏРЅР°: ${d.quantity} Г— ${d.resourceId}`);
    }

    set({
      warehouses,
      businesses,
      pendingDeliveries: remainingDeliveries,
    });

    toast.success(`РџСЂРёР±С‹Р»Рё РґРѕСЃС‚Р°РІРєРё: ${arrived.length}`);
  },
  saveGame: () => {
    saveToStorage(browserStorage, get().getSavePayload());
  },

  loadGame: (saveData: any) => {
    if (!saveData || typeof saveData !== 'object') return;

    // РњРёРіСЂР°С†РёСЏ СЃС‚Р°СЂРѕРіРѕ СЃРµР№РІР°: РµСЃР»Рё Р±С‹Р» legacy-warehouse, РїРµСЂРµРЅРѕСЃРёРј РµРіРѕ РІ warehouses.
    const legacyWh = saveData.warehouse as Warehouse | undefined;
    const migratedWarehouses: WarehouseRuntime[] = saveData.warehouses ?? [];

    if (legacyWh && legacyWh.items && Object.keys(legacyWh.items).length > 0 && migratedWarehouses.length === 0) {
      migratedWarehouses.push({
        id: 'wh_legacy',
        customName: 'РЎС‚Р°СЂС‹Р№ СЃРєР»Р°Рґ',
        size: 'small',
        capacity: legacyWh.capacity ?? 10_000,
        items: { ...legacyWh.items },
        employees: [],
        hasTrucks: false,
        mode: 'personal',
        reserved: {},
      });
    }

    const { warehouse: _legacyWarehouse, ...restSaveData } = saveData as Record<string, unknown>;
    void _legacyWarehouse;
    set(restSaveData as Partial<GameState>);
    set({
      warehouses: migratedWarehouses,
      propertyMode: saveData.propertyMode ?? {},
      activeRentalOffers: saveData.activeRentalOffers ?? {},
      rentedProperties: saveData.rentedProperties ?? {},
      enterprises: saveData.enterprises ?? [],
      headOfficeId: saveData.headOfficeId ?? null,
      gameOver: saveData.gameOver ?? false,
      monthlyNpcSold: saveData.monthlyNpcSold ?? {},
      marketIndex: saveData.marketIndex ?? 1,
    });
    // РњРёРіСЂР°С†РёСЏ: СѓРґР°Р»С‘РЅРЅС‹Рµ Р±РёР·РЅРµСЃС‹ вЂ” РІРµСЂРЅСѓС‚СЊ РґРµРЅСЊРіРё.
    const REMOVED_BUSINESS_IDS = [
      'fastfood', 'warehouse',
      'coffee_roastery', 'food_factory', 'energy_drinks_plant', 'snack_factory',
      'it_startup', 'web_studio', 'ad_agency',
    ];
    const isRemoved = (b: { defId?: string }) =>
      b.defId !== undefined && REMOVED_BUSINESS_IDS.includes(b.defId);
    const removedBiz = get().businesses.filter(isRemoved);
    if (removedBiz.length > 0) {
      const refund = removedBiz.reduce((sum, b) => {
        const cash = Number(b.cashBalance ?? 0);
        const monthlyGross = Number(b.baseMonthlyRevenue ?? 0) * (b.level ?? 1);
        const monthlyExpenses =
          Number(b.monthlyPayroll ?? 0) +
          Number(b.monthlyRent ?? 0) +
          Number(b.monthlyUtilities ?? 0) +
          Number(b.monthlyMaintenance ?? 0);
        const monthlyProfit = Math.max(0, monthlyGross - monthlyExpenses);
        return sum + cash + monthlyProfit * 12;
      }, 0);
      set((st) => ({
        businesses: st.businesses.filter((b) => !isRemoved(b)),
      }));
      if (refund > 0) {
        get().recordTransaction({
          direction: 'income',
          amount: String(refund),
          category: 'business_refund',
          description: 'Р’РѕР·РІСЂР°С‚ РїСЂРё СѓРґР°Р»РµРЅРёРё Р±РёР·РЅРµСЃР°',
        });
      }
    }
    // РЎРёРЅС…СЂРѕРЅРёР·РёСЂРѕРІР°С‚СЊ clock СЃ СЃРѕС…СЂР°РЅС‘РЅРЅС‹Рј totalGameMonths
    const { totalGameMonths } = get();
    if (typeof totalGameMonths === 'number') {
      useClockStore.getState().load({ monthIndex: totalGameMonths });
      // Р С‹РЅРѕС‡РЅС‹Р№ С‚РёРє РјРµСЃСЏС‡РЅС‹Р№: РёРЅРґРµРєСЃ == РЅРѕРјРµСЂСѓ РјРµСЃСЏС†Р°. Р”РѕРіРѕРЅСЏСЋС‰РёС… С‚РёРєРѕРІ РЅРµС‚.
      set({
        lastMarketTickIndex: totalGameMonths,
        marketTickMinuteIndex: totalGameMonths,
      });
    }
  },

  dismissNotification: (id) => set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),

  clearProcessLog: () => set({ processLog: [] }),

  refreshQuestsIfNeeded: () => {
    const s = get();
    const key = todayKey();
    if (s.questsDate !== key) {
      set({ quests: pickDailyQuests(Date.now()), questsDate: key });
    }
  },

  buyProperty: (id) => {
    const def = REAL_ESTATE.find((r) => r.id === id);
    if (!def) return;
    const s = get();
    if (s.ownedProperty.includes(id)) return;
    if (moneyToNumber(s.balanceDecimal) < def.price) return;
    const result = get().recordTransaction({
      direction: 'expense',
      amount: def.price,
      category: 'property',
      description: `РџРѕРєСѓРїРєР° РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё: ${def.name}`,
      relatedEntityId: id,
    });
    if (!result.ok) return;

    // Р•СЃР»Рё СЌС‚Рѕ СЃРєР»Р°Рґ вЂ” СЃРѕР·РґР°С‘Рј WarehouseRuntime
    const newWarehouses = [...s.warehouses];
    if (def.category === 'warehouse') {
      const size: 'small' | 'medium' | 'large' | 'huge' =
        def.area >= 300_000 ? 'huge' :
        def.area >= 150_000 ? 'large' :
        def.area >= 50_000 ? 'medium' : 'small';

      newWarehouses.push({
        id,
        customName: def.name,
        size,
        capacity: def.area,
        items: {},
        employees: [],
        hasTrucks: false,
        mode: 'personal',
        reserved: {},
        createdAtMonth: Math.floor(s.totalGameMonths),
      });
    }

    set((st) => ({
      ownedProperty: [...st.ownedProperty, id],
      warehouses: newWarehouses,
    }));

    toast.success(`РџСЂРёРѕР±СЂРµС‚РµРЅРѕ: В«${def.name}В»`, {
      description: def.category === 'warehouse'
        ? 'РЎРєР»Р°Рґ РґРѕСЃС‚СѓРїРµРЅ РІ СЂР°Р·РґРµР»Рµ Р‘РёР·РЅРµСЃС‹ в†’ РЎРєР»Р°РґС‹'
        : `+${def.bonusPercent}% Рє РґРѕС…РѕРґСѓ Р±РёР·РЅРµСЃРѕРІ`,
    });
    get().pushNotification(`РџСЂРёРѕР±СЂРµС‚РµРЅРѕ РёРјСѓС‰РµСЃС‚РІРѕ: В«${def.name}В»`);
  },
  buyTransport: (id) => {
    const def = TRANSPORT.find((t) => t.id === id);
    if (!def) return;
    const s = get();
    if (s.ownedTransport.includes(id)) return;
    if (moneyToNumber(s.balanceDecimal) < def.price) return;
    const result = get().recordTransaction({
      direction: 'expense',
      amount: def.price,
      category: 'transport',
      description: `РџРѕРєСѓРїРєР° С‚СЂР°РЅСЃРїРѕСЂС‚Р°: ${def.name}`,
      relatedEntityId: id,
    });
    if (!result.ok) return;
    set((st) => ({ ownedTransport: [...st.ownedTransport, id] }));
    toast.success(`РџСЂРёРѕР±СЂРµС‚РµРЅРѕ: В«${def.name}В»`, {
      description: `+${def.reputation.toLocaleString('ru-RU')} СЂРµРїСѓС‚Р°С†РёРё`,
    });
    get().pushNotification(`РџСЂРёРѕР±СЂРµС‚С‘РЅ С‚СЂР°РЅСЃРїРѕСЂС‚: В«${def.name}В»`);
  },

  claimQuest: (id) => {
    const s = get();
    const quest = s.quests.find((q) => q.id === id);
    if (!quest || quest.claimed || quest.progress < quest.target) return;
    const result = get().recordTransaction({
      direction: 'income',
      amount: quest.reward,
      category: 'quest',
      description: `РљРІРµСЃС‚: ${id}`,
    });
    if (!result.ok) return;
    set((st) => ({
      quests: st.quests.map((q) => (q.id === id ? { ...q, claimed: true } : q)),
    }));  },

  claimAchievement: (id) => {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    const s = get();
    if (s.achievementsClaimed.includes(id)) return;
    let current = 0;
    if (def.type === 'totalEarned') current = s.totalEarned;
    if (def.type === 'businessCount') current = (s.businesses ?? []).length;
    if (def.type === 'companyLevel') current = getCompanyLevel(s);
    if (def.type === 'gamesPlayed') current = s.lifetimeGames;
    if (current < def.target) return;
    const result = get().recordTransaction({
      direction: 'income',
      amount: def.reward,
      category: 'achievement',
      description: `Р”РѕСЃС‚РёР¶РµРЅРёРµ: ${id}`,
      relatedEntityId: id,
    });
    if (!result.ok) return;
    set((st) => ({ achievementsClaimed: [...st.achievementsClaimed, id] }));
  },

  setCompanyName: (name) => set({ companyName: name.slice(0, 24) || 'РњРѕСЏ РРјРїРµСЂРёСЏ' }),
  setTheme: (theme) => set((st) => ({ settings: { ...st.settings, theme } })),
  toggleSetting: (key) => set((st) => ({ settings: { ...st.settings, [key]: !st.settings[key] } })),
  setSetting: (key, value) => set((st) => ({ settings: { ...st.settings, [key]: value } })),
  toggleFavorite: (id) =>
    set((st) => ({
      favoriteBusinesses: st.favoriteBusinesses.includes(id)
        ? st.favoriteBusinesses.filter((f) => f !== id)
        : [...st.favoriteBusinesses, id],
    })),


  changeCareer: (careerId) => {
  set({ currentCareerId: careerId });
  toast.success(`Р’С‹ СѓСЃС‚СЂРѕРёР»РёСЃСЊ РЅР° РЅРѕРІСѓСЋ РґРѕР»Р¶РЅРѕСЃС‚СЊ!`);
},
workCareer: () => {
  const s = get();
  if (!s.currentCareerId) return { ok: false, reason: 'Р’С‹Р±РµСЂРёС‚Рµ РїСЂРѕС„РµСЃСЃРёСЋ' };
  const career = CAREERS_BY_ID[s.currentCareerId];
  if (!career) return { ok: false, reason: 'РџСЂРѕС„РµСЃСЃРёСЏ РЅРµ РЅР°Р№РґРµРЅР°' };
  
  const prog = s.careerProgress[s.currentCareerId] || { careerId: s.currentCareerId, stageIndex: 0, experience: 0, lastWorkedMonth: -1 };
  if (Math.floor(s.totalGameMonths) <= prog.lastWorkedMonth) {
    return { ok: false, reason: 'Р’С‹ СѓР¶Рµ СЂР°Р±РѕС‚Р°Р»Рё РІ СЌС‚РѕРј РјРµСЃСЏС†Рµ' };
  }
  if (s.energy < career.energyCost) return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЌРЅРµСЂРіРёРё' };

  const mult = career.levelMultipliers[prog.stageIndex];
  const paid = career.baseIncome * mult;
  
  const nextExp = prog.experience + 10;
  let nextStageIndex = prog.stageIndex;
  // РџРѕРІС‹С€РµРЅРёРµ СЃС‚СѓРїРµРЅРё (РєР°Р¶РґС‹Рµ 100 РѕРїС‹С‚Р°, РґРѕ 9 СЃС‚СѓРїРµРЅРё)
  while (nextStageIndex < 8 && nextExp >= (nextStageIndex + 1) * 100) {
    nextStageIndex++;
  }

  const nextProg = { ...prog, experience: nextExp, stageIndex: nextStageIndex, lastWorkedMonth: Math.floor(s.totalGameMonths) };
  
  get().recordTransaction({ direction: 'income', amount: paid, category: 'work', description: `Р Р°Р±РѕС‚Р°: ${career.name}` });
  set({
    energy: s.energy - career.energyCost,
    careerProgress: { ...s.careerProgress, [s.currentCareerId]: nextProg },
    totalEarned: s.totalEarned + paid
  });
  toast.success(`Р’С‹ Р·Р°СЂР°Р±РѕС‚Р°Р»Рё ${formatMoney(paid)}!`);
  return { ok: true };
},
rest: () => {
  const s = get();
  if (Math.floor(s.totalGameMonths) <= s.lastRestMonth) return { ok: false, reason: 'РћС‚РґС‹С…Р°С‚СЊ РјРѕР¶РЅРѕ СЂР°Р· РІ РјРµСЃСЏС†' };
  set({ energy: 100, lastRestMonth: Math.floor(s.totalGameMonths) });
  toast.success('Р’С‹ РѕС‚РґРѕС…РЅСѓР»Рё. Р­РЅРµСЂРіРёСЏ РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅР°!');
  return { ok: true };
},
  // ========== Р”РћРЎРўРђР’РљРђ РќРђ Р”РћРњ ==========
  buyFoodItem: (foodId, quantity) => {
    const def = FOOD_ITEMS_BY_ID[foodId];
    if (!def) return { ok: false, reason: 'Р‘Р»СЋРґРѕ РЅРµ РЅР°Р№РґРµРЅРѕ' };
    if (quantity <= 0) return { ok: false, reason: 'РќРµРєРѕСЂСЂРµРєС‚РЅРѕРµ РєРѕР»РёС‡РµСЃС‚РІРѕ' };

    const total = def.price * quantity;
    const s = get();
    if (moneyToNumber(s.balanceDecimal) < total) {
      return { ok: false, reason: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ' };
    }

    const tx = get().recordTransaction({
      direction: 'expense',
      amount: total,
      category: 'food_delivery',
      description: `Р”РѕСЃС‚Р°РІРєР°: ${def.name} Г— ${quantity}`,
      relatedEntityId: foodId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РћС€РёР±РєР°' };

    set((st) => ({
      personalInventory: {
        ...st.personalInventory,
        [foodId]: (st.personalInventory[foodId] ?? 0) + quantity,
      },
    }));
    toast.success(`Р—Р°РєР°Р·Р°РЅРѕ: ${def.name} Г— ${quantity}`, {
      description: `${def.emoji} +${def.energyRestore * quantity} СЌРЅРµСЂРіРёРё РїСЂРё СѓРїРѕС‚СЂРµР±Р»РµРЅРёРё`,
    });
    return { ok: true };
  },

  consumeFoodItem: (foodId) => {
    const def = FOOD_ITEMS_BY_ID[foodId];
    if (!def) return { ok: false, reason: 'Р‘Р»СЋРґРѕ РЅРµ РЅР°Р№РґРµРЅРѕ' };
    const s = get();
    const have = s.personalInventory[foodId] ?? 0;
    if (have <= 0) return { ok: false, reason: 'РќРµС‚ РІ РёРЅРІРµРЅС‚Р°СЂРµ' };

    const nextEnergy = Math.min(100, s.energy + def.energyRestore);
    set((st) => {
      const nextInv = { ...st.personalInventory };
      if (have - 1 <= 0) delete nextInv[foodId];
      else nextInv[foodId] = have - 1;
      return { energy: nextEnergy, personalInventory: nextInv };
    });
    toast.success(`РЎСЉРµРґРµРЅРѕ: ${def.name}`, {
      description: `+${nextEnergy - s.energy} СЌРЅРµСЂРіРёРё`,
    });
    return { ok: true };
  },
  // ===== DevTools =====
  addBalance: (amount: number) => {
    if (amount === 0) return;
    get().recordTransaction({
      direction: amount > 0 ? 'income' : 'expense',
      amount: Math.abs(amount),
      category: 'devtools',
      description: 'DevTools: addBalance',
    });
    if (amount > 0) {
      set((s) => ({ totalEarned: s.totalEarned + amount }));
    }
  },
      recordTransaction: (input) => {
    const s = get();
    const monthIndex = s.totalGameMonths;

    const result = applyWalletTransaction({
      balance: s.balanceDecimal,
      amount: toDecimal(input.amount).toString(),
      direction: input.direction,
      monthIndex,
      accountId: 'player_main',
      category: input.category,
      description: input.description,
      allowNegative: input.allowNegative,
      relatedEntityId: input.relatedEntityId,
    });

    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    // РћР±СЂРµР·Р°РµРј Р¶СѓСЂРЅР°Р» вЂ” С…СЂР°РЅРёРј С‚РѕР»СЊРєРѕ РїРѕСЃР»РµРґРЅРёРµ N РјРµСЃСЏС†РµРІ
    const minMonth = monthIndex - s.financeJournalKeepMonths;
    const trimmedJournal = [
      ...s.financeJournal.filter((e) => e.monthIndex >= minMonth),
      result.entry,
    ];

    set({
      balanceDecimal: result.balance,
      balance: moneyToNumber(result.balance),
      financeJournal: trimmedJournal,
    });

    return { ok: true };
  },

  getMonthLedger: (monthIndex) => {
    const allEntries = get().financeJournal.filter(
      (e) => e.monthIndex === monthIndex,
    );
    // РЎС‡РёС‚Р°РµРј С‚РѕР»СЊРєРѕ РѕРїРµСЂР°С†РёРё РїРѕ РєРѕС€РµР»СЊРєСѓ РёРіСЂРѕРєР°. Р‘РёР·РЅРµСЃ-СЃС‡РµС‚Р°
    // (accountId = 'business:xxx') вЂ” РІРЅСѓС‚СЂРµРЅРЅРёРµ, РІ РґРѕС…РѕРґ/СЂР°СЃС…РѕРґ РёРіСЂРѕРєР° РЅРµ РёРґСѓС‚.
    let income: Money = '0';
    let expenses: Money = '0';
    for (const entry of allEntries) {
      if (entry.accountId !== 'player_main') continue;
      if (entry.direction === 'income') {
        income = moneyAdd(income, entry.amount);
      } else {
        expenses = moneyAdd(expenses, entry.amount);
      }
    }
    return {
      income,
      expenses,
      net: moneySub(income, expenses),
      entries: allEntries,
    };
  },
    getMonthLedgerByCategory: (monthIndex) => {
    const entries = get().financeJournal.filter((e) => e.monthIndex === monthIndex);
    const income: Record<string, Money> = {};
    const expenses: Record<string, Money> = {};

    for (const entry of entries) {
      const bucket = entry.direction === 'income' ? income : expenses;
      const current = bucket[entry.category];
      bucket[entry.category] = current
        ? moneyAdd(current, entry.amount)
        : entry.amount;
    }

    return { income, expenses };
  },

  // ========== Р¤РћРќР”РћР’Р«Р™ Р Р«РќРћРљ ==========
  buyShares: (companyId, shares) => {
    const s = get();
    const company = s.marketCompanies.find((c) => c.id === companyId);
    if (!company) return { ok: false, reason: 'РљРѕРјРїР°РЅРёСЏ РЅРµ РЅР°Р№РґРµРЅР°' };

    const existing = s.marketPositions.find((p) => p.companyId === companyId);
    const result = buyShares({
      cash: s.balanceDecimal,
      companyId,
      currentPrice: company.price,
      shares,
      existingPosition: existing,
      policy: TRADE_POLICY,
    });
    if (!result.ok) return { ok: false, reason: result.reason };

    const { result: trade } = result;
    const gross = trade.grossAmount;
    const commission = trade.commission;
    const total = moneyAdd(gross, commission);

    // РЎРїРёСЃР°С‚СЊ РґРµРЅСЊРіРё (gross + commission) С‡РµСЂРµР· recordTransaction
    const tx = get().recordTransaction({
      direction: 'expense',
      amount: total,
      category: 'stock_buy',
      description: `РџРѕРєСѓРїРєР° Р°РєС†РёР№: ${company.name} Г— ${shares}`,
      relatedEntityId: companyId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРїРёСЃР°С‚СЊ' };

    // РћР±РЅРѕРІРёС‚СЊ РїРѕСЂС‚С„РµР»СЊ
    const newPositions = existing
      ? s.marketPositions.map((p) => (p.companyId === companyId ? trade.position! : p))
      : [...s.marketPositions, trade.position!];

    set({
      marketPositions: newPositions,
    });

    toast.success(`РљСѓРїР»РµРЅРѕ ${shares} Р°РєС†РёР№ ${company.name}`, {
      description: `РџРѕС‚СЂР°С‡РµРЅРѕ ${formatMoney(total)}`,
    });
    return { ok: true };
  },

  sellShares: (companyId, shares) => {
    const s = get();
    const company = s.marketCompanies.find((c) => c.id === companyId);
    if (!company) return { ok: false, reason: 'РљРѕРјРїР°РЅРёСЏ РЅРµ РЅР°Р№РґРµРЅР°' };
    const position = s.marketPositions.find((p) => p.companyId === companyId);
    if (!position) return { ok: false, reason: 'РќРµС‚ С‚Р°РєРѕР№ РїРѕР·РёС†РёРё' };

    const result = sellShares({
      cash: s.balanceDecimal,
      companyId,
      currentPrice: company.price,
      shares,
      position,
      policy: TRADE_POLICY,
    });
    if (!result.ok) return { ok: false, reason: result.reason };

    const { result: trade } = result;
    const net = trade.cash;
    const proceeds = moneySub(net, s.balanceDecimal); // СЂР°Р·РЅРёС†Р°

    // РќР°С‡РёСЃР»РёС‚СЊ СЃСЂРµРґСЃС‚РІР° С‡РµСЂРµР· recordTransaction
    const tx = get().recordTransaction({
      direction: 'income',
      amount: proceeds,
      category: 'stock_sell',
      description: `РџСЂРѕРґР°Р¶Р° Р°РєС†РёР№: ${company.name} Г— ${shares}`,
      relatedEntityId: companyId,
    });
    if (!tx.ok) return { ok: false, reason: tx.reason ?? 'РќРµ СѓРґР°Р»РѕСЃСЊ РЅР°С‡РёСЃР»РёС‚СЊ' };

    const newPositions = trade.position
      ? s.marketPositions.map((p) => (p.companyId === companyId ? trade.position! : p))
      : s.marketPositions.filter((p) => p.companyId !== companyId);

    set({ marketPositions: newPositions });

    const profit = trade.realizedPnl;
    toast.success(`РџСЂРѕРґР°РЅРѕ ${shares} Р°РєС†РёР№ ${company.name}`, {
      description: `РџРѕР»СѓС‡РµРЅРѕ ${formatMoney(proceeds)} В· P&L ${formatMoney(profit)}`,
    });
    return { ok: true, profit };
  },

  hardReset: () => {
    const initial = (useGameStore as any).getInitialState?.();
    if (initial) set(initial);
    useClockStore.getState().reset();
  },
}));

export { QUEST_POOL };

// РЎРѕС…СЂР°РЅСЏРµРј "С‡РёСЃС‚РѕРµ" РЅР°С‡Р°Р»СЊРЅРѕРµ СЃРѕСЃС‚РѕСЏРЅРёРµ РґР»СЏ СЃР±СЂРѕСЃР°.
// Р’РђР–РќРћ: РЅРµ РїСЂРѕРїСѓСЃРєР°РµРј С‡РµСЂРµР· JSON вЂ” РёРЅР°С‡Рµ РІС‹СЂРµР¶СѓС‚СЃСЏ РІСЃРµ actions (С„СѓРЅРєС†РёРё),
// Рё РїРѕСЃР»Рµ hardReset СЃС‚РѕСЂ РѕСЃС‚Р°РЅРµС‚СЃСЏ Р±РµР· recordTransaction, buyShares Рё С‚.Рґ.
const _initial = useGameStore.getState();
(useGameStore as any).getInitialState = () => _initial;
// DevTools: РґРѕСЃС‚СѓРї Рє СЃС‚РѕСЂСѓ РёР· РєРѕРЅСЃРѕР»Рё Р±СЂР°СѓР·РµСЂР° (С‚РѕР»СЊРєРѕ РІ dev).
if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  (window as any).__game = useGameStore;
}
