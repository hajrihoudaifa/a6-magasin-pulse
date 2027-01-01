// Moteur de paie Maroc — secteur privé (DÉPÔT A6 · Espace Équipements)
// Références : Code du travail 65-99 (art. 184, 196-202), décret 2-04-570,
// LF 2027 n°60-26 (BO 7568 bis du 11/12/2026), CNSS / DGI.
// Tous les montants sont en MAD.

import { toMin, weekdayOf, fmtDateFr } from './rules'
import { holidayOf } from './holidays'
import { cycleOf } from './engine'
import * as XLSX from 'xlsx'

export const PAIE_DEFAULTS = {
  year: 2027,
  hourlyDivisor: 191,
  smigHourly: 17.92,
  cnssCap: 6000,
  cnssEmp: 0.0448,
  cnssEmployer: 0.0898,
  amoEmp: 0.0226,
 amoEmployer: 0.0411,
  familyEmployer: 0.064,
  tfpEmployer: 0.016,
  accidentEmployer: 0,
  fpCapAnnual: 35000,
  familyDeduction: 700,
  dependentsMax: 6,
  otQuota: 80,
  absenceDaysDivisor: 26,
  nightStart: '21:00',
  nightEnd: '06:00'
}

export const IR_SCALE = {
  2027: [
    { upTo: 60000, rate: 0, deduct: 0 },
    { upTo: 80000, rate: 0.10, deduct: 6000 },
    { upTo: 100000, rate: 0.20, deduct: 14000 },
    { upTo: 180000, rate: 0.34, deduct: 28000 },
    { upTo: Infinity, rate: 0.37, deduct: 33400 }
  ],
  2026: [
    { upTo: 40000, rate: 0, deduct: 0 },
    { upTo: 60000, rate: 0.10, deduct: 4000 },
    { upTo: 80000, rate: 0.20, deduct: 10000 },
    { upTo: 100000, rate: 0.30, deduct: 18000 },
    { upTo: 180000, rate: 0.34, deduct: 22000 },
    { upTo: Infinity, rate: 0.37, deduct: 27400 }
  ]
}

export const EMPTY_PROFILE = {
  baseSalary: 0,
  fixedAllowance: 0,
  taxableAllowance: 0,
  exemptAllowance: 0,
  dependents: 0,
  seniorityYears: 0,
  cimrRate: 0,
  advance: 0,
  matricule: '',
  cnssExempt: false
}

export function seniorityRate(years) {
  const y = Number(years) || 0
  if (y < 2) return 0
  if (y < 5) return 0.05
  if (y < 10) return 0.10
  if (y < 15) return 0.15
  if (y < 20) return 0.20
  return 0.25
}

export function fraisProfessionnels(monthlyTaxableGross, cfg) {
  const annual = monthlyTaxableGross * 12
  if (cfg.year >= 2027) return Math.min(monthlyTaxableGross * 0.45, cfg.fpCapAnnual / 12)
  const rate = annual <= 78000 ? 0.35 : 0.25
  const cap = annual <= 78000 ? 30000 / 12 : cfg.fpCapAnnual / 12
  return Math.min(monthlyTaxableGross * rate, cap)
}

export function incomeTax(monthlyTaxableNet, dependents, cfg) {
  const annual = Math.max(0, monthlyTaxableNet) * 12
  const bracket = (IR_SCALE[cfg.year] || IR_SCALE[2027]).find(b => annual <= b.upTo) || IR_SCALE[2027].at(-1)
  const grossTax = Math.max(0, annual * bracket.rate - bracket.deduct)
  const reduction = Math.min(Number(dependents) || 0, cfg.dependentsMax) *
    (cfg.year >= 2027 ? cfg.familyDeduction : 600)
  return Math.max(0, (grossTax - reduction) / 12)
}

/** Découpage heure par heure selon l'art. 201 (jour/nuit, repos hebdo/férié). */
export function classifyOvertime(otRows, settings = {}) {
  const cfg = { ...PAIE_DEFAULTS, ...(settings.paie || {}) }
  const nightStart = toMin(cfg.nightStart)
  const nightEnd = toMin(cfg.nightEnd)
  const buckets = { day25: 0, night50: 0, restDay50: 0, restNight100: 0 }
  const details = []
  otRows.forEach(r => {
    const start = r.startMin
    const hours = r.hours
    if (start == null || !hours || hours <= 0) return
    let rem = Math.round(hours * 60)
    let cur = start
    const perBucket = { day25: 0, night50: 0, restDay50: 0, restNight100: 0 }
    let guard = 0
    while (rem > 0 && guard++ < 24 * 60) {
      const step = Math.min(rem, 60 - (cur % 60))
      const minuteOfDay = cur % 1440
      const dayOffset = Math.floor(cur / 1440)
      const isNight = minuteOfDay >= nightStart || minuteOfDay < nightEnd
      const [y, m, d] = (r.date || '2027-01-01').split('-').map(Number)
      const dt = new Date(y, m - 1, d + dayOffset)
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
      const w = dt.getDay()
      const isRest = w === 0 || Boolean(holidayOf(iso, settings))
      const key = isRest ? (isNight ? 'restNight100' : 'restDay50') : (isNight ? 'night50' : 'day25')
      buckets[key] += step / 60
      perBucket[key] += step / 60
      cur += step
      rem -= step
    }
    details.push({ date: r.date, employeeName: r.employeeName, hours, ...perBucket })
  })
  Object.keys(buckets).forEach(k => { buckets[k] = Math.round(buckets[k] * 100) / 100 })
  return { buckets, details, totalHours: Math.round(Object.values(buckets).reduce((a, b) => a + b, 0) * 100) / 100 }
}

/** Calcule la paie d'un cycle (23→22) pour tous les collaborateurs actifs. */
export function computePayroll({ ds, state, cycleKey, settings = {} }) {
  const cfg = { ...PAIE_DEFAULTS, ...(settings.paie || {}) }
  const profiles = state.paieProfiles || {}
  const employees = ds.employees || []
  const ot = (ds.activeOt || []).filter(r => r.cycle?.key === cycleKey)
  const at = (ds.atRows || []).filter(r => r.cycle?.key === cycleKey)
  const cycle = ds.cycles?.find(c => c.key === cycleKey)

  const rows = employees.map(emp => {
    const name = emp.name
    const p = { ...EMPTY_PROFILE, ...(profiles[name] || {}) }
    const base = Number(p.baseSalary) || 0
    const senRate = seniorityRate(p.seniorityYears)
    const senPrime = Math.round(base * senRate * 100) / 100
    const fixed = Number(p.fixedAllowance) || 0
    const taxableAll = Number(p.taxableAllowance) || 0
    const exempt = Number(p.exemptAllowance) || 0
    const hourlyBase = base + senPrime + fixed + taxableAll
    const hourlyRate = hourlyBase / cfg.hourlyDivisor

    const myOt = ot.filter(r => r.employeeName === name)
    const cls = classifyOvertime(myOt, settings)
    const otAmount =
      cls.buckets.day25 * hourlyRate * 1.25 +
      cls.buckets.night50 * hourlyRate * 1.50 +
      cls.buckets.restDay50 * hourlyRate * 1.50 +
      cls.buckets.restNight100 * hourlyRate * 2.00

    const myAbs = at.filter(r => r.type === 'absence' && r.employeeName === name)
    const absDays = myAbs.reduce((s, r) => s + (r.days || 0), 0)
    const absHours = myAbs.reduce((s, r) => s + (r.hours || 0), 0)
    const dayRate = hourlyBase / cfg.absenceDaysDivisor
    const absenceDeduction = Math.round((absDays * dayRate + absHours * hourlyRate) * 100) / 100

    const grossEarned = Math.round((base + senPrime + fixed + taxableAll + otAmount + exempt) * 100) / 100
    const taxableGross = Math.max(0, Math.round((grossEarned - exempt - absenceDeduction) * 100) / 100)
    const gross = Math.round((taxableGross + exempt) * 100) / 100

    const cnssBase = p.cnssExempt ? 0 : Math.min(gross, cfg.cnssCap)
    const cnssEmp = Math.round(cnssBase * cfg.cnssEmp * 100) / 100
    const amoEmp = Math.round(gross * cfg.amoEmp * 100) / 100
    const cimr = Math.round(taxableGross * (Number(p.cimrRate) || 0) * 100) / 100
    const fp = fraisProfessionnels(taxableGross, cfg)
    const taxableNet = Math.max(0, taxableGross - cnssEmp - amoEmp - cimr - fp)
    const ir = incomeTax(taxableNet, p.dependents, cfg)
    const net = Math.round((gross - cnssEmp - amoEmp - cimr - ir - (Number(p.advance) || 0)) * 100) / 100

    const cnssEmployer = Math.round(cnssBase * cfg.cnssEmployer * 100) / 100
    const familyEmployer = Math.round(gross * cfg.familyEmployer * 100) / 100
    const amoEmployer = Math.round(gross * cfg.amoEmployer * 100) / 100
    const tfp = Math.round(gross * cfg.tfpEmployer * 100) / 100
    const accident = Math.round(gross * cfg.accidentEmployer * 100) / 100
    const employerTotal = Math.round((cnssEmployer + familyEmployer + amoEmployer + tfp + accident) * 100) / 100
    const employerCost = Math.round((gross + employerTotal + exempt) * 100) / 100

    const flags = []
    if (!base) flags.push('Salaire de base non renseigné')
    else if (hourlyRate < cfg.smigHourly) flags.push(`Sous le SMIG (${cfg.smigHourly} MAD/h)`)
    if (cls.totalHours > cfg.otQuota) flags.push(`Contingent HS dépassé (${cls.totalHours} h > ${cfg.otQuota} h)`)
    if (myOt.some(r => r.hours > 10)) flags.push('Journée > 10 h (art. 184)')

    return {
      name, matricule: p.matricule || emp.matricule || emp.rosterOrder || '',
      base, senRate, senPrime, fixed, taxableAll, exempt, hourlyRate,
      otHours: cls.totalHours, buckets: cls.buckets, otAmount: Math.round(otAmount * 100) / 100,
      absDays, absHours, absenceDeduction,
      grossEarned, taxableGross, gross, cnssEmp, amoEmp, cimr, fp, taxableNet, ir, advance: Number(p.advance) || 0, net,
      cnssEmployer, familyEmployer, amoEmployer, tfp, accident, employerTotal, employerCost,
      dependents: p.dependents || 0, seniorityYears: p.seniorityYears || 0,
      flags: flags.filter(Boolean)
    }
  })

  const sum = k => Math.round(rows.reduce((s, r) => s + (r[k] || 0), 0) * 100) / 100
  return {
    cycle, cfg, rows,
    totals: {
      gross: sum('gross'), base: sum('base'), otHours: sum('otHours'), otAmount: sum('otAmount'),
      absenceDeduction: sum('absenceDeduction'), cnssEmp: sum('cnssEmp'), amoEmp: sum('amoEmp'),
      ir: sum('ir'), net: sum('net'), employerTotal: sum('employerTotal'), employerCost: sum('employerCost')
    }
  }
}

export function exportPayrollWorkbook(payroll, filename) {
  const wb = XLSX.utils.book_new()
  const rows = payroll.rows.map((r, i) => ({
    '#': i + 1, 'Matricule': r.matricule, 'Salarié': r.name,
    'Salaire de base': r.base, 'Prime ancienneté': r.senPrime,
    'Indemnités fixes': r.fixed, 'Taux horaire': Math.round(r.hourlyRate * 100) / 100,
    'HS +25% (h)': r.buckets.day25, 'HS +50% nuit (h)': r.buckets.night50,
    'HS +50% repos/férié (h)': r.buckets.restDay50, 'HS +100% nuit repos (h)': r.buckets.restNight100,
    'Montant HS': r.otAmount, 'Déduction absence': r.absenceDeduction,
    'Salaire brut': r.gross, 'CNSS salarié': r.cnssEmp, 'AMO salarié': r.amoEmp,
    'CIMR': r.cimr, 'Frais professionnels': r.fp, 'Base imposable': r.taxableNet,
    'IR': r.ir, 'Avances': r.advance, 'Net à payer': r.net,
    'Charges patronales': r.employerTotal, 'Coût employeur': r.employerCost,
    'Alertes': r.flags.join(' · ')
  }))
  const ws = XLSX.utils.json_to_sheet(rows)
  ws['!cols'] = [{ wch: 4 }, { wch: 11 }, { wch: 28 }, ...Array(20).fill({ wch: 15 }), { wch: 36 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Buan ttaj')
  XLSX.writeFile(wb, filename || `DÉPÔT-A6-Buantaj-${payroll.cycle?.key || 'cycle'}.xlsx`)
}

export { fmtDateFr, weekdayOf, cycleOf }
