// src/game/debug/processLog.ts
// [Отладка] Хелперы для журнала процессов.
// Используются процессорами месяца и экшенами store для записи
// всех значимых событий (начисления, списания, изменения состояния).
//
// Retention: N последних игровых месяцев (processLogKeepMonths).
// Мягкий лимит на размер: 10_000 записей — на случай раздувания.

import type { GameState } from '../store';
import type { ProcessLogEntry } from '../domain/types';

let counter = 0;
function nextId(): string {
  counter++;
  return `log_${Date.now()}_${counter}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Добавить записи в журнал. Возвращает НОВЫЙ state (иммутабельно).
 * Если entries пуст — возвращает state без изменений.
 */
export function appendProcessLog(
  state: GameState,
  entries: Array<Omit<ProcessLogEntry, 'id'>>,
): GameState {
  if (!entries || entries.length === 0) return state;
  const withIds: ProcessLogEntry[] = entries.map((e) => ({ ...e, id: nextId() }));
  return {
    ...state,
    processLog: [...(state.processLog ?? []), ...withIds],
  };
}

/**
 * Обрезать журнал: оставить только последние `keepMonths` месяцев
 * относительно `currentMonth`, и не более MAX_ENTRIES записей.
 */
export function trimProcessLog(
  state: GameState,
  currentMonth: number,
): GameState {
  const keepMonths = state.processLogKeepMonths ?? 12;
  const log = state.processLog ?? [];
  if (log.length === 0) return state;

  const minMonth = currentMonth - keepMonths;
  let trimmed = log.filter((e) => e.monthIndex >= minMonth);

  const MAX_ENTRIES = 10_000;
  if (trimmed.length > MAX_ENTRIES) {
    trimmed = trimmed.slice(trimmed.length - MAX_ENTRIES);
  }

  if (trimmed.length === log.length) return state;
  return { ...state, processLog: trimmed };
}