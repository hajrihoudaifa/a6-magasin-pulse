import { MONTHS_AR, MONTHS_FR, fmtHours } from './engine.js'

const norm = s => (s || '').toLowerCase().trim()

const MONTH_ALIASES = {}
MONTHS_AR.forEach((m, i) => { MONTH_ALIASES[norm(m)] = i; MONTH_ALIASES[norm(m.replace(/ة$/, 'ه'))] = i })
MONTHS_FR.forEach((m, i) => { MONTH_ALIASES[norm(m)] = i })
const EN_MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december']
EN_MONTHS.forEach((m, i) => { MONTH_ALIASES[m] = i })

function findEmployee(q, ds) {
  const needle = norm(q)
  let best = null, bestLen = 0
  ds.employees.forEach(e => {
    const n = norm(e.name)
    if (needle.includes(n) && n.length > bestLen) { best = e; bestLen = n.length }
    // also match surname / first token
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

export function runCommand(query, ds, lang = 'ar') {
  const q = norm(query)
  if (!q) return null
  const month = findMonth(q)
  const emp = findEmployee(query, ds)
  const tr = (ar, fr) => lang === 'fr' ? fr : ar

  // Employee profile
  if (emp && /تقرير|ملف|ساعات|عمل|profil|rapport|report|hours|heures|about/.test(q)) {
    return {
      type: 'profile', employee: emp,
      title: emp.name,
      subtitle: tr(`${emp.dna.archetypeAr} · ${emp.otSessions} جلسة · ${emp.activeDays} يوم نشط`, `${emp.dna.archetypeFr} · ${emp.otSessions} séances · ${emp.activeDays} jours actifs`),
      metric: `${fmtHours(emp.otHours)} h`,
      metricLabel: tr('إجمالي الساعات الإضافية', 'Heures supplémentaires totales'),
      rows: emp.sessions.slice(-6).reverse().map(r => `${r.date} · ${r.du}–${r.a} · ${fmtHours(r.hours)} h · ${r.nature || '—'}`),
      action: 'employee'
    }
  }

  // Rankings
  if (/أكثر|اعلى|أعلى|الاول|الأول|top|most|max|plus|classement|ترتيب/.test(q)) {
    const scope = month != null
      ? ds.employees.map(e => ({ ...e, val: e.sessions.filter(r => r.month === month).reduce((a, r) => a + r.hours, 0) }))
      : ds.employees.map(e => ({ ...e, val: e.otHours }))
    const top = scope.sort((a, b) => b.val - a.val).slice(0, 8)
    return {
      type: 'ranking',
      title: month != null ? tr(`الأكثر عملاً في ${MONTHS_AR[month]}`, `Top heures — ${MONTHS_FR[month]}`) : tr('الأكثر عملاً بالساعات الإضافية', 'Top heures supplémentaires'),
      subtitle: tr('مرتبة حسب إجمالي الساعات المؤكدة', 'Classé par total d’heures confirmées'),
      metric: `${fmtHours(top[0]?.val || 0)} h`,
      metricLabel: top[0]?.name || '—',
      rows: top.map((e, i) => `${i + 1}. ${e.name} — ${fmtHours(e.val)} h`),
      action: 'team'
    }
  }

  // Fairness
  if (/عدال|توزيع|gini|fair|équité|equite|جيني/.test(q)) {
    return {
      type: 'fairness',
      title: tr('مؤشر العدالة في توزيع الحمل', 'Indice d’équité de charge'),
      subtitle: tr('معامل جيني (0 = توزيع مثالي، 1 = احتكار كامل)', 'Coefficient de Gini (0 = parfait, 1 = concentré)'),
      metric: ds.gini.toFixed(3),
      metricLabel: tr('معامل جيني', 'Gini'),
      rows: ds.rebalance ? [
        tr(`أعلى تحميلاً: ${ds.rebalance.from}`, `Plus chargé : ${ds.rebalance.from}`),
        tr(`طاقة غير مستغلة: ${ds.rebalance.to}`, `Sous-utilisé : ${ds.rebalance.to}`),
        tr(`نقل ${fmtHours(ds.rebalance.hours)} س يخفض المؤشر إلى ${ds.rebalance.after.toFixed(3)}`, `Transférer ${fmtHours(ds.rebalance.hours)} h → Gini ${ds.rebalance.after.toFixed(3)}`)
      ] : [],
      action: 'fairness'
    }
  }

  // Anomalies
  if (/شذوذ|خطأ|أخطاء|تكرار|مراجعة|anomal|erreur|doublon|audit/.test(q)) {
    return {
      type: 'anomalies',
      title: tr('رادار الشذوذ', 'Radar d’anomalies'),
      subtitle: tr('مستند إلى فحص جميع صفوف الملف الأصلي', 'Détection sur l’ensemble du fichier source'),
      metric: String(ds.anomalies.length),
      metricLabel: tr('ملف يحتاج مراجعة', 'Points à vérifier'),
      rows: ds.anomalies.slice(0, 6).map(a => `${a.titleAr} — ${a.detail}`),
      action: 'anomalies'
    }
  }

  // Absences
  if (/غياب|إجازة|اجازة|عطل|absen|congé|conge|maladie|مرض/.test(q)) {
    const rows = ds.atRows.filter(r => (month == null || (r.cycle?.start || '').slice(5, 7) === String(month + 1).padStart(2, '0')) && r.type !== 'trip')
    const counts = new Map()
    rows.forEach(r => counts.set(r.employeeName, (counts.get(r.employeeName) || 0) + r.days))
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
    return {
      type: 'absences',
      title: month != null ? tr(`الغياب والإجازات — ${MONTHS_AR[month]}`, `Absences & congés — ${MONTHS_FR[month]}`) : tr('الغياب والإجازات', 'Absences & congés'),
      subtitle: tr('أيام مسجلة حسب العامل', 'Jours enregistrés par collaborateur'),
      metric: `${rows.reduce((a, r) => a + r.days, 0)}`,
      metricLabel: tr('إجمالي الأيام', 'Total jours'),
      rows: top.map(([n, d]) => `${n} — ${d} ${tr('يوم', 'j')}`),
      action: 'team'
    }
  }

  // Forecast
  if (/توقع|تنبؤ|مستقبل|forecast|prévi|previ|أكتوبر|نوفمبر/.test(q) && /توقع|تنبؤ|forecast|prévi|previ/.test(q)) {
    return {
      type: 'forecast',
      title: tr('توقع ساعات الإضافية (30 يوماً)', 'Prévision 30 jours'),
      subtitle: tr('اتجاه + نمط الأيام الأسبوعية', 'Tendance + saisonnalité hebdomadaire'),
      metric: `${fmtHours(ds.forecast.nextCycleEstimate)} h`,
      metricLabel: tr('الحمل المتوقع', 'Charge estimée'),
      rows: ds.forecast.points.slice(0, 5).map(p => `${p.date} · ${fmtHours(p.pred)} h (±${fmtHours(p.high - p.low)})`),
      action: 'forecast'
    }
  }

  // Month specific
  if (month != null) {
    const rows = ds.activeOt.filter(r => r.month === month)
    const hours = rows.reduce((a, r) => a + r.hours, 0)
    const byEmp = new Map()
    rows.forEach(r => byEmp.set(r.employeeName, (byEmp.get(r.employeeName) || 0) + r.hours))
    const top = [...byEmp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
    return {
      type: 'month',
      title: `${MONTHS_AR[month]} / ${MONTHS_FR[month]}`,
      subtitle: tr(`${rows.length} جلسة · ${new Set(rows.map(r => r.employeeName)).size} عامل`, `${rows.length} séances · ${new Set(rows.map(r => r.employeeName)).size} collaborateurs`),
      metric: `${fmtHours(hours)} h`,
      metricLabel: tr('إجمالي الساعات', 'Total heures'),
      rows: top.map(([n, h]) => `${n} — ${fmtHours(h)} h`),
      action: 'analytics'
    }
  }

  return {
    type: 'help',
    title: tr('لم أفهم الطلب تماماً — جرّب أحد هذه', 'Je n’ai pas bien compris — essayez :'),
    subtitle: tr('أوامر ذكية بالعربية أو الفرنسية', 'Commandes intelligentes en AR / FR'),
    metric: '',
    metricLabel: '',
    rows: [
      tr('من أكثر من عمل ساعات إضافية؟', 'Qui a le plus d’heures supplémentaires ?'),
      tr('تقرير RADI Ahmed', 'Profil RADI Ahmed'),
      tr('كم ساعة في أكتوبر؟', 'Combien d’heures en octobre ?'),
      tr('مؤشر العدالة', 'Indice d’équité'),
      tr('رادار الشذوذ', 'Radar d’anomalies'),
      tr('توقعات الساعات', 'Prévision des heures')
    ],
    action: null
  }
}
