// Module Pointage & Synthèse — inspiré du modèle MINTHR « modele_tableau_pointage_excel_maroc_minthr.xlsx »
// Règle fondamentale du modèle : le fichier calcule les durées et les écarts,
// il ne qualifie pas les heures supplémentaires et ne calcule pas les retenues/paie.
// La validation manager reste obligatoire avant toute exploitation.

import { WORK_SCHEDULE, toMin } from './rules'
import { holidayOf } from './holidays'
import { cycleOf, fmtHours } from './engine'
import * as XLSX from 'xlsx'

export const STATUTS = ['Présent', 'Absence', 'Congé', 'Maladie', 'Repos', 'Férié']
export const ANOMALIE_CONTROLES = new Set([
  'Écart à vérifier', 'Pointage incomplet', 'Absence à vérifier',
  'Pause manquante', 'Pause excessive', 'Prévu manquant', 'Ligne incomplète'
])

export function plannedHours(weekday) {
  const slots = WORK_SCHEDULE[weekday]?.slots || []
  const mins = slots.reduce((s, [a, b]) => s + (toMin(b) - toMin(a)), 0)
  return Math.round(mins / 60 * 100) / 100
}

export function computePointageRow(row, settings = {}) {
  const date = row.date || ''
  const weekday = date ? new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))).getDay() : 1
  const holiday = holidayOf(date, settings)
  const statut = row.statut || 'Présent'
  const pause = row.pause == null || row.pause === '' ? 0 : Number(row.pause)
  const prevu = row.prevu == null || row.prevu === '' ? plannedHours(weekday) : Number(row.prevu)
  const arrivee = row.arrivee || ''
  const depart = row.depart || ''
  const s = toMin(arrivee), e = toMin(depart)

  let realise = null
  let gross = null
  if (statut === 'Absence') realise = 0
  else if (statut === 'Présent') {
    if (s != null && e != null && Number.isFinite(pause)) {
      gross = ((e - s) % 1440 + 1440) % 1440
      if (gross >= pause && gross > 0) realise = Math.round((gross - pause) / 60 * 100) / 100
    }
  }
  const ecart = (realise != null && Number.isFinite(prevu)) ? Math.round((realise - prevu) * 100) / 100 : null

  let controle = ''
  if (!row.matricule && !row.salarie && !date && !statut) controle = ''
  else if (!row.matricule || !row.salarie || !date || !statut) controle = 'Ligne incomplète'
  else if (statut === 'Présent') {
    if (s == null || e == null) controle = 'Pointage incomplet'
    else if (!Number.isFinite(pause)) controle = 'Pause manquante'
    else if (realise == null) controle = 'Pause excessive'
    else if (!Number.isFinite(prevu)) controle = 'Prévu manquant'
    else if (Math.abs(ecart) > 0.0001) controle = 'Écart à vérifier'
    else controle = 'Conforme'
  } else if (statut === 'Absence') controle = 'Absence à vérifier'
  else controle = 'Statut renseigné'

  return {
    ...row,
    pause: Number.isFinite(pause) ? pause : null,
    prevu: Number.isFinite(prevu) ? prevu : null,
    realise, ecart, controle,
    mois: date ? date.slice(0, 7) : '',
    cycle: date ? cycleOf(date)?.key || '' : '',
    holiday: holiday?.name || null,
    valide: row.valide === 'Validé'
  }
}

export function pointageSynthesis(computedRows, employees, { month = '', cycleKey = '' } = {}) {
  const filtered = computedRows.filter(r => {
    if (month) return r.mois === month
    if (cycleKey) return r.cycle === cycleKey
    return true
  })
  const map = new Map()
  employees.forEach(e => map.set(e.name, {
    name: e.name, matricule: e.matricule || e.rosterOrder || '',
    jours: 0, absences: 0, prevu: 0, realise: 0, ecart: 0, anomalies: 0, valides: 0, lignes: 0
  }))
  const ensure = name => {
    if (!map.has(name)) map.set(name, {
      name, matricule: '', jours: 0, absences: 0, prevu: 0, realise: 0, ecart: 0, anomalies: 0, valides: 0, lignes: 0
    })
    return map.get(name)
  }
  filtered.forEach(r => {
    const t = ensure(r.salarie)
    t.lignes++
    if (r.statut === 'Présent') t.jours++
    if (r.statut === 'Absence') t.absences++
    if ((r.statut === 'Présent' || r.statut === 'Absence') && r.prevu != null) t.prevu += r.prevu
    if (r.realise != null) t.realise += r.realise
    if (r.ecart != null) t.ecart += r.ecart
    if (ANOMALIE_CONTROLES.has(r.controle)) t.anomalies++
    if (r.valide) t.valides++
  })
  const rows = [...map.values()].filter(t => t.lignes > 0).map(t => ({
    ...t,
    prevu: Math.round(t.prevu * 100) / 100,
    realise: Math.round(t.realise * 100) / 100,
    ecart: Math.round(t.ecart * 100) / 100
  }))
  return {
    rows,
    totalJours: rows.reduce((s, t) => s + t.jours, 0),
    totalAbsences: rows.reduce((s, t) => s + t.absences, 0),
    totalPrevu: Math.round(rows.reduce((s, t) => s + t.prevu, 0) * 100) / 100,
    totalRealise: Math.round(rows.reduce((s, t) => s + t.realise, 0) * 100) / 100,
    totalEcart: Math.round(rows.reduce((s, t) => s + t.ecart, 0) * 100) / 100,
    totalAnomalies: rows.reduce((s, t) => s + t.anomalies, 0),
    totalValides: rows.reduce((s, t) => s + t.valides, 0),
    lineCount: filtered.length
  }
}

/** Export conforme aux colonnes A..N du modèle MINTHR, avec formules Excel. */
export function exportPointageWorkbook(computedRows, employees, filename) {
  const wb = XLSX.utils.book_new()
  const ws = {}
  const set = (r, c, v) => {
    const addr = XLSX.utils.encode_cell({ r, c })
    if (v === null || v === undefined || v === '') return
    if (typeof v === 'number') ws[addr] = { t: 'n', v }
    else ws[addr] = { t: 's', v: String(v) }
  }
  const formula = (r, c, f) => { ws[XLSX.utils.encode_cell({ r, c })] = { t: 'n', f } }
  const head = ['Matricule', 'Salarié', 'Date', 'Statut', 'Arrivée', 'Départ',
    'Pause (min)', 'Prévu (h)', 'Réalisé (h)', 'Écart (h)', 'Observations',
    'Contrôle automatique', 'Validation manager', 'Mois']
  head.forEach((h, c) => set(0, c, h))
  computedRows.forEach((r, i) => {
    const n = i + 2
    set(i + 1, 0, r.matricule)
    set(i + 1, 1, r.salarie)
    set(i + 1, 2, r.date)
    set(i + 1, 3, r.statut)
    set(i + 1, 4, r.arrivee)
    set(i + 1, 5, r.depart)
    if (r.pause != null) set(i + 1, 6, r.pause)
    if (r.prevu != null) set(i + 1, 7, r.prevu)
    formula(i + 1, 8, `IF($D${n}="Absence",0,IF($D${n}<>"Présent","",IF(OR(NOT(ISNUMBER($E${n})),NOT(ISNUMBER($F${n})),NOT(ISNUMBER($G${n}))),"",IF(MOD($F${n}-$E${n},1)*1440<$G${n},"",ROUND((MOD($F${n}-$E${n},1)*1440-$G${n})/60,2)))))`)
    formula(i + 1, 9, `IF(OR(NOT(ISNUMBER($I${n})),NOT(ISNUMBER($H${n}))),"",ROUND($I${n}-$H${n},2))`)
    set(i + 1, 10, r.observations)
    formula(i + 1, 11, `IF(COUNTA($A${n}:$D${n})=0,"",IF(OR($A${n}="",$B${n}="",NOT(ISNUMBER($C${n})),$D${n}=""),"Ligne incomplète",IF($D${n}="Présent",IF(OR(NOT(ISNUMBER($E${n})),NOT(ISNUMBER($F${n}))),"Pointage incomplet",IF(NOT(ISNUMBER($G${n}))),"Pause manquante",IF($I${n}="","Pause excessive",IF($H${n}="","Prévu manquant",IF(ABS($J${n})>0.0001,"Écart à vérifier","Conforme"))))),IF($D${n}="Absence","Absence à vérifier","Statut renseigné"))))`)
    set(i + 1, 12, r.valide ? 'Validé' : 'À valider')
    formula(i + 1, 13, `IF(ISNUMBER($C${n}),TEXT($C${n},"yyyy-mm"),"")`)
  })
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(computedRows.length, 1), c: 13 } })
  ws['!cols'] = [{ wch: 11 }, { wch: 28 }, { wch: 12 }, { wch: 11 }, { wch: 9 }, { wch: 9 },
    { wch: 11 }, { wch: 10 }, { wch: 11 }, { wch: 10 }, { wch: 26 }, { wch: 22 }, { wch: 18 }, { wch: 10 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Pointage')

  const sum = pointageSynthesis(computedRows, employees)
  const ws2 = XLSX.utils.json_to_sheet(sum.rows.map(t => ({
    'Matricule': t.matricule, 'Salarié': t.name,
    'Jours présents': t.jours, 'Absences': t.absences,
    'Prévu (h)': t.prevu, 'Réalisé (h)': t.realise, 'Écart (h)': t.ecart,
    'Anomalies': t.anomalies, 'Validations': t.valides
  })))
  ws2['!cols'] = [{ wch: 11 }, { wch: 28 }, { wch: 14 }, { wch: 11 }, { wch: 11 }, { wch: 12 }, { wch: 11 }, { wch: 11 }, { wch: 13 }]
  XLSX.utils.book_append_sheet(wb, ws2, 'Synthèse mensuelle')
  XLSX.writeFile(wb, filename || `DÉPÔT-A6-Pointage-${new Date().toISOString().slice(0, 10)}.xlsx`)
}

export { fmtHours }
