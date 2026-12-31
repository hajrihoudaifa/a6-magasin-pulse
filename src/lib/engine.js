// A6 Magasin Pulse — Core Analytics Engine
// All metrics derive from the real rows of A6-Magasin (2).xlsx

export const MONTHS_FR = ['January','February','March','April','May','June','July','August','September','October','November','December']
export const MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']
export const DAYS_AR = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت']
export const DAYS_FR = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi']

export function toMin(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

export function fmtMin(min) {
  if (min == null) return '—'
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function fmtHours(h, digits = 1) {
  if (h == null || Number.isNaN(h)) return '—'
  return `${h.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

export function parseDate(s) {
  if (!s) return null
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(s, n) {
  const d = parseDate(s)
  if (!d) return null
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

export function diffDays(a, b) {
  const x = parseDate(a), y = parseDate(b)
  if (!x || !y) return 0
  return Math.round((y - x) / 86400000)
}

/** Payroll cycle: from the 23rd of a month to the 22nd of the next month */
export function cycleOf(dateStr) {
  if (!dateStr) return null
  const d = parseDate(dateStr)
  if (!d) return null
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate()
  let start, end
  if (day >= 23) {
    start = new Date(y, m, 23)
    end = new Date(y, m + 1, 22)
  } else {
    start = new Date(y, m - 1, 23)
    end = new Date(y, m, 22)
  }
  const key = isoDate(start).slice(0, 7)
  return {
    key,
    start: isoDate(start),
    end: isoDate(end),
    label: `${String(start.getDate()).padStart(2, '0')}/${String(start.getMonth() + 1).padStart(2, '0')} → ${String(end.getDate()).padStart(2, '0')}/${String(end.getMonth() + 1).padStart(2, '0')}/${end.getFullYear()}`
  }
}

export function gini(values) {
  const arr = values.filter(v => v > 0).sort((a, b) => a - b)
  const n = arr.length
  if (n < 2) return 0
  const sum = arr.reduce((a, b) => a + b, 0)
  if (!sum) return 0
  let weighted = 0
  arr.forEach((v, i) => { weighted += (i + 1) * v })
  return Math.max(0, Math.min(1, (2 * weighted) / (n * sum) - (n + 1) / n))
}

export function lorenz(values) {
  const arr = values.filter(v => v > 0).sort((a, b) => a - b)
  const total = arr.reduce((a, b) => a + b, 0) || 1
  const pts = [{ x: 0, y: 0 }]
  let cum = 0
  arr.forEach((v, i) => {
    cum += v
    pts.push({ x: (i + 1) / arr.length, y: cum / total })
  })
  return pts
}

function normName(s) { return (s || '').trim().replace(/\s+/g, ' ') }

function buildOvertimeRow(r, idx) {
  const du = toMin(r.du), a = toMin(r.a)
  const raw = typeof r.dureeHours === 'number' ? r.dureeHours : (du != null && a != null ? ((a - du) / 60) : null)
  const overnight = du != null && a != null && a < du
  const hours = overnight ? (a + 1440 - du) / 60 : raw
  const d = parseDate(r.date)
  return {
    ...r,
    uid: `OT-${r.sourceSheet}-${r.sourceRow}-${idx}`,
    employeeName: normName(r.employeeName),
    hours,
    hoursRaw: raw,
    overnight,
    validHours: hours != null && hours > 0 && hours <= 18,
    cycle: cycleOf(r.date),
    month: d ? d.getMonth() : null,
    weekday: d ? d.getDay() : null,
    startMin: du,
    endMin: a,
    flag: r.flag ? normName(r.flag) : null
  }
}

function buildAttendanceRow(r, idx) {
  const hasAbsence = r.unpaidAbsenceFrom || r.unpaidAbsenceTo || r.unpaidTimeFrom || r.unpaidTimeTo
  const hasLeave = r.leaveFrom || r.leaveTo
  const hasTrip = r.tripFrom || r.tripTo || r.tripTimeFrom || r.tripTimeTo
  const type = hasLeave ? 'leave' : hasTrip ? 'trip' : 'absence'
  const from = type === 'leave' ? r.leaveFrom : type === 'trip' ? r.tripFrom : r.unpaidAbsenceFrom
  const to = type === 'leave' ? r.leaveTo : type === 'trip' ? r.tripTo : r.unpaidAbsenceTo
  const tFrom = type === 'trip' ? r.tripTimeFrom : r.unpaidTimeFrom
  const tTo = type === 'trip' ? r.tripTimeTo : r.unpaidTimeTo
  let days = 0
  if (from && to) {
    const dd = diffDays(from, to)
    days = dd >= 0 && dd < 90 ? dd + 1 : 0
  } else if (from || to) days = 1
  let hours = null
  if (tFrom && tTo) {
    const dm = toMin(tTo) - toMin(tFrom)
    hours = dm > 0 ? dm / 60 : null
  }
  const inverted = Boolean(from && to && diffDays(from, to) < 0)
  return {
    ...r,
    uid: `AT-${r.year}-${r.sourceRow}-${idx}`,
    employeeName: normName(r.employeeName),
    type,
    days,
    hours,
    inverted,
    cycle: cycleOf(from || to || r.cycleStart)
  }
}

function detectAnomalies(otRows, atRows, employees) {
  const list = []
  const rosterNames = new Set(employees.filter(e => e.inRoster).map(e => e.name))
  const allNames = new Set(employees.map(e => e.name))

  // 1. Overnight formula errors (negative raw duration)
  otRows.filter(r => r.hoursRaw != null && r.hoursRaw < 0).forEach(r => {
    list.push({
      id: `overnight-${r.uid}`, type: 'overnight', severity: 'high',
      titleAr: 'ساعة إضافية عبر منتصف الليل بصيغة خاطئة',
      titleFr: 'Dépassement nuit — formule négative',
      detail: `${r.employeeName} · ${r.date} · ${r.du} → ${r.a} (النتيجة الأصلية ${fmtHours(r.hoursRaw, 2)} س، المُصحَّحة ${fmtHours(r.hours, 2)} س)`,
      ref: `${r.sourceSheet} · سطر ${r.sourceRow}`,
      fixAr: 'اعتماد التصحيح +24 ساعة', fixFr: 'Valider +24h',
      rowUid: r.uid
    })
  })

  // 2. Inverted / broken attendance dates
  atRows.filter(r => r.inverted).forEach(r => {
    list.push({
      id: `inverted-${r.uid}`, type: 'inverted', severity: 'high',
      titleAr: 'تاريخ معكوس أو خاطئ في التسجيل',
      titleFr: 'Dates inversées ou erronées',
      detail: `${r.employeeName} · ${r.year} · ${r.from || '?'} → ${r.to || '?'} · ${r.motif || ''}`,
      ref: `${r.year} · سطر ${r.sourceRow}`,
      fixAr: 'إغلاق بعد المراجعة', fixFr: 'Clôturer après revue',
      rowUid: r.uid
    })
  })

  // 3. Exact duplicate overtime entries
  const seen = new Map()
  otRows.forEach(r => {
    const k = [r.date, r.employeeName, r.nature, r.du, r.a].join('|')
    if (seen.has(k)) {
      const first = seen.get(k)
      list.push({
        id: `dup-${r.uid}`, type: 'duplicate', severity: 'medium',
        titleAr: 'تسجيل مكرر تطابقاً تاماً',
        titleFr: 'Saisie en double exacte',
        detail: `${r.employeeName} · ${r.date} · ${r.du}–${r.a} · ${r.nature || ''} (يطابق سطر ${first.sourceRow})`,
        ref: `${r.sourceSheet} · سطر ${r.sourceRow}`,
        fixAr: 'استبعاد التكرار', fixFr: 'Exclure le doublon',
        rowUid: r.uid
      })
    } else seen.set(k, r)
  })

  // 4. Manual review flags in column L
  otRows.filter(r => r.flag).forEach(r => {
    list.push({
      id: `flag-${r.uid}`, type: 'flag', severity: 'medium',
      titleAr: `ملاحظة مراجعة: ${r.flag}`,
      titleFr: `Annotation : ${r.flag}`,
      detail: `${r.employeeName} · ${r.date} · ${fmtHours(r.hours)} س · ${r.nature || ''}`,
      ref: `${r.sourceSheet} · سطر ${r.sourceRow}`,
      fixAr: 'تمت المراجعة', fixFr: 'Révisé',
      rowUid: r.uid
    })
  })

  // 5. Missing Statut
  otRows.filter(r => !r.statut && r.validHours).forEach(r => {
    list.push({
      id: `statut-${r.uid}`, type: 'statut', severity: 'low',
      titleAr: 'ساعة إضافية بلا حالة اعتماد (Statut)',
      titleFr: 'Heure supplémentaire sans statut',
      detail: `${r.employeeName} · ${r.date} · ${fmtHours(r.hours)} س`,
      ref: `${r.sourceSheet} · سطر ${r.sourceRow}`,
      fixAr: 'اعتماد Confirmées', fixFr: 'Confirmer',
      rowUid: r.uid
    })
  })

  // 6. Missing times
  otRows.filter(r => r.du == null || r.a == null).forEach(r => {
    list.push({
      id: `missing-${r.uid}`, type: 'missing', severity: 'medium',
      titleAr: 'ساعة إضافية مسجّلة دون توقيت',
      titleFr: 'Heure supplémentaire sans horaires',
      detail: `${r.employeeName} · ${r.date} · ${r.nature || ''}`,
      ref: `${r.sourceSheet} · سطر ${r.sourceRow}`,
      fixAr: 'إغلاق بعد المراجعة', fixFr: 'Clôturer',
      rowUid: r.uid
    })
  })

  // 7. Employees present in logs but absent from Effectif roster
  const outside = [...allNames].filter(n => !rosterNames.has(n))
  outside.forEach(n => {
    const count = otRows.filter(r => r.employeeName === n).length + atRows.filter(r => r.employeeName === n).length
    list.push({
      id: `roster-${n}`, type: 'roster', severity: 'medium',
      titleAr: 'عامل غير مدرج في لائحة Effectif',
      titleFr: 'Collaborateur absent de l’Effectif',
      detail: `${n} · ${count} تسجيل في الجداول`,
      ref: 'Effectif',
      fixAr: 'إضافته إلى اللائحة', fixFr: 'Ajouter à l’Effectif',
      employeeName: n
    })
  })

  // 8. Erroneous cycle label in 2027 sheets
  const badLabel = atRows.find(r => (r.cycleLabel || '').includes('23/12/2027'))
  if (badLabel) {
    list.push({
      id: 'label-2027', type: 'label', severity: 'low',
      titleAr: 'خطأ في تسمية دورة 2027 (23/12/2027 بدل 2026)',
      titleFr: 'Erreur de libellé de période 2027',
      detail: badLabel.cycleLabel.trim(),
      ref: '2027 · Heures-Supp 2027',
      fixAr: 'تصحيح التسمية', fixFr: 'Corriger',
      global: true
    })
  }

  return list
}

function makeDna(stats, maxVals) {
  const volume = Math.min(100, Math.round((stats.otHours / (maxVals.hours || 1)) * 100))
  const consistency = Math.min(100, Math.round((stats.activeDays / (maxVals.days || 1)) * 100))
  const versatility = Math.min(100, Math.round((stats.natureSet.size / (maxVals.natures || 1)) * 100))
  const urgency = stats.otSessions ? Math.min(100, Math.round((stats.urgencySessions / stats.otSessions) * 220)) : 0
  const endurance = stats.otSessions ? Math.min(100, Math.round(((stats.lateSessions * 1.4 + stats.overnightSessions * 2 + stats.longSessions) / stats.otSessions) * 140)) : 0
  const axes = { volume, consistency, versatility, urgency, endurance }
  const score = Math.round(volume * 0.3 + consistency * 0.25 + versatility * 0.15 + urgency * 0.15 + endurance * 0.15)

  let archetype, archetypeAr, archetypeFr, badgeColor
  if (volume >= 70 && consistency >= 65) {
    archetype = 'backbone'; archetypeAr = 'العمود الفقري'; archetypeFr = 'Colonne vertébrale'; badgeColor = 'teal'
  } else if (urgency >= 65 && volume >= 35) {
    archetype = 'clutch'; archetypeAr = 'منقذ الأزمات'; archetypeFr = 'Pompière des urgences'; badgeColor = 'amber'
  } else if (endurance >= 65) {
    archetype = 'night'; archetypeAr = 'صائد الساعات المتأخرة'; archetypeFr = 'Noctambule'; badgeColor = 'violet'
  } else if (versatility >= 60) {
    archetype = 'multi'; archetypeAr = 'متعدد المهام'; archetypeFr = 'Polyvalent'; badgeColor = 'blue'
  } else if (volume < 25) {
    archetype = 'reserve'; archetypeAr = 'طاقة احتياطية'; archetypeFr = 'Réserve dormant'; badgeColor = 'slate'
  } else {
    archetype = 'steady'; archetypeAr = 'وتيرة ثابتة'; archetypeFr = 'Régulier'; badgeColor = 'green'
  }
  return { axes, score, archetype, archetypeAr, archetypeFr, badgeColor }
}

export function computeDataset(state) {
  const employees = state.employees || []
  const otRows = (state.overtime || []).map(buildOvertimeRow)
  const atRows = (state.attendance || []).map(buildAttendanceRow)
  const excluded = new Set(state.excludedRowUids || [])
  const activeOt = otRows.filter(r => !excluded.has(r.uid) && r.validHours)
  const resolved = new Set(state.resolvedAnomalies || [])
  const anomalies = detectAnomalies(otRows, atRows, employees)
    .filter(a => !resolved.has(a.id) && !(a.rowUid && excluded.has(a.rowUid)))

  const empMap = new Map()
  employees.forEach(e => empMap.set(normName(e.name), {
    name: normName(e.name), employee: e
  }))

  const ensure = (name) => {
    const k = normName(name)
    if (!empMap.has(k)) empMap.set(k, { name: k, employee: null })
    return empMap.get(k)
  }

  const dailySeries = new Map()
  const motifMap = new Map()
  const natureMap = new Map()
  const cycleMap = new Map()
  const heatmap = Array.from({ length: 7 }, () => Array(24).fill(0))

  activeOt.forEach(r => {
    const e = ensure(r.employeeName)
    if (!e.stats) e.stats = {
      otHours: 0, otSessions: 0, activeDays: new Set(), urgencySessions: 0,
      lateSessions: 0, overnightSessions: 0, longSessions: 0,
      firstDate: r.date, lastDate: r.date, motifCount: new Map(), natureSet: new Set(),
      weekdayCount: new Map(), startHourCount: new Map(), cycleHours: new Map(),
      sessions: []
    }
    const s = e.stats
    s.otHours += r.hours
    s.otSessions += 1
    s.activeDays.add(r.date)
    if (r.date < s.firstDate) s.firstDate = r.date
    if (r.date > s.lastDate) s.lastDate = r.date
    if (/retard|expédition|demande/i.test(r.motif || '')) s.urgencySessions++
    if (r.startMin != null && r.startMin >= 21 * 60) s.lateSessions++
    if (r.overnight) s.overnightSessions++
    if (r.hours >= 4) s.longSessions++
    if (r.motif) s.motifCount.set(r.motif, (s.motifCount.get(r.motif) || 0) + 1)
    const nat = normName(r.nature || 'Non précisé')
    s.natureSet.add(nat)
    natureMap.set(nat, (natureMap.get(nat) || 0) + r.hours)
    if (r.motif) motifMap.set(r.motif, (motifMap.get(r.motif) || 0) + r.hours)
    if (r.weekday != null) s.weekdayCount.set(r.weekday, (s.weekdayCount.get(r.weekday) || 0) + 1)
    if (r.startMin != null) {
      const h = Math.floor(r.startMin / 60)
      s.startHourCount.set(h, (s.startHourCount.get(h) || 0) + 1)
      if (r.weekday != null) {
        for (let hh = h; hh < Math.min(24, h + Math.ceil(r.hours)); hh++) heatmap[r.weekday][hh] += 1
      }
    }
    if (r.cycle) s.cycleHours.set(r.cycle.key, (s.cycleHours.get(r.cycle.key) || 0) + r.hours)
    s.sessions.push(r)

    const ds = dailySeries.get(r.date) || { date: r.date, hours: 0, sessions: 0, people: new Set() }
    ds.hours += r.hours
    ds.sessions += 1
    ds.people.add(e.name)
    dailySeries.set(r.date, ds)

    if (r.cycle) {
      const cs = cycleMap.get(r.cycle.key) || {
        key: r.cycle.key, start: r.cycle.start, end: r.cycle.end, label: r.cycle.label,
        hours: 0, sessions: 0, people: new Set(), days: new Set()
      }
      cs.hours += r.hours
      cs.sessions += 1
      cs.people.add(e.name)
      cs.days.add(r.date)
      cycleMap.set(r.cycle.key, cs)
    }
  })

  atRows.forEach(r => {
    const e = ensure(r.employeeName)
    if (!e.attendance) e.attendance = []
    e.attendance.push(r)
  })

  const allEmployees = [...empMap.values()].filter(e => e.stats || e.attendance?.length || e.employee)
  const maxVals = {
    hours: Math.max(1, ...allEmployees.map(e => e.stats?.otHours || 0)),
    days: Math.max(1, ...allEmployees.map(e => e.stats?.activeDays.size || 0)),
    natures: Math.max(1, ...allEmployees.map(e => e.stats?.natureSet.size || 0))
  }

  allEmployees.forEach(e => {
    const s = e.stats || {
      otHours: 0, otSessions: 0, activeDays: new Set(), urgencySessions: 0,
      lateSessions: 0, overnightSessions: 0, longSessions: 0, firstDate: null, lastDate: null,
      motifCount: new Map(), natureSet: new Set(), weekdayCount: new Map(),
      startHourCount: new Map(), cycleHours: new Map(), sessions: []
    }
    const att = e.attendance || []
    const absenceDays = att.filter(r => r.type === 'absence').reduce((a, r) => a + r.days, 0)
    const leaveDays = att.filter(r => r.type === 'leave').reduce((a, r) => a + r.days, 0)
    const tripDays = att.filter(r => r.type === 'trip').reduce((a, r) => a + r.days, 0)
    const absenceHours = att.filter(r => r.type === 'absence' && r.hours).reduce((a, r) => a + r.hours, 0)
    // fatigue: consecutive days + recent activity + late hours
    const dates = [...s.activeDays].sort()
    let maxStreak = 0, cur = 0, prev = null
    dates.forEach(d => {
      cur = prev && diffDays(prev, d) === 1 ? cur + 1 : 1
      if (cur > maxStreak) maxStreak = cur
      prev = d
    })
    const last14 = dates.filter(d => d >= addDays(s.lastDate || '2026-12-24', -14)).length
    const fatigue = Math.min(100, Math.round(
      maxStreak * 4.5 + last14 * 2.2 + s.overnightSessions * 4 + s.lateSessions * 1.5
    ))
    const dna = makeDna(s, maxVals)
    e.summary = {
      ...e,
      otHours: s.otHours, otSessions: s.otSessions, activeDays: s.activeDays.size,
      avgSession: s.otSessions ? s.otHours / s.otSessions : 0,
      maxSession: s.sessions.reduce((m, r) => Math.max(m, r.hours), 0),
      firstDate: s.firstDate, lastDate: s.lastDate,
      absenceDays, leaveDays, tripDays, absenceHours,
      topMotif: [...s.motifCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—',
      topNature: [...s.natureSet].slice(0, 3),
      weekdayCount: s.weekdayCount, startHourCount: s.startHourCount,
      cycleHours: s.cycleHours, sessions: s.sessions, attendance: att,
      fatigue, maxStreak, dna,
      anomalyCount: anomalies.filter(a => a.rowUid && s.sessions.some(r => r.uid === a.rowUid)).length
    }
  })

  const ranked = allEmployees.map(e => e.summary).sort((a, b) => b.otHours - a.otHours)
  const giniValue = gini(ranked.map(e => e.otHours))
  const lorenzPoints = lorenz(ranked.map(e => e.otHours))
  const totalHours = ranked.reduce((a, e) => a + e.otHours, 0)
  const avgHours = ranked.length ? totalHours / ranked.length : 0

  // rebalance suggestion: move 10% of top loader's hours to an under-utilized active roster member
  const top = ranked[0]
  const under = [...ranked].reverse().find(e => e.employee?.inRoster && e.otHours > 0 && e.otHours < avgHours * 0.6)
  let rebalance = null
  if (top && under) {
    const shift = Math.min(top.otHours * 0.1, 30)
    const copy = ranked.map(e => e.otHours)
    copy[ranked.indexOf(top)] -= shift
    copy[ranked.indexOf(under)] += shift
    rebalance = { from: top.name, to: under.name, hours: Math.round(shift * 10) / 10, before: giniValue, after: gini(giniValuesWith(copy)) }
  }

  const cycles = [...cycleMap.values()].sort((a, b) => a.start.localeCompare(b.start)).map(c => ({
    ...c, headcount: c.people.size, avgHours: c.people.size ? c.hours / c.people.size : 0
  }))
  const daily = [...dailySeries.values()].sort((a, b) => a.date.localeCompare(b.date))
    .map(d => ({ ...d, headcount: d.people.size, people: [...d.people] }))

  const forecast = buildForecast(daily, cycles)
  const pulse = buildPulseModel(activeOt, state.livePunches || [])

  return {
    otRows, atRows, activeOt, anomalies, employees: ranked,
    totalHours, avgHours, totalSessions: activeOt.length,
    totalAbsenceDays: atRows.filter(r => r.type === 'absence').reduce((a, r) => a + r.days, 0),
    totalLeaveDays: atRows.filter(r => r.type === 'leave').reduce((a, r) => a + r.days, 0),
    totalTripDays: atRows.filter(r => r.type === 'trip').reduce((a, r) => a + r.days, 0),
    gini: giniValue, lorenzPoints, rebalance,
    cycles, daily, heatmap,
    motifs: [...motifMap.entries()].map(([name, hours]) => ({ name, hours })).sort((a, b) => b.hours - a.hours),
    natures: [...natureMap.entries()].map(([name, hours]) => ({ name, hours })).sort((a, b) => b.hours - a.hours),
    forecast, pulse,
    rosterCount: employees.filter(e => e.inRoster).length,
    outsideCount: employees.filter(e => !e.inRoster).length
  }
}

function giniValuesWith(arr) { return arr }

function buildForecast(daily, cycles) {
  const series = daily.filter(d => d.date >= '2025-12-23')
  if (series.length < 14) return { points: [], pressure: 0, trend: 0, nextCycleEstimate: 0 }
  const vals = series.map(d => d.hours)
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length
  const recent = vals.slice(-28)
  const recentMean = recent.reduce((a, b) => a + b, 0) / recent.length
  const prev = vals.slice(-56, -28)
  const prevMean = prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : recentMean
  const trend = prevMean ? (recentMean - prevMean) / prevMean : 0
  const variance = recent.reduce((a, b) => a + (b - recentMean) ** 2, 0) / recent.length
  const sd = Math.sqrt(variance)
  const weekdayFactor = Array(7).fill(1)
  for (let w = 0; w < 7; w++) {
    const v = series.filter(d => parseDate(d.date).getDay() === w).map(d => d.hours)
    if (v.length) weekdayFactor[w] = (v.reduce((a, b) => a + b, 0) / v.length) / (mean || 1)
  }
  const lastDate = series[series.length - 1].date
  const points = []
  for (let i = 1; i <= 30; i++) {
    const date = addDays(lastDate, i)
    const wd = parseDate(date).getDay()
    const base = recentMean * (1 + Math.max(-0.35, Math.min(0.35, trend * (i / 30)))) * weekdayFactor[wd]
    points.push({ date, pred: Math.max(0, base), low: Math.max(0, base - sd * 0.85), high: base + sd * 0.85 })
  }
  // cycle-end pressure: last 7 days of cycle vs first 7 days
  let early = [], late = []
  cycles.forEach(c => {
    const inC = series.filter(d => d.date >= c.start && d.date <= c.end)
    early.push(...inC.slice(0, 7).map(d => d.hours))
    late.push(...inC.slice(-7).map(d => d.hours))
  })
  const earlyMean = early.length ? early.reduce((a, b) => a + b, 0) / early.length : mean
  const lateMean = late.length ? late.reduce((a, b) => a + b, 0) / late.length : mean
  const pressure = earlyMean ? Math.round(((lateMean - earlyMean) / earlyMean) * 100) : 0
  const nextCycleEstimate = points.slice(0, 30).reduce((a, p) => a + p.pred, 0)
  return { points, pressure, trend: Math.round(trend * 100), nextCycleEstimate, recentMean, sd }
}

function buildPulseModel(activeOt, livePunches) {
  const byEmpDaySlot = new Map()
  activeOt.forEach(r => {
    if (r.weekday == null || r.startMin == null) return
    const k = `${r.employeeName}|${r.weekday}`
    const arr = byEmpDaySlot.get(k) || []
    arr.push([r.startMin, Math.min(1440, r.startMin + Math.max(60, r.hours * 60))])
    byEmpDaySlot.set(k, arr)
  })
  const names = [...new Set(activeOt.map(r => r.employeeName))]
  function expectedAt(dateStr, minute) {
    const d = parseDate(dateStr)
    const wd = d ? d.getDay() : 0
    return names.filter(n => {
      const slots = byEmpDaySlot.get(`${n}|${wd}`) || []
      return slots.some(([s, e]) => minute >= s - 30 && minute <= e + 30)
    })
  }
  return { names, expectedAt, livePunches }
}

/** Scenario simulation built on real distribution */
export function simulate(state, ds, params) {
  const { capHours, rate, extraWorkers, redistribute } = params
  const baseTotal = ds.totalHours
  const capped = ds.employees.map(e => ({ ...e, simHours: Math.min(e.otHours, capHours) }))
  const uncappedSaved = ds.totalHours - capped.reduce((a, e) => a + e.simHours, 0)
  // redistribution of overflow to under-utilized roster members
  let simList = capped.map(e => ({ ...e }))
  if (redistribute && uncappedSaved > 0) {
    const candidates = simList.filter(e => e.employee?.inRoster && e.simHours < capHours * 0.5 && e.otHours > 0)
    if (candidates.length) {
      const per = Math.min(uncappedSaved / candidates.length, capHours * 0.5)
      candidates.forEach(e => { e.simHours += per })
    }
  }
  const extraCapacity = extraWorkers * 8 * 22
  const finalHours = Math.max(0, simList.reduce((a, e) => a + e.simHours, 0) - extraCapacity)
  const newGini = gini(simList.map(e => e.simHours))
  return {
    baseTotal,
    projectedHours: finalHours,
    savedHours: uncappedSaved,
    baseCost: baseTotal * rate,
    projectedCost: finalHours * rate,
    savings: (baseTotal - finalHours) * rate,
    giniBefore: ds.gini,
    giniAfter: newGini,
    overloaded: ds.employees.filter(e => e.otHours > capHours).length,
    peakLoad: Math.max(0, ...simList.map(e => e.simHours)),
    coverageGain: Math.round((extraCapacity / (baseTotal || 1)) * 100)
  }
}

/** Cycle report: per-employee breakdown aligned with payroll cycle 23→22 */
export function cycleReport(ds, cycleKey) {
  const ot = ds.activeOt.filter(r => r.cycle?.key === cycleKey)
  const at = ds.atRows.filter(r => r.cycle?.key === cycleKey)
  const map = new Map()
  const touch = (name) => {
    const k = normName(name)
    if (!map.has(k)) map.set(k, {
      name: k, otHours: 0, sessions: 0, absenceDays: 0, absenceHours: 0,
      leaveDays: 0, tripDays: 0, motifs: new Map(), natures: new Map()
    })
    return map.get(k)
  }
  ot.forEach(r => {
    const e = touch(r.employeeName)
    e.otHours += r.hours; e.sessions++
    if (r.motif) e.motifs.set(r.motif, (e.motifs.get(r.motif) || 0) + r.hours)
    if (r.nature) e.natures.set(normName(r.nature), (e.natures.get(normName(r.nature)) || 0) + r.hours)
  })
  at.forEach(r => {
    const e = touch(r.employeeName)
    if (r.type === 'absence') { e.absenceDays += r.days; e.absenceHours += r.hours || 0 }
    if (r.type === 'leave') e.leaveDays += r.days
    if (r.type === 'trip') e.tripDays += r.days
  })
  const rows = [...map.values()].map(e => ({
    ...e,
    topMotif: [...e.motifs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—',
    topNature: [...e.natures.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—'
  })).sort((a, b) => b.otHours - a.otHours)
  const cycle = ds.cycles.find(c => c.key === cycleKey)
  return {
    rows,
    totalHours: rows.reduce((a, e) => a + e.otHours, 0),
    totalSessions: ot.length,
    totalAbsenceDays: rows.reduce((a, e) => a + e.absenceDays, 0),
    totalLeaveDays: rows.reduce((a, e) => a + e.leaveDays, 0),
    totalTripDays: rows.reduce((a, e) => a + e.tripDays, 0),
    cycle
  }
}
