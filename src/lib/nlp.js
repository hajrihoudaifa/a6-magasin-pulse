import { MONTHS_FR, fmtHours } from './engine.js'

const norm = s => (s || '').toLowerCase().trim()

const MONTH_ALIASES = {}
MONTHS_FR.forEach((m, i) => { MONTH_ALIASES[norm(m)] = i })
const EN_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
EN_MONTHS.forEach((m, i) => { MONTH_ALIASES[m] = i })

function findEmployee(q, ds) {
  const needle = norm(q)
  let best = null, bestLen = 0
  ds.employees.forEach(e => {
    const n = norm(e.name)
    if (needle.includes(n) && n.length > bestLen) { best = e; bestLen = n.length }
    const tokens = n.split(' ').filter(t => t.length >= 4)
    tokens.forEach(t => {
      if (needle.includes(t) && t.length > bestLen && t.length >= 5) { best = e; bestLen = t.length }
    })
  })
  return best
}

function findMonth(q) {
  const n = norm(q)
  for (const [k, v] of Object.entries(MONTH_ALIASES)) {
    if (k.length >= 3 && (n === k || n.includes(k))) return v
  }
  return null
}

export function runCommand(query, ds) {
  const q = norm(query)
  if (!q) return null
  const month = findMonth(q)
  const emp = findEmployee(query, ds)

  if (emp && /profil|rapport|report|hours|heures|about|saisies/.test(q)) {
    return {
      type: 'profile', employee: emp,
      title: emp.name,
      subtitle: `${emp.dna.archetypeFr} · ${emp.otSessions} séances · ${emp.activeDays} jours actifs`,
      metric: `${fmtHours(emp.otHours)} h`,
      metricLabel: 'Heures supplémentaires totales',
      rows: emp.sessions.slice(-6).reverse().map(r => `${r.date} · ${r.du}–${r.a} · ${fmtHours(r.hours)} h · ${r.nature || '—'}`),
      action: 'employee'
    }
  }

  if (/top|most|max|plus|classement|trier|meilleurs/.test(q)) {
    const scope = month != null
      ? ds.employees.map(e => ({ ...e, val: e.sessions.filter(r => r.month === month).reduce((a, r) => a + r.hours, 0) }))
      : ds.employees.map(e => ({ ...e, val: e.otHours }))
    const top = scope.sort((a, b) => b.val - a.val).slice(0, 8)
    return {
      type: 'ranking',
      title: month != null ? `Top heures — ${MONTHS_FR[month]}` : 'Top heures supplémentaires',
      subtitle: 'Classé par total d’heures confirmées',
      metric: `${fmtHours(top[0]?.val || 0)} h`,
      metricLabel: top[0]?.name || '—',
      rows: top.map((e, i) => `${i + 1}. ${e.name} — ${fmtHours(e.val)} h`),
      action: 'team'
    }
  }

  if (/equite|équité|gini|fair|repartit|répartit|distribution/.test(q)) {
    return {
      type: 'fairness',
      title: 'Indice d’équité de charge',
      subtitle: 'Coefficient de Gini (0 = parfait, 1 = concentré)',
      metric: ds.gini.toFixed(3),
      metricLabel: 'Gini',
      rows: ds.rebalance ? [
        `Plus chargé : ${ds.rebalance.from}`,
        `Sous-utilisé : ${ds.rebalance.to}`,
        `Transférer ${fmtHours(ds.rebalance.hours)} h → Gini ${ds.rebalance.after.toFixed(3)}`
      ] : [],
      action: 'intelligence'
    }
  }

  if (/anomal|erreur|doublon|audit|verif|vérif/.test(q)) {
    return {
      type: 'anomalies',
      title: 'Radar d’anomalies',
      subtitle: 'Détection sur l’ensemble du fichier source',
      metric: String(ds.anomalies.length),
      metricLabel: 'Points à vérifier',
      rows: ds.anomalies.slice(0, 6).map(a => `${a.titleFr} — ${a.detail}`),
      action: 'anomalies'
    }
  }

  if (/absen|congé|conge|maladie|retard/.test(q)) {
    const rows = ds.atRows.filter(r => (month == null || (r.cycle?.start || '').slice(5, 7) === String(month + 1).padStart(2, '0')) && r.type !== 'trip')
    const counts = new Map()
    rows.forEach(r => counts.set(r.employeeName, (counts.get(r.employeeName) || 0) + r.days))
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
    return {
      type: 'absences',
      title: month != null ? `Absences & congés — ${MONTHS_FR[month]}` : 'Absences & congés',
      subtitle: 'Jours enregistrés par collaborateur',
      metric: `${rows.reduce((a, r) => a + r.days, 0)}`,
      metricLabel: 'Total jours',
      rows: top.map(([n, d]) => `${n} — ${d} j`),
      action: 'team'
    }
  }

  if (/forecast|prévi|previ|tendance|avenir/.test(q)) {
    return {
      type: 'forecast',
      title: 'Prévision 30 jours',
      subtitle: 'Tendance + saisonnalité hebdomadaire',
      metric: `${fmtHours(ds.forecast.nextCycleEstimate)} h`,
      metricLabel: 'Charge estimée',
      rows: ds.forecast.points.slice(0, 5).map(p => `${p.date} · ${fmtHours(p.pred)} h (±${fmtHours(p.high - p.low)})`),
      action: 'intelligence'
    }
  }

  if (month != null) {
    const rows = ds.activeOt.filter(r => r.month === month)
    const hours = rows.reduce((a, r) => a + r.hours, 0)
    const byEmp = new Map()
    rows.forEach(r => byEmp.set(r.employeeName, (byEmp.get(r.employeeName) || 0) + r.hours))
    const top = [...byEmp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
    return {
      type: 'month',
      title: MONTHS_FR[month],
      subtitle: `${rows.length} séances · ${new Set(rows.map(r => r.employeeName)).size} collaborateurs`,
      metric: `${fmtHours(hours)} h`,
      metricLabel: 'Total heures',
      rows: top.map(([n, h]) => `${n} — ${fmtHours(h)} h`),
      action: 'cycles'
    }
  }

  return {
    type: 'help',
    title: 'Je n’ai pas bien compris — essayez :',
    subtitle: 'Commandes intelligentes en français',
    metric: '',
    metricLabel: '',
    rows: [
      'Qui a le plus d’heures supplémentaires ?',
      'Profil RADI Ahmed',
      'Combien d’heures en octobre ?',
      'Indice d’équité',
      'Radar d’anomalies',
      'Prévision des heures'
    ],
    action: null
  }
}
