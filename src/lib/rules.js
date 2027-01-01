// Règles horaires DÉPÔT A6 — Espace Équipements
// Heures de travail :
//   Lun–Jeu : 09:00–13:00 / 14:30–18:00
//   Ven     : 09:00–12:00 / 14:00–18:30
//   Sam     : 08:30–13:00
//   Dim     : repos
// Heures supplémentaires :
//   Lun–Ven : à partir de 18:30
//   Sam     : à partir de 13:00
//   Dim     : journée complète à partir de 09:00

import { holidayOvertimeRule } from './holidays'

export const DAYS_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
export const DAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
export const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']

export const WORK_SCHEDULE = {
  0: { label: 'Repos hebdomadaire', slots: [], short: 'Repos' },
  1: { label: '09:00–13:00 · 14:30–18:00', slots: [['09:00', '13:00'], ['14:30', '18:00']], short: '09:00–13:00 / 14:30–18:00' },
  2: { label: '09:00–13:00 · 14:30–18:00', slots: [['09:00', '13:00'], ['14:30', '18:00']], short: '09:00–13:00 / 14:30–18:00' },
  3: { label: '09:00–13:00 · 14:30–18:00', slots: [['09:00', '13:00'], ['14:30', '18:00']], short: '09:00–13:00 / 14:30–18:00' },
  4: { label: '09:00–13:00 · 14:30–18:00', slots: [['09:00', '13:00'], ['14:30', '18:00']], short: '09:00–13:00 / 14:30–18:00' },
  5: { label: '09:00–12:00 · 14:00–18:30', slots: [['09:00', '12:00'], ['14:00', '18:30']], short: '09:00–12:00 / 14:00–18:30' },
  6: { label: '08:30–13:00', slots: [['08:30', '13:00']], short: '08:30–13:00' }
}

export function overtimeRule(weekday) {
  if (weekday === 6) return { start: '13:00', text: 'Samedi : heures supplémentaires à partir de 13:00' }
  if (weekday === 0) return { start: '09:00', text: 'Dimanche : journée complète à partir de 09:00' }
  return { start: '18:30', text: 'Lundi au vendredi : heures supplémentaires à partir de 18:30' }
}

export function toMin(hhmm) {
  if (!hhmm || typeof hhmm !== 'string' || !hhmm.includes(':')) return null
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null
  return h * 60 + m
}

export function fmtMin(min) {
  if (min == null) return '—'
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function durationHours(du, a) {
  const s = toMin(du), e = toMin(a)
  if (s == null || e == null) return null
  const overnight = e < s
  return Math.round(((overnight ? e + 1440 : e) - s) / 6) / 10
}

export function validateEntry(weekday, du, a, holiday = null) {
  const messages = []
  const s = toMin(du), e = toMin(a)
  const rule = holiday ? holidayOvertimeRule(holiday) : overtimeRule(weekday)
  if (holiday) {
    messages.push({
      level: 'info',
      text: `Jour férié payé : ${holiday.name}${holiday.estimated ? ' (date estimée à confirmer)' : ''} — ${holiday.note}.`
    })
  }
  if (s == null || e == null) {
    messages.push({ level: 'warn', text: 'Renseignez les heures « De » et « À » pour calculer la durée.' })
    return messages
  }
  const minStart = toMin(rule.start)
  if (s < minStart) {
    messages.push({ level: 'error', text: `Début avant le seuil réglementaire (${rule.start}). ${rule.text}.` })
  }
  const d = durationHours(du, a)
  if (d <= 0) messages.push({ level: 'error', text: 'L’heure de fin doit être postérieure à l’heure de début.' })
  if (e < s) messages.push({ level: 'info', text: 'Dépassement de minuit détecté : +24 h appliquées automatiquement au calcul.' })
  if (d > 16) messages.push({ level: 'warn', text: `Durée élevée (${d.toFixed(1)} h) : vérifiez la saisie.` })
  return messages
}

export function isoOf(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function weekdayOf(iso) {
  if (!iso) return 1
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function shiftDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + n)
  return isoOf(dt.getFullYear(), dt.getMonth(), dt.getDate())
}

export function fmtDateFr(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`
}

/** Suggestions classées pour un collaborateur à partir de son historique réel */
export function employeeSuggestions(employeeName, overtime) {
  const rows = overtime.filter(r => r.employeeName === employeeName)
  const score = new Map()
  rows.forEach((r, i) => {
    const key = `${r.motif || ''}||${r.nature || ''}`
    const weight = 1 + (i / Math.max(rows.length, 1)) // favorites récentes
    const prev = score.get(key) || { motif: r.motif || '', nature: r.nature || '', weight: 0, last: null, du: r.du, a: r.a }
    prev.weight += weight
    if (!prev.last || r.date > prev.last) prev.last = r.date
    score.set(key, prev)
  })
  const motifs = new Map(), natures = new Map()
  rows.forEach(r => {
    if (r.motif) motifs.set(r.motif, (motifs.get(r.motif) || 0) + 1)
    if (r.nature) natures.set(r.nature, (natures.get(r.nature) || 0) + 1)
  })
  return {
    count: rows.length,
    motifs: [...motifs.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v),
    natures: [...natures.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v),
    pairs: [...score.values()].sort((a, b) => b.weight - a.weight).slice(0, 6),
    last: rows.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || null
  }
}
