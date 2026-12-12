// src/game/finance/fnsAuditProcessor.ts
// [§9.3] Детерминированная налоговая проверка ФНС.
// Работает только для бизнесов в режиме 'optimization'.
//
// Логика:
//   1. fnsAttentionIndex += 0.18/мес (в оптимизации)
//   2. + 0.10/мес, если у бизнеса есть штатный бухгалтер
//   3. / 2, если у игрока открыт «Бухгалтерское и аудиторское бюро»
//   4. Порог 0.40 → проверка:
//        штраф = 0.75 × сумма taxSavingsHistory (последние 6 мес)
//        индекс и история сбрасываются
//
// В режиме 'white' индекс НЕ уменьшается (GDD §9.3 не описывает снижение).

import type { GameState } from '../store';
import type { MonthlyProcessor } from '../simulation/monthlyKernel';
import { appendProcessLog } from '../debug/processLog';
import type { ProcessLogEntry } from '../domain/types';
// (импорты удалены — не использовались, см. TS6133)

/** [§9.3] Скорость роста внимания ФНС в оптимизации. */
const ATTENTION_GROWTH_PER_MONTH = 0.18;
/** [§9.3] Доп. рост при штатном бухгалтере. */
const ATTENTION_ACCOUNTANT_GROWTH = 0.10;
/** [§9.3] Порог детерминированной проверки. */
const AUDIT_THRESHOLD = 0.40;
/** [§9.3] Доля штрафа от сэкономленного за 6 мес. */
const AUDIT_FINE_RATIO = 0.75;

export const fnsAuditProcessor: MonthlyProcessor<GameState> = {
  id: 'fns-audit',
  order: 22, // сразу после businesses (15) и warehouse-процессоров (16–17)
  run: (state, month) => {
    if (!Array.isArray(state.businesses) || state.businesses.length === 0) {
      return state;
    }

    const hasAccountingBureau = (state.enterprises ?? []).some(
      (e) => e.defId === 'off_accounting_bureau' && e.status !== 'closed',
    );

    const journal = [...state.financeJournal];
    let news = state.news ?? [];

    const updatedBusinesses = state.businesses.map((b) => {
      // Белый режим — ничего не накапливаем.
      if (b.taxRegime !== 'optimization') {
        return b;
      }

      // 1. Рост индекса
      let index = (b.fnsAttentionIndex ?? 0) + ATTENTION_GROWTH_PER_MONTH;

      // 2. Штатный бухгалтер замедляет рост (точнее — привлекает внимание)
      const hasAccountant = state.employees.some(
        (e) => e.businessId === b.id && e.role === 'accountant',
      );
      if (hasAccountant) index += ATTENTION_ACCOUNTANT_GROWTH;

      // 3. Бухгалтерское бюро делит индекс вдвое
      if (hasAccountingBureau) index /= 2;

      // 4. Проверка
      if (index < AUDIT_THRESHOLD) {
        return { ...b, fnsAttentionIndex: index };
      }

      // Детерминированная проверка
      const saved6m = (b.taxSavingsHistory ?? []).reduce(
        (sum, v) => sum + (Number.isFinite(v) ? v : 0),
        0,
      );
      const fine = Math.round(saved6m * AUDIT_FINE_RATIO);

      // Списание с кассы бизнеса; при нехватке — в accruedLiabilities
      const cash = Number(b.cashBalance);
      let newCash = cash;
      let newLiabilities = Number(b.accruedLiabilities ?? '0');
      if (cash >= fine) {
        newCash = cash - fine;
      } else {
        newCash = 0;
        newLiabilities += fine - cash;
      }

      journal.push({
        id: `ledger-fns-audit-${b.id}-${month}-${Date.now()}`,
        monthIndex: month,
        accountId: `business:${b.id}`,
        direction: 'expense',
        category: 'tax',
        amount: String(fine),
        description: `${b.name}: штраф ФНС (оптимизация). Сэкономлено за 6 мес: ${Math.round(saved6m)} ₽`,
        relatedEntityId: b.id,
      });

      news = [
        {
          id: `news_fns_audit_${b.id}_${month}`,
          monthIndex: month,
          title: `🚨 Налоговая проверка: «${b.name}»`,
          body: `Индекс внимания ФНС превысил 40%. Штраф ${fine.toLocaleString('ru-RU')} ₽ (75% сэкономленного за 6 мес).`,
          category: 'event',
        },
        ...news,
      ].slice(0, 200);

      return {
        ...b,
        cashBalance: String(newCash),
        accruedLiabilities: String(newLiabilities),
        fnsAttentionIndex: 0,
        taxSavingsHistory: [],
      };
    });

    // [Отладка] Логируем рост индекса ФНС и проверки
    const log: Array<Omit<ProcessLogEntry, 'id'>> = [];
    for (const b of updatedBusinesses) {
      if (b.taxRegime !== 'optimization') continue;
      const prevIdx = state.businesses.find((x) => x.id === b.id)?.fnsAttentionIndex ?? 0;
      const newIdx = b.fnsAttentionIndex ?? 0;
      if (Math.abs(newIdx - prevIdx) > 0.001) {
        log.push({
          monthIndex: month,
          processor: 'fns-audit',
          category: 'state',
          entityType: 'business',
          entityId: b.id,
          entityName: b.name,
          message: `${b.name}: индекс ФНС ${(prevIdx * 100).toFixed(1)}% → ${(newIdx * 100).toFixed(1)}%${newIdx === 0 ? ' (сброс после проверки)' : ''}`,
          meta: { prevIndex: prevIdx, newIndex: newIdx },
        });
      }
    }

    return appendProcessLog({
      ...state,
      businesses: updatedBusinesses,
      financeJournal: journal,
      news,
    }, log);
  },
};