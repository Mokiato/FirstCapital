// src/screens/ProcessLogScreen.tsx
// [Отладка] Журнал процессов для настройки баланса.
// Показывает все события месяца (income/expense/state/event) с фильтрами и CSV-экспортом.

import { useMemo, useState } from 'react';
import { useGameStore } from '../game/store';

const CATEGORY_LABELS: Record<string, string> = {
  income: 'Доход',
  expense: 'Расход',
  state: 'Состояние',
  event: 'Событие',
  debug: 'Отладка',
};

const CATEGORY_COLORS: Record<string, string> = {
  income: 'text-[#4A7C59]',
  expense: 'text-[#A84A4A]',
  state: 'text-[#332B2B]',
  event: 'text-[#8B5A3C]',
  debug: 'text-[#776E64]',
};

export default function ProcessLogScreen() {
  const processLog = useGameStore((s) => s.processLog ?? []);
  const currentMonth = useGameStore((s) => Math.floor(s.totalGameMonths));
  const clearProcessLog = useGameStore((s) => s.clearProcessLog);

  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [selectedProcessor, setSelectedProcessor] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');

  const processors = useMemo(() => {
    const set = new Set<string>();
    for (const e of processLog) set.add(e.processor);
    return Array.from(set).sort();
  }, [processLog]);

  const months = useMemo(() => {
    const set = new Set<number>();
    for (const e of processLog) set.add(e.monthIndex);
    return Array.from(set).sort((a, b) => b - a);
  }, [processLog]);

  const filtered = useMemo(() => {
    return processLog.filter((e) => {
      if (selectedMonth !== 'all' && e.monthIndex !== selectedMonth) return false;
      if (selectedProcessor !== 'all' && e.processor !== selectedProcessor) return false;
      if (selectedCategory !== 'all' && e.category !== selectedCategory) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = `${e.entityName ?? ''} ${e.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [processLog, selectedMonth, selectedProcessor, selectedCategory, search]);

  const handleExportCSV = () => {
    const header = 'monthIndex,processor,category,entityType,entityId,entityName,message,delta';
    const rows = filtered.map((e) =>
      [
        e.monthIndex,
        e.processor,
        e.category,
        e.entityType ?? '',
        e.entityId ?? '',
        `"${(e.entityName ?? '').replace(/"/g, '""')}"`,
        `"${e.message.replace(/"/g, '""')}"`,
        e.delta ?? '',
      ].join(','),
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `process-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 md:p-8 max-w-[1400px] mx-auto bg-[#FBF9F4] min-h-screen">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#332B2B]">Журнал процессов</h1>
        <p className="font-mono text-xs text-[#776E64] uppercase tracking-widest mt-1">
          Отладочный лог · {processLog.length} записей · текущий месяц {currentMonth}
        </p>
      </div>

      {/* Фильтры */}
      <div className="bg-[#F4F1EA] border border-[#D8D0C4] p-4 mb-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select
          value={selectedMonth === 'all' ? 'all' : selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="border border-[#D8D0C4] bg-[#FBF9F4] px-3 py-2 font-mono text-sm text-[#332B2B]"
        >
          <option value="all">Все месяцы</option>
          {months.map((m) => (
            <option key={m} value={m}>Месяц {m}</option>
          ))}
        </select>

        <select
          value={selectedProcessor}
          onChange={(e) => setSelectedProcessor(e.target.value)}
          className="border border-[#D8D0C4] bg-[#FBF9F4] px-3 py-2 font-mono text-sm text-[#332B2B]"
        >
          <option value="all">Все процессоры</option>
          {processors.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="border border-[#D8D0C4] bg-[#FBF9F4] px-3 py-2 font-mono text-sm text-[#332B2B]"
        >
          <option value="all">Все категории</option>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Поиск по entity / сообщению..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#D8D0C4] bg-[#FBF9F4] px-3 py-2 font-mono text-sm text-[#332B2B] outline-none focus:border-[#8B5A3C]"
        />
      </div>

      {/* Кнопки */}
      <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
        <div className="font-mono text-xs text-[#776E64]">
          Показано {filtered.length} из {processLog.length}
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="bg-[#8B5A3C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#73482F] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Скачать CSV
          </button>
          <button
            onClick={() => {
              if (confirm('Очистить весь журнал процессов?')) clearProcessLog();
            }}
            className="border border-[#A84A4A] px-4 py-2 font-mono text-xs font-bold text-[#A84A4A] hover:bg-[#A84A4A]/10"
          >
            Очистить
          </button>
        </div>
      </div>

      {/* Таблица */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-[#D8D0C4] p-8 text-center font-mono text-sm text-[#776E64]">
          {processLog.length === 0
            ? 'Журнал пуст. Закройте месяц — записи появятся.'
            : 'По фильтрам ничего не найдено.'}
        </div>
      ) : (
        <div className="border border-[#D8D0C4] bg-[#FBF9F4] overflow-x-auto">
          <table className="w-full font-mono text-xs">
            <thead className="bg-[#F4F1EA] border-b border-[#D8D0C4]">
              <tr>
                <th className="text-left px-3 py-2 text-[#776E64] uppercase tracking-widest">Мес.</th>
                <th className="text-left px-3 py-2 text-[#776E64] uppercase tracking-widest">Процессор</th>
                <th className="text-left px-3 py-2 text-[#776E64] uppercase tracking-widest">Категория</th>
                <th className="text-left px-3 py-2 text-[#776E64] uppercase tracking-widest">Сообщение</th>
                <th className="text-right px-3 py-2 text-[#776E64] uppercase tracking-widest">Δ</th>
              </tr>
            </thead>
            <tbody>
              {filtered
                .slice(-500)
                .reverse()
                .map((e) => (
                  <tr key={e.id} className="border-b border-[#D8D0C4]/50 hover:bg-[#F4F1EA]">
                    <td className="px-3 py-1.5 text-[#776E64]">{e.monthIndex}</td>
                    <td className="px-3 py-1.5 text-[#332B2B]">{e.processor}</td>
                    <td className={`px-3 py-1.5 font-bold ${CATEGORY_COLORS[e.category] ?? ''}`}>
                      {CATEGORY_LABELS[e.category] ?? e.category}
                    </td>
                    <td className="px-3 py-1.5 text-[#332B2B]">{e.message}</td>
                    <td
                      className={`px-3 py-1.5 text-right ${
                        (e.delta ?? 0) < 0
                          ? 'text-[#A84A4A]'
                          : (e.delta ?? 0) > 0
                            ? 'text-[#4A7C59]'
                            : 'text-[#776E64]'
                      }`}
                    >
                      {e.delta !== undefined
                        ? (e.delta > 0 ? '+' : '') + Math.round(e.delta).toLocaleString('ru-RU')
                        : '—'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 font-mono text-[10px] text-[#776E64] uppercase tracking-widest">
        Показаны последние 500 записей. Хранится {processLog.length} шт.
      </div>
    </div>
  );
}