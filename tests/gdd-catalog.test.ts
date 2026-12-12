// Эталон GDDFC.txt v2.0 (SSOT): таблицы 14.1-14.4, ставки вкладов (15).
// Красный тест = расхождение кода с GDD (бэклог синхронизации). GDD не менять.
import { describe, it, expect } from 'vitest';
import { RESOURCES, RESOURCES_BY_ID } from '../src/data/resources';
import { BUSINESSES, BUSINESSES_BY_ID } from '../src/data/businesses';
import { PRODUCTIONS, PRODUCTIONS_BY_ID } from '../src/data/productions';
import { OFFICE_COMPANIES, OFFICE_COMPANIES_BY_ID, canOpenOffice } from '../src/data/officeCompanies';
import { DEPOSIT_RATES_BY_TERM, SAVINGS_MONTHLY_RATE, getDepositMonthlyRate } from '../src/data/deposits';

const round2 = (n: number) => Math.round(n * 100) / 100;

function cmpRecord(id: string, field: string, want: Record<string, number>, got?: Record<string, number>): string[] {
  const errs: string[] = [];
  const g = got ?? {};
  for (const [k, v] of Object.entries(want)) if (g[k] !== v) errs.push(`${id}.${field}.${k}: code=${g[k]} gdd=${v}`);
  for (const k of Object.keys(g)) if (!(k in want)) errs.push(`${id}.${field}.${k}: лишний ключ в коде (${g[k]})`);
  return errs;
}

// [id, group, basePrice, importShare, unit] — GDD 14.1
type RRow = [string, string, number, number, string];
const GDD_RESOURCES: RRow[] = [
  ['green_coffee','raw',400,1.00,'кг'], ['tea_leaf','raw',600,0.90,'кг'],
  ['milk','raw',60,0.00,'л'], ['flour','raw',40,0.00,'кг'],
  ['sugar','raw',55,0.10,'кг'], ['water','raw',10,0.00,'усл.ед.'],
  ['potato','raw',35,0.00,'кг'], ['oil','raw',120,0.10,'л'],
  ['taurine_mix','raw',500,0.80,'кг'], ['building_mat','raw',8000,0.10,'т'],
  ['wood','raw',200,0.00,'ед.'], ['textile','raw',500,0.40,'ед.'],
  ['glass','raw',300,0.10,'ед.'], ['waste','raw',20,0.00,'кг'],
  ['crude_oil','raw',1500,0.00,'барр.'],
  ['roasted_coffee','goods',900,0.50,'кг'], ['tea','goods',1200,0.50,'кг'],
  ['semi_finished','goods',250,0.00,'кг'], ['food','goods',200,0.00,'кг'],
  ['drinks','goods',100,0.00,'л'], ['snacks','goods',120,0.10,'упак.'],
  ['energy_drinks','goods',90,0.10,'банка'], ['pastry','goods',60,0.00,'шт'],
  ['sweets','goods',80,0.00,'шт'], ['clothes','goods',1500,0.60,'шт'],
  ['sport_goods','goods',2500,0.50,'шт'], ['meds','goods',300,0.50,'упак.'],
  ['electronics','goods',15000,0.80,'шт'], ['parts','goods',4000,0.30,'шт'],
  ['chem','goods',300,0.10,'л'],
  ['packaging','industrial',50,0.00,'шт'], ['construction_mix','industrial',500,0.00,'мешок'],
  ['metal_structures','industrial',3000,0.00,'шт'], ['furniture','industrial',5000,0.00,'шт'],
  ['refrigeration','industrial',50000,0.20,'шт'], ['automation','industrial',20000,0.20,'шт'],
  ['cleaning','industrial',200,0.00,'л'], ['med_supplies','industrial',500,0.20,'упак.'],
  ['filters','industrial',8000,0.10,'шт'], ['recycled','industrial',100,0.00,'кг'],
  ['windows','industrial',15000,0.00,'шт'], ['lighting','industrial',3000,0.10,'шт'],
  ['lubricants','industrial',800,0.00,'л'],
  ['fuel','fuel',70,0.00,'л'],
  ['med_equipment','equipment',2000000,0.70,'компл.'], ['it_equipment','equipment',500000,0.70,'компл.'],
];

// [id, unlockLevel, baseRevenue, сырьё, payroll, fixedCosts, premisesPrice] — GDD 14.2
type BRow = [string, number, number, number, number, number, number];
const GDD_BUSINESSES: BRow[] = [
  ['coffee_shop',0,210000,62000,48000,35000,700000],
  ['tea_house',1,190000,52000,45000,30000,600000],
  ['bakery',2,349920,181800,55000,40000,800000],
  ['grocery_store',2,435000,240000,65000,55000,1150000],
  ['courier_service',3,280000,65000,90000,45000,900000],
  ['carwash',4,250000,55000,70000,45000,950000],
  ['pharmacy',4,395000,195000,75000,50000,1100000],
  ['confectionery',4,375840,192600,70000,45000,900000],
  ['restaurant',5,620000,215000,165000,110000,2200000],
  ['sport_store',5,455000,235000,75000,60000,1300000],
  ['clothing_store',6,560000,285000,90000,75000,1600000],
  ['fitness',7,420000,55000,145000,85000,1850000],
  ['logistics_company',8,680000,195000,210000,105000,2200000],
  ['autoservice',9,480000,155000,145000,70000,1500000],
  ['electronics_store',10,845000,470000,120000,95000,2100000],
  ['cinema',12,640000,130000,180000,130000,2900000],
  ['hotel',15,880000,140000,260000,180000,4200000],
  ['construction_co',20,1200000,420000,360000,160000,3600000],
  ['clinic',20,1350000,320000,420000,200000,4500000],
  ['oil_extraction',25,1944000,864000,360000,260000,5200000],
  ['oil_refinery',30,4100400,2460000,480000,380000,7800000],
];

// [id, unlock, партий/мес, вход/партия, выход/партия, выручка, ФОТ, F] — GDD 14.3
type PRow = [string, number, number, Record<string, number>, Record<string, number>, number, number, number];
const GDD_PRODUCTIONS: PRow[] = [
  ['prod_recycling',1,22,{waste:300,building_mat:1},{recycled:240},475200,45000,30000],
  ['prod_packaging',2,36,{building_mat:1,recycled:20},{packaging:320},518400,48000,30000],
  ['prod_construction_mix',3,22,{building_mat:1,water:20,glass:10},{construction_mix:45},445500,60000,40000],
  ['prod_cleaning',4,65,{chem:10,water:40,packaging:40},{cleaning:45},526500,52000,35000],
  ['prod_soda',5,22,{water:100,sugar:30,taurine_mix:5,packaging:200},{drinks:160,energy_drinks:160},601920,75000,50000],
  ['prod_metal',6,28,{building_mat:2,recycled:30,fuel:50},{metal_structures:12},907200,80000,55000],
  ['prod_med_supplies',7,50,{textile:10,chem:8,packaging:30},{med_supplies:30},675000,68000,42000],
  ['prod_furniture',8,22,{wood:25,textile:8,metal_structures:2},{furniture:6},594000,82000,50000],
  ['prod_lighting',10,24,{electronics:1,metal_structures:2,glass:20},{lighting:15},972000,90000,55000],
  ['prod_autoparts',11,22,{metal_structures:3,lubricants:10,electronics:1},{parts:14},1108800,110000,65000],
  ['prod_windows',12,20,{glass:40,metal_structures:4,building_mat:1},{windows:4},1080000,115000,75000],
  ['prod_filters',14,34,{metal_structures:2,electronics:1,recycled:40},{filters:5},1224000,105000,65000],
  ['prod_automation',16,18,{electronics:2,metal_structures:4},{automation:4},1296000,140000,80000],
  ['prod_refrigeration',18,16,{electronics:2,metal_structures:5,glass:20},{refrigeration:2},1440000,165000,95000],
];

// [id, unlock, выручка, ФОТ, F] — GDD 14.4
type ORow = [string, number, number, number, number];
const GDD_OFFICES: ORow[] = [
  ['off_hr_bureau',4,125000,75000,65000],
  ['off_accounting_bureau',5,140000,85000,75000],
  ['off_procurement_center',6,155000,95000,85000],
  ['off_analytics_center',8,175000,105000,95000],
  ['off_insurance_bureau',9,150000,90000,80000],
  ['off_legal_bureau',10,190000,115000,100000],
  ['off_quality_lab',11,195000,115000,105000],
  ['off_engineering_service',12,200000,120000,105000],
  ['off_project_bureau',13,210000,125000,110000],
  ['off_system_integrator',14,240000,145000,125000],
  ['off_game_studio',15,295000,165000,145000],
];

describe('GDD 14.1 — каталог ресурсов', () => {
  it('46 ресурсов, id уникальны', () => {
    expect(RESOURCES.length).toBe(46);
    expect(new Set(RESOURCES.map(r => r.id)).size).toBe(46);
  });
  it('группы: 15 сырья / 15 товаров / 13 промтоваров / 1 топливо / 2 оборудования', () => {
    const by = (g: string) => RESOURCES.filter(r => r.group === g).length;
    expect({ raw: by('raw'), goods: by('goods'), industrial: by('industrial'), fuel: by('fuel'), equipment: by('equipment') })
      .toEqual({ raw: 15, goods: 15, industrial: 13, fuel: 1, equipment: 2 });
  });
  it('рудименты v1.0 удалены (food_energy/drink_energy/ile), textile есть', () => {
    for (const bad of ['food_energy', 'drink_energy', 'ile']) expect(RESOURCES_BY_ID[bad]).toBeUndefined();
    expect(RESOURCES_BY_ID['textile']).toBeDefined();
  });
  it('basePrice/importShare/group всех 46 = таблица 14.1', () => {
    const errs: string[] = [];
    for (const [id, group, price, imp] of GDD_RESOURCES) {
      const r = RESOURCES_BY_ID[id];
      if (!r) { errs.push(`${id}: ОТСУТСТВУЕТ`); continue; }
      if (r.group !== group) errs.push(`${id}.group: code=${r.group} gdd=${group}`);
      if (r.basePrice !== price) errs.push(`${id}.basePrice: code=${r.basePrice} gdd=${price}`);
      if (round2(r.importShare) !== imp) errs.push(`${id}.importShare: code=${r.importShare} gdd=${imp}`);
    }
    expect(errs).toEqual([]);
  });
  it('единицы измерения = таблица 14.1 [БЭКЛОГ: ожидаемо красное]', () => {
    const errs: string[] = [];
    for (const [id, , , , unit] of GDD_RESOURCES) {
      const r = RESOURCES_BY_ID[id];
      if (r && r.unit !== unit) errs.push(`${id}.unit: code=${r.unit} gdd=${unit}`);
    }
    expect(errs).toEqual([]);
  });
  it('у всех есть tags и раздельные лимиты B2B/B2C', () => {
    for (const r of RESOURCES) {
      expect(Array.isArray(r.tags), r.id).toBe(true);
      expect(r.npcB2BDemand, r.id).toBeGreaterThanOrEqual(0);
      expect(r.npcB2CDemand, r.id).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('GDD 14.2 — 21 базовый бизнес', () => {
  it('21 бизнес, id уникальны', () => {
    expect(BUSINESSES.length).toBe(21);
    expect(new Set(BUSINESSES.map(b => b.id)).size).toBe(21);
  });
  it('unlock/выручка/ФОТ/F/premisesPrice = таблица 14.2', () => {
    const errs: string[] = [];
    for (const [id, lvl, rev, , pay, f, prem] of GDD_BUSINESSES) {
      const b = BUSINESSES_BY_ID[id];
      if (!b) { errs.push(`${id}: ОТСУТСТВУЕТ`); continue; }
      if (b.unlockLevel !== lvl) errs.push(`${id}.unlockLevel: code=${b.unlockLevel} gdd=${lvl}`);
      if (b.baseRevenue !== rev) errs.push(`${id}.baseRevenue: code=${b.baseRevenue} gdd=${rev}`);
      if (b.payroll !== pay) errs.push(`${id}.payroll: code=${b.payroll} gdd=${pay}`);
      if (b.fixedCosts !== f) errs.push(`${id}.fixedCosts: code=${b.fixedCosts} gdd=${f}`);
      if (b.premisesPrice !== prem) errs.push(`${id}.premisesPrice: code=${b.premisesPrice} gdd=${prem}`);
    }
    expect(errs).toEqual([]);
  });
  it('сырьё = сумма keyResources x basePrice (колонка Сырьё 14.2)', () => {
    const errs: string[] = [];
    for (const [id, , , raw] of GDD_BUSINESSES) {
      const b = BUSINESSES_BY_ID[id];
      if (!b) continue;
      const cost = round2(Object.entries(b.keyResources).reduce((s, [k, q]) => s + q * (RESOURCES_BY_ID[k]?.basePrice ?? 0), 0));
      if (cost !== raw) errs.push(`${id}: сырьё code=${cost} gdd=${raw}`);
    }
    expect(errs).toEqual([]);
  });
  it('производители: выручка = сумма produces x basePrice x 0.90 (B2B)', () => {
    const errs: string[] = [];
    for (const b of BUSINESSES) {
      if (!b.produces) continue;
      const rev = round2(Object.entries(b.produces).reduce((s, [k, q]) => s + q * (RESOURCES_BY_ID[k]?.basePrice ?? 0), 0) * 0.9);
      if (rev !== b.baseRevenue) errs.push(`${b.id}: выручка от выпуска code=${b.baseRevenue} расчёт=${rev}`);
    }
    expect(errs).toEqual([]);
  });
});

describe('GDD 14.3 — 14 производств', () => {
  it('14 производств, id уникальны', () => {
    expect(PRODUCTIONS.length).toBe(14);
    expect(new Set(PRODUCTIONS.map(p => p.id)).size).toBe(14);
  });
  it('месячные рецепты = партия x партий/мес (14.3)', () => {
    const errs: string[] = [];
    const scale = (rec: Record<string, number>, n: number) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, v * n]));
    for (const [id, , n, inp, out] of GDD_PRODUCTIONS) {
      const p = PRODUCTIONS_BY_ID[id];
      if (!p) { errs.push(`${id}: ОТСУТСТВУЕТ`); continue; }
      errs.push(...cmpRecord(id, 'keyResources', scale(inp, n), p.keyResources));
      errs.push(...cmpRecord(id, 'produces', scale(out, n), p.produces));
    }
    expect(errs).toEqual([]);
  });
  it('unlock/выручка/ФОТ/F = таблица 14.3', () => {
    const errs: string[] = [];
    for (const [id, lvl, , , , rev, pay, f] of GDD_PRODUCTIONS) {
      const p = PRODUCTIONS_BY_ID[id];
      if (!p) continue;
      if (p.unlockLevel !== lvl) errs.push(`${id}.unlockLevel: code=${p.unlockLevel} gdd=${lvl}`);
      if (p.baseRevenue !== rev) errs.push(`${id}.baseRevenue: code=${p.baseRevenue} gdd=${rev}`);
      if (p.payroll !== pay) errs.push(`${id}.payroll: code=${p.payroll} gdd=${pay}`);
      if (p.fixedCosts !== f) errs.push(`${id}.fixedCosts: code=${p.fixedCosts} gdd=${f}`);
    }
    expect(errs).toEqual([]);
  });
  it('нет самоциклов: выход не входит во вход того же производства (parts->parts убран)', () => {
    for (const p of PRODUCTIONS) {
      for (const out of Object.keys(p.produces)) {
        expect(p.keyResources[out], `${p.id}: ${out} во входе`).toBeUndefined();
      }
    }
  });
});

describe('GDD 14.4 — 11 офисов', () => {
  it('11 офисов, id уникальны, uniquePerGroup у всех', () => {
    expect(OFFICE_COMPANIES.length).toBe(11);
    expect(new Set(OFFICE_COMPANIES.map(o => o.id)).size).toBe(11);
    for (const o of OFFICE_COMPANIES) expect(o.uniquePerGroup, o.id).toBe(true);
  });
  it('baseRevenue = таблица 14.4', () => {
    const errs: string[] = [];
    for (const [id, , rev] of GDD_OFFICES) {
      const o = OFFICE_COMPANIES_BY_ID[id];
      if (!o) { errs.push(`${id}: ОТСУТСТВУЕТ`); continue; }
      if (o.baseRevenue !== rev) errs.push(`${id}.baseRevenue: code=${o.baseRevenue} gdd=${rev}`);
    }
    expect(errs).toEqual([]);
  });
  it('fixedCosts = таблица 14.4 [БЭКЛОГ: ожидаемо красное]', () => {
    const errs: string[] = [];
    for (const [id, , , , f] of GDD_OFFICES) {
      const o = OFFICE_COMPANIES_BY_ID[id];
      if (o && o.fixedCosts !== f) errs.push(`${id}.fixedCosts: code=${o.fixedCosts} gdd=${f}`);
    }
    expect(errs).toEqual([]);
  });
  it('unlockLevel = таблица 14.4 [БЭКЛОГ: ожидаемо красное]', () => {
    const errs: string[] = [];
    for (const [id, lvl] of GDD_OFFICES) {
      const o = OFFICE_COMPANIES_BY_ID[id];
      if (o && o.unlockLevel !== lvl) errs.push(`${id}.unlockLevel: code=${o.unlockLevel} gdd=${lvl}`);
    }
    expect(errs).toEqual([]);
  });
  it('бонусы холдингу = 14.4', () => {
    const want: Record<string, Array<[string, number]>> = {
      off_hr_bureau: [['hireQuality',0.10],['turnoverReduction',0.50],['hiringCostReduction',0.40]],
      off_accounting_bureau: [['taxReduction',0.15]],
      off_procurement_center: [['purchaseDiscount',0.10]],
      off_analytics_center: [['demandBonus',0.10]],
      off_insurance_bureau: [['insuranceDiscount',0.20]],
      off_legal_bureau: [['contractBonus',0.10],['fineReduction',0.20]],
      off_quality_lab: [['contractBonus',0.05]],
      off_engineering_service: [['breakdownReduction',0.20]],
      off_project_bureau: [['constructionDiscount',0.10]],
      off_system_integrator: [['itRevenue',0.05]],
      off_game_studio: [['entertainmentRevenue',0.05]],
    };
    const errs: string[] = [];
    for (const [id, list] of Object.entries(want)) {
      const o = OFFICE_COMPANIES_BY_ID[id];
      if (!o) { errs.push(`${id}: ОТСУТСТВУЕТ`); continue; }
      for (const [kind, value] of list) {
        const b = o.bonuses.find(x => x.kind === kind);
        if (!b) errs.push(`${id}: нет бонуса ${kind}`);
        else if (round2(b.value) !== value) errs.push(`${id}.${kind}: code=${b.value} gdd=${value}`);
      }
      if (o.bonuses.length !== list.length) errs.push(`${id}: число бонусов code=${o.bonuses.length} gdd=${list.length}`);
    }
    expect(errs).toEqual([]);
  });
  it('canOpenOffice запрещает второй офис того же типа', () => {
    const def = OFFICE_COMPANIES_BY_ID['off_hr_bureau'];
    expect(canOpenOffice(def, []).ok).toBe(true);
    expect(canOpenOffice(def, [{ id: 'off_hr_bureau' }]).ok).toBe(false);
  });
});

describe('GDD 15/10.2 — вклады', () => {
  it('месячные ставки 0.5% / 0.7% / 0.9%', () => {
    expect(DEPOSIT_RATES_BY_TERM).toEqual({ 3: 0.005, 6: 0.007, 12: 0.009 });
  });
  it('накопительный счёт ниже минимальной срочной', () => {
    expect(SAVINGS_MONTHLY_RATE).toBeLessThan(0.005);
  });
  it('недопустимый срок бросает ошибку', () => {
    expect(() => (getDepositMonthlyRate as (t: number) => number)(24)).toThrow();
  });
});

describe('Целостность ссылок каталогов', () => {
  it('keyResources/produces/requiredEquipment ссылаются только на ресурсы 14.1', () => {
    const errs: string[] = [];
    const check = (owner: string, rec?: Record<string, number>) => {
      for (const k of Object.keys(rec ?? {})) if (!RESOURCES_BY_ID[k]) errs.push(`${owner}: неизвестный ресурс ${k}`);
    };
    for (const b of BUSINESSES) { check(b.id, b.keyResources); check(b.id, b.produces); check(b.id, b.requiredEquipment); }
    for (const p of PRODUCTIONS) { check(p.id, p.keyResources); check(p.id, p.produces); check(p.id, p.requiredEquipment); }
    for (const o of OFFICE_COMPANIES) check(o.id, o.requiredEquipment);
    expect(errs).toEqual([]);
  });
});
