// Calendrier prévisionnel des jours fériés payés — secteur privé marocain (2027)
// 14 jours hors 1er janvier (administrations) et hors éventuel 2e jour d'Aïd
// (selon accord d'entreprise, activable dans les réglages).
// Les dates lunaires sont estimées et modifiables dans les réglages.

export const HOLIDAYS_2027 = [
  { date: '2027-01-11', name: 'Manifeste de l’Indépendance', estimated: false, note: 'Payé' },
  { date: '2027-01-14', name: 'Nouvel An amazigh (Yennayer)', estimated: false, note: 'Payé' },
  { date: '2027-03-10', name: 'Aïd al-Fitr', estimated: true, aid: true, note: 'Date estimée ; 1 jour payé par défaut (2e jour selon accord/entreprise)' },
  { date: '2027-05-01', name: 'Fête du Travail', estimated: false, note: 'Payé' },
  { date: '2027-05-17', name: 'Aïd al-Adha', estimated: true, aid: true, note: 'Date estimée ; 1 jour payé par défaut (2e jour selon accord/entreprise)' },
  { date: '2027-06-06', name: '1er Moharram (Nouvel An de l’Hégire)', estimated: true, note: 'Date estimée ; payé' },
  { date: '2027-07-30', name: 'Fête du Trône', estimated: false, note: 'Payé' },
  { date: '2027-08-14', name: 'Journée d’Oued Eddahab', estimated: false, note: 'Payé' },
  { date: '2027-08-15', name: 'Aïd al-Mawlid', estimated: true, aid: true, note: 'Date estimée ; 1 jour payé par défaut (2e jour selon accord/entreprise)' },
  { date: '2027-08-20', name: 'Révolution du Roi et du Peuple', estimated: false, note: 'Payé' },
  { date: '2027-08-21', name: 'Fête de la Jeunesse', estimated: false, note: 'Payé' },
  { date: '2027-10-31', name: 'Aïd Al Wahda / Fête de l’Unité', estimated: false, note: 'Payé (inscrit depuis 2026)' },
  { date: '2027-11-06', name: 'Marche verte', estimated: false, note: 'Payé' },
  { date: '2027-11-18', name: 'Fête de l’Indépendance', estimated: false, note: 'Payé' }
]

export const HOLIDAY_BASE = HOLIDAYS_2027

export function shiftIso(iso, days) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + days)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

/** Construit la liste effective selon les réglages de l'entreprise. */
export function holidaysOfYear(year = 2027, settings = {}) {
  if (year !== 2027) return []
  const overrides = settings.holidayOverrides || {}
  const extras = settings.customHolidays || []
  const list = HOLIDAYS_2027.map(h => {
    const moved = overrides[h.date]
    return moved === null ? null : {
      ...h,
      date: typeof moved === 'string' && moved ? moved : h.date,
      overridden: Boolean(moved)
    }
  }).filter(Boolean)
  if (settings.aidSecondDay) {
    list.forEach(h => {
      if (h.aid) list.push({ ...h, date: shiftIso(h.date, 1), name: `${h.name} (2e jour)`, secondDay: true })
    })
  }
  extras.forEach((x, i) => {
    if (x?.date && x?.name) list.push({ date: x.date, name: x.name, estimated: false, custom: true, note: 'Jour férié entreprise', id: i })
  })
  return list.sort((a, b) => a.date.localeCompare(b.date))
}

export function holidayOf(iso, settings = {}) {
  if (!iso) return null
  return holidaysOfYear(Number(iso.slice(0, 4)), settings).find(h => h.date === iso) || null
}

export function holidaysInRange(start, end, settings = {}) {
  if (!start || !end) return []
  const years = new Set([Number(start.slice(0, 4)), Number(end.slice(0, 4))])
  const all = [...years].flatMap(y => holidaysOfYear(y, settings))
  return all.filter(h => h.date >= start && h.date <= end)
}

/** Règle de seuil des heures supplémentaires applicable un jour férié payé. */
export function holidayOvertimeRule(h) {
  if (!h) return null
  return {
    start: '09:00',
    text: `Jour férié payé (${h.name}) : heures supplémentaires dès 09:00`
  }
}
