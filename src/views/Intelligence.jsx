import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, Scale, TrendingUp, Sparkles, Wand2, SlidersHorizontal, ArrowRight, ShieldCheck, Flame, Zap } from 'lucide-react'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { LorenzChart, ForecastChart, BarList, Heatmap, RadarChart } from '../components/Charts'
import { fmtHours, simulate } from '../lib/engine'
import { archetypeBadge } from './Team'

export function AnomaliesView({ ds, lang, resolve, resolveAll }) {
  const L = lang
  const [sev, setSev] = useState('all')
  const list = ds.anomalies.filter(a => sev === 'all' || a.severity === sev)
  const counts = {
    high: ds.anomalies.filter(a => a.severity === 'high').length,
    medium: ds.anomalies.filter(a => a.severity === 'medium').length,
    low: ds.anomalies.filter(a => a.severity === 'low').length
  }
  const types = [...new Set(ds.anomalies.map(a => a.type))]
  const typeLabel = {
    overnight: [t(L, 'صيغة ليلية سالبة', 'Formule nuit négative')],
    inverted: [t(L, 'تواريخ معكوسة', 'Dates inversées')],
    duplicate: [t(L, 'تسجيلات مكررة', 'Doublons')],
    flag: [t(L, 'ملاحظات مراجعة', 'Annotations')],
    statut: [t(L, 'حالة غير محددة', 'Statut manquant')],
    missing: [t(L, 'توقيت ناقص', 'Horaires manquants')],
    roster: [t(L, 'خارج اللائحة', 'Hors Effectif')],
    label: [t(L, 'تسمية دورة خاطئة', 'Libellé erroné')]
  }

  return (
    <div className="view">
      <SectionTitle lang={L} ar="رادار الشذوذ" fr="Radar d’anomalies"
        hint={t(L, 'فحص آلي لكل صفوف الملف الأصلي — مع تصحيح بضغطة واحدة', 'Analyse automatique de toutes les lignes — correction en un clic')}
        right={<Badge tone="rose">{ds.anomalies.length} {t(L, 'مفتوح', 'ouverts')}</Badge>} />

      <div className="kpi-grid four">
        <Card className="mini-stat"><AlertTriangle size={16} className="t-rose" /><strong>{counts.high}</strong><span>{t(L, 'أولوية عالية', 'Priorité haute')}</span></Card>
        <Card className="mini-stat"><AlertTriangle size={16} className="t-amber" /><strong>{counts.medium}</strong><span>{t(L, 'متوسطة', 'Moyenne')}</span></Card>
        <Card className="mini-stat"><ShieldCheck size={16} className="t-blue" /><strong>{counts.low}</strong><span>{t(L, 'منخفضة', 'Basse')}</span></Card>
        <Card className="mini-stat"><CheckCircle2 size={16} className="t-teal" /><strong>{ds.anomalies.length}</strong><span>{t(L, 'قيد المراجعة', 'En attente')}</span></Card>
      </div>

      <Card className="pad">
        <div className="toolbar tight">
          <div className="pill-group">
            {[['all', t(L, 'الكل', 'Tous')], ['high', t(L, 'عالية', 'Haute')], ['medium', t(L, 'متوسطة', 'Moyenne')], ['low', t(L, 'منخفضة', 'Basse')]].map(([k, label]) => (
              <button key={k} className={`pill ${sev === k ? 'on' : ''}`} onClick={() => setSev(k)}>{label}</button>
            ))}
          </div>
          <div className="pill-group">
            {types.map(tp => (
              <button key={tp} className="pill small" onClick={() => resolveAll(tp)}>
                <CheckCircle2 size={12} /> {t(L, 'حلّ', 'Résoudre')}: {typeLabel[tp]?.[0] || tp}
              </button>
            ))}
          </div>
        </div>

        <div className="anomaly-list">
          {list.map(a => (
            <div key={a.id} className={`anomaly-item sev-${a.severity}`}>
              <div className="anomaly-icon"><AlertTriangle size={16} /></div>
              <div className="anomaly-content">
                <div className="anomaly-title">
                  <strong>{L === 'fr' ? a.titleFr : a.titleAr}</strong>
                  <span className="ref">{a.ref}</span>
                </div>
                <p>{a.detail}</p>
              </div>
              <button className="btn small" onClick={() => resolve(a)}><CheckCircle2 size={13} /> {L === 'fr' ? a.fixFr : a.fixAr}</button>
            </div>
          ))}
          {!list.length && <Empty>{t(L, 'لا توجد شذوذات في هذا التصنيف ✨', 'Aucune anomalie dans cette catégorie ✨')}</Empty>}
        </div>
      </Card>
    </div>
  )
}

export function IntelligenceView({ ds, lang, setSelected, focus = 'all' }) {
  const L = lang
  const archetypes = ['backbone', 'clutch', 'night', 'multi', 'steady', 'reserve'].map(a => {
    const group = ds.employees.filter(e => e.dna.archetype === a)
    return { name: group[0]?.dna[L === 'fr' ? 'archetypeFr' : 'archetypeAr'] || a, value: group.length, value2: group.reduce((s, e) => s + e.otHours, 0), group }
  })
  const topFatigue = [...ds.employees].filter(e => e.otHours > 0).sort((a, b) => b.fatigue - a.fatigue).slice(0, 7)

  return (
    <div className="view">
      <SectionTitle lang={L} ar="الذكاء التحليلي · ما وراء الأرقام" fr="Intelligence analytique · Au-delà des chiffres"
        hint={t(L, 'عدالة التوزيع، توقع الحمل، البصمة الزمنية، ومنحنى الكثافة', 'Équité, prévision, empreinte temps et densité horaire')} />

      <div className="grid-2">
        <Card className="pad">
          <SectionTitle lang={L} ar="مؤشر العدالة · منحنى لورنز" fr="Indice d’équité · Courbe de Lorenz"
            hint={t(L, 'الخط المتقطع = توزيع مثالي؛ المنحنى الملون = التوزيع الفعلي', 'Ligne pointillée = idéal ; courbe = réel')} />
          <div className="fairness-body">
            <LorenzChart points={ds.lorenzPoints} gini={ds.gini} lang={L} />
            <div className="fairness-note">
              <Badge tone={ds.gini > 0.4 ? 'amber' : 'teal'}>{ds.gini > 0.4 ? t(L, 'تركّز مرتفع', 'Forte concentration') : t(L, 'توزيع متوازن', 'Distribution équilibrée')}</Badge>
              <p>{t(L, `${Math.round(ds.lorenzPoints[Math.floor(ds.lorenzPoints.length / 2)]?.y * 100 || 0)}% من الساعات تذهب لأقل نصف العمالة نشاطاً`, `${Math.round(ds.lorenzPoints[Math.floor(ds.lorenzPoints.length / 2)]?.y * 100 || 0)} % des heures pour la moitié la moins active`)}</p>
              {ds.rebalance && <div className="suggestion">
                <Wand2 size={15} />
                <span>{t(L, `نقل ${fmtHours(ds.rebalance.hours)} س من «${ds.rebalance.from}» إلى «${ds.rebalance.to}» يخفض جيني من ${ds.rebalance.before.toFixed(3)} إلى ${ds.rebalance.after.toFixed(3)}`, `Transférer ${fmtHours(ds.rebalance.hours)} h de ${ds.rebalance.from} vers ${ds.rebalance.to} → Gini ${ds.rebalance.after.toFixed(3)}`)}</span>
              </div>}
            </div>
          </div>
        </Card>

        <Card className="pad">
          <SectionTitle lang={L} ar="مؤشر الإجهاد والاستمرارية" fr="Indice de fatigue & continuité"
            hint={t(L, 'أيام متتالية + ساعات متأخرة + نشاط آخر 14 يوماً', 'Séries consécutives + nuits + 14 derniers jours')} />
          <BarList items={topFatigue.map(e => ({ name: e.name, value: e.fatigue, color: e.fatigue > 65 ? 'var(--rose)' : e.fatigue > 45 ? 'var(--amber)' : 'var(--teal)' }))}
            suffix="/100" onClick={it => setSelected(it.name)} />
        </Card>
      </div>

      <Card className="pad" id="forecast-section">
        <SectionTitle lang={L} ar="محرك التنبؤ · 30 يوماً قادمة" fr="Moteur de prévision · 30 jours"
          hint={t(L, 'متوسط متحرك + موسمية أيام الأسبوع + اتجاه حديث', 'Moyenne mobile + saisonnalité + tendance')}
          right={<div className="btn-row">
            <Badge tone="blue">{t(L, 'الاتجاه', 'Tendance')}: {ds.forecast.trend > 0 ? '+' : ''}{ds.forecast.trend}%</Badge>
            <Badge tone="amber">{t(L, 'ضغط نهاية الدورة', 'Pression fin de cycle')}: {ds.forecast.pressure > 0 ? '+' : ''}{ds.forecast.pressure}%</Badge>
          </div>} />
        <ForecastChart history={ds.daily} points={ds.forecast.points} lang={L} />
        <div className="forecast-foot">
          <div><span>{t(L, 'الحمل المتوقع', 'Charge estimée')}</span><strong>{fmtHours(ds.forecast.nextCycleEstimate)} h</strong></div>
          <div><span>{t(L, 'متوسط يومي حديث', 'Moy. journalière')}</span><strong>{fmtHours(ds.forecast.recentMean)} h</strong></div>
          <div><span>{t(L, 'انحراف معياري', 'Écart-type')}</span><strong>{fmtHours(ds.forecast.sd)} h</strong></div>
        </div>
      </Card>

      <div className="grid-2">
        <Card className="pad">
          <SectionTitle lang={L} ar="خزانة البصمات الزمنية" fr="Galerie des empreintes temps"
            hint={t(L, 'تصنيف سلوكي تلقائي لكل عامل', 'Typologie comportementale automatique')} />
          <div className="archetype-grid">
            {archetypes.map((a, i) => (
              <div key={i} className="archetype-card">
                <div className="arch-top"><Sparkles size={14} /><strong>{a.name}</strong><span className="mono">{a.value}</span></div>
                <small>{fmtHours(a.value2)} h · {Math.round(a.value2 / (ds.totalHours || 1) * 100)}%</small>
              </div>
            ))}
          </div>
        </Card>

        <Card className="pad">
          <SectionTitle lang={L} ar="خريطة الكثافة · أيام وساعات الذروة" fr="Densité · Jours & heures de pointe" />
          <Heatmap grid={ds.heatmap} lang={L} />
        </Card>
      </div>
    </div>
  )
}

export function SimulatorView({ ds, lang }) {
  const L = lang
  const [capHours, setCapHours] = useState(160)
  const [rate, setRate] = useState(45)
  const [extraWorkers, setExtraWorkers] = useState(0)
  const [redistribute, setRedistribute] = useState(true)
  const sim = simulate(null, ds, { capHours, rate, extraWorkers, redistribute })

  return (
    <div className="view">
      <SectionTitle lang={L} ar="محاكي السيناريوهات · ماذا لو؟" fr="Simulateur de scénarios · Et si ?"
        hint={t(L, 'اختبر سقف الساعات، إعادة التوزيع، أو تعزيز العمالة قبل اتخاذ القرار', 'Testez un plafond, une redistribution ou un renfort avant de décider')} />

      <div className="grid-sim">
        <Card className="pad">
          <h3 className="panel-h"><SlidersHorizontal size={17} /> {t(L, 'معاملات المحاكاة', 'Paramètres')}</h3>
          <div className="slider-block">
            <label>{t(L, 'سقف الساعات الإضافية لكل عامل', 'Plafond d’heures / collaborateur')} <strong>{capHours} h</strong></label>
            <input type="range" min="20" max="400" step="10" value={capHours} onChange={e => setCapHours(Number(e.target.value))} className="range" />
          </div>
          <div className="slider-block">
            <label>{t(L, 'سعر الساعة (MAD)', 'Taux horaire (MAD)')} <strong>{rate} د.م</strong></label>
            <input type="range" min="10" max="150" step="5" value={rate} onChange={e => setRate(Number(e.target.value))} className="range" />
          </div>
          <div className="slider-block">
            <label>{t(L, 'عمال إضافيون بدوام كامل', 'Renforts temps plein')} <strong>+{extraWorkers}</strong></label>
            <input type="range" min="0" max="10" value={extraWorkers} onChange={e => setExtraWorkers(Number(e.target.value))} className="range" />
          </div>
          <label className="switch-row">
            <input type="checkbox" checked={redistribute} onChange={e => setRedistribute(e.target.checked)} />
            <span>{t(L, 'إعادة توزيع الفائض على العمالة الأقل تحميلاً', 'Redistribuer le surplus vers les moins chargés')}</span>
          </label>
          <div className="sim-alert">
            <Zap size={15} />
            <span>{t(L, `${sim.overloaded} عامل يتجاوزون السقف الحالي`, `${sim.overloaded} collaborateurs dépassent ce plafond`)}</span>
          </div>
        </Card>

        <Card className="pad">
          <h3 className="panel-h"><TrendingUp size={17} /> {t(L, 'النتيجة المتوقعة', 'Résultat projeté')}</h3>
          <div className="sim-grid">
            <div className="sim-kpi"><span>{t(L, 'الساعات الفعلية', 'Heures réelles')}</span><strong>{fmtHours(sim.baseTotal)} h</strong></div>
            <div className="sim-kpi"><span>{t(L, 'الساعات بعد المحاكاة', 'Heures simulées')}</span><strong className="t-teal">{fmtHours(sim.projectedHours)} h</strong></div>
            <div className="sim-kpi"><span>{t(L, 'التكلفة الحالية', 'Coût actuel')}</span><strong>{Math.round(sim.baseCost).toLocaleString('fr-FR')} MAD</strong></div>
            <div className="sim-kpi"><span>{t(L, 'التكلفة المقترحة', 'Coût projeté')}</span><strong className="t-blue">{Math.round(sim.projectedCost).toLocaleString('fr-FR')} MAD</strong></div>
          </div>
          <div className="compare-bars">
            <div><span>{t(L, 'جيني قبل', 'Gini avant')}</span><div className="track"><i style={{ width: `${sim.giniBefore * 100}%` }} /></div><strong>{sim.giniBefore.toFixed(3)}</strong></div>
            <div><span>{t(L, 'جيني بعد', 'Gini après')}</span><div className="track"><i style={{ width: `${sim.giniAfter * 100}%`, background: 'var(--teal)' }} /></div><strong>{sim.giniAfter.toFixed(3)}</strong></div>
          </div>
          <div className="sim-verdict">
            {sim.savings > 0
              ? <span className="ok"><CheckCircle2 size={15} /> {t(L, `وفرة تقديرية ${Math.round(sim.savings).toLocaleString('fr-FR')} MAD وتحسّن العدالة بمقدار ${(sim.giniBefore - sim.giniAfter).toFixed(3)}`, `Économie estimée ${Math.round(sim.savings).toLocaleString('fr-FR')} MAD, équité améliorée de ${(sim.giniBefore - sim.giniAfter).toFixed(3)}`)}</span>
              : <span className="warn"><Flame size={15} /> {t(L, 'هذا السيناريو لا يقلل الحمل؛ ارفع السقف أو أضف عمالة', 'Ce scénario ne réduit pas la charge')}</span>}
          </div>
        </Card>
      </div>
    </div>
  )
}
