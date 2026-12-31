import React, { useState } from 'react'
import { ArrowLeft, ArrowUpRight, ArrowUpLeft, CalendarDays, Plus, Download, Radar, Radio, BarChart3, MoreVertical, Sparkles, AlertTriangle, TrendingUp, Clock3 } from 'lucide-react'
import { AreaChart, BarList, Donut, MiniSpark, RoundedBars } from '../components/Charts'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { fmtHours, DAYS_AR, DAYS_FR, fmtMin } from '../lib/engine'

export default function Overview({ ds, lang, go, setSelected, settings, setDelta, now }) {
  const L = lang
  const [barMode, setBarMode] = useState('day')
  const [recentOnly, setRecentOnly] = useState(true)
  const days = L === 'fr' ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] : ['إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت', 'أحد']
  const top3 = ds.employees.slice(0, 3)
  const lastCycle = ds.cycles[ds.cycles.length - 1]
  const rate = settings.rate || 45
  const giniPct = Math.min(100, Math.round(ds.gini * 100))

  const dayBars = Array.from({ length: 7 }, (_, i) => {
    const wd = (i + 1) % 7
    const vals = ds.daily.filter(d => new Date(d.date + 'T12:00:00').getDay() === wd).map(d => d.hours)
    return { label: days[i], value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0 }
  })
  const cycleBars = ds.cycles.slice(-7).map(c => ({ label: c.key.slice(5), value: c.hours }))
  const bars = barMode === 'day' ? dayBars : cycleBars
  const hi = bars.reduce((best, b, i) => b.value > bars[best].value ? i : best, 0)

  const logs = (recentOnly ? ds.activeOt.slice(-8).reverse() : ds.activeOt.slice(0, 8))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))

  const initials = n => n.split(' ').slice(-2).map(x => x[0]).join('').toUpperCase()
  const tileTone = ['blue', 'teal', 'violet']

  return (
    <div className="view">
      <div className="hello-head">
        <div className="hello-left">
          <button className="hello-back" onClick={() => go('overview')} title="A6 Pulse"><ArrowLeft size={16} /></button>
          <div>
            <h1>{t(L, 'مرحباً، Ahmed', 'Bonjour, Ahmed')}</h1>
            <p>{t(L, 'نظرة تنفيذية على فرق A6- Magasin · المسؤول M. Ahmed RADI', 'Vue de pilotage · A6- Magasin · Responsable M. Ahmed RADI')}</p>
          </div>
        </div>
        <div className="hello-right">
          <span className="range-pill"><CalendarDays size={14} /> {ds.cycles[0]?.start} — {ds.cycles[ds.cycles.length - 1]?.end}</span>
          <button className="action-pill" onClick={() => go('pulse')}><Plus size={14} /> {t(L, 'تسجيل حضور', 'Nouveau pointage')}</button>
        </div>
      </div>

      <div className="bento-top">
        {/* 1 · Stacked colored tiles */}
        <div className="bento-card">
          <div className="bento-head">
            <div><h3>{t(L, 'أعلى العمال حملاً', 'Top collaborateurs')}</h3><p>{t(L, 'الساعات الإضافية المؤكدة', 'Heures supplémentaires confirmées')}</p></div>
            <button className="round-btn" onClick={() => go('team')} title={t(L, 'الفريق', 'Effectif')}><ArrowUpRight size={15} /></button>
          </div>
          <div className="stack-tiles">
            {top3.map((e, i) => (
              <div key={e.name} className={`stack-tile ${i === 0 ? 'dark' : i === 1 ? 'lime' : ''}`} onClick={() => setSelected(e.name)}>
                <span className="tile-logo">{initials(e.name)}</span>
                <div className="tile-main">
                  <div className="tile-name">{e.name}</div>
                  <div className="tile-sub">{e.otSessions} {t(L, 'جلسة', 'séances')} · {e.activeDays} {t(L, 'يوم', 'j')}</div>
                </div>
                <div className="tile-val">
                  <strong>{fmtHours(e.otHours)} h</strong>
                  <small>{Math.round(e.otHours / (ds.totalHours || 1) * 100)}% {t(L, 'من الإجمالي', 'du total')}</small>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2 · Capsule bars */}
        <div className="bento-card">
          <div className="bento-head">
            <div><h3>{t(L, 'معدل الانشغال', 'Taux d’engagement')}</h3><p>{t(L, 'متوسط الساعات الإضافية', 'Moyenne des heures supplémentaires')}</p></div>
            <div className="btn-row">
              <div className="seg-toggle">
                <button className={barMode === 'day' ? 'on' : ''} onClick={() => setBarMode('day')}>{t(L, 'يومي', 'Jours')}</button>
                <button className={barMode === 'cycle' ? 'on' : ''} onClick={() => setBarMode('cycle')}>{t(L, 'دوري', 'Cycles')}</button>
              </div>
              <button className="round-btn" onClick={() => go('intelligence')}><ArrowUpRight size={15} /></button>
            </div>
          </div>
          <RoundedBars items={bars} highlightIndex={hi} />
        </div>

        {/* 3 · Balance / Wallet */}
        <div className="bento-card">
          <div className="bento-head">
            <div><h3>{t(L, 'رصيد الساعات', 'Bilan d’heures')}</h3><p>{t(L, 'الإجمالي عبر كل الدورات', 'Total toutes périodes')}</p></div>
            <button className="round-btn" onClick={() => go('cycles')}><ArrowUpRight size={15} /></button>
          </div>
          <div className="wallet-label">{t(L, 'رصيد الوقت المعتمد', 'Votre capital temps')}</div>
          <div className="wallet-big">{fmtHours(ds.totalHours)} <small style={{ fontSize: 16 }}>h</small></div>
          <div className="qicon-row">
            <button className="qicon" onClick={() => go('data')} title={t(L, 'تصدير', 'Exporter')}><Download size={16} /></button>
            <button className="qicon" onClick={() => go('cycles')} title={t(L, 'الدورات', 'Cycles')}><BarChart3 size={16} /></button>
            <button className="qicon" onClick={() => go('anomalies')} title={t(L, 'الشذوذ', 'Anomalies')}><Radar size={16} /></button>
            <button className="qicon" onClick={() => go('pulse')} title={t(L, 'النبض', 'Pulse')}><Radio size={16} /></button>
          </div>
          <div className="progress-label"><span>{t(L, 'تركّز الحمل (جيني)', 'Concentration (Gini)')}</span><span>{giniPct}%</span></div>
          <div className="progress-lime">
            <i style={{ width: `${giniPct}%` }} />
            <span className="progress-knob" style={{ left: `${giniPct}%` }}><MoreVertical size={10} /></span>
          </div>
          <div className="progress-sub">{t(L, '0% توزيع مثالي · 100% تركّز كامل', '0% équité parfaite · 100% concentration')}</div>
          <div className="wallet-metric">
            <span className="wm-icon">MAD</span>
            <div>
              <strong>{Math.round(ds.totalHours * rate).toLocaleString('fr-FR')} MAD</strong><br />
              <small>{ds.forecast.trend >= 0 ? '+' : ''}{ds.forecast.trend}% {t(L, 'اتجاه 30 يوماً', 'tendance 30 j')}</small>
            </div>
          </div>
        </div>
      </div>

      <div className="bento-bottom">
        {/* Transaction history style */}
        <div className="bento-card">
          <div className="bento-head">
            <div><h3>{t(L, 'سجل الساعات الإضافية', 'Historique des pointages')}</h3><p>{t(L, 'أحدث التسجيلات المعتمدة', 'Dernières saisies confirmées')}</p></div>
            <select className="select" value={recentOnly ? 'recent' : 'all'} onChange={e => setRecentOnly(e.target.value === 'recent')}>
              <option value="recent">{t(L, 'الأحدث', 'Récent')}</option>
              <option value="all">{t(L, 'الأقدم', 'Plus ancien')}</option>
            </select>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>{t(L, 'العامل', 'Nom')}</th><th>{t(L, 'التاريخ', 'Date')}</th><th>{t(L, 'الوقت', 'Heure')}</th><th>{t(L, 'المهمة', 'Nature')}</th><th>{t(L, 'المدة', 'Durée')}</th></tr></thead>
              <tbody>
                {logs.map(r => (
                  <tr key={r.uid} className="clickable" onClick={() => setSelected(r.employeeName)}>
                    <td><div className="person"><span className="row-avatar" style={{ background: tileTone[r.employeeName.length % 3] === 'blue' ? 'var(--blue-soft)' : tileTone[r.employeeName.length % 3] === 'teal' ? 'var(--teal-soft)' : 'var(--violet-soft)', color: tileTone[r.employeeName.length % 3] === 'blue' ? 'var(--blue)' : tileTone[r.employeeName.length % 3] === 'teal' ? 'var(--teal)' : 'var(--violet)' }}>{initials(r.employeeName)}</span><strong>{r.employeeName}</strong></div></td>
                    <td className="mono muted">{r.date}</td>
                    <td className="mono">{fmtMin(r.startMin)}–{fmtMin(r.endMin)}</td>
                    <td className="small-cell" title={r.nature}>{r.nature || '—'}</td>
                    <td className="mono strong t-blue">{fmtHours(r.hours)} h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Friends & family style */}
        <div className="bento-card">
          <div className="bento-head">
            <div><h3>{t(L, 'نبض الفريق', 'Pulses de l’équipe')}</h3><p>{t(L, 'توزيع الحمل والعدالة', 'Répartition & équité')}</p></div>
            <button className="round-btn" onClick={() => go('intelligence')}><ArrowUpRight size={15} /></button>
          </div>
          <div className="avatar-stack">
            {ds.employees.slice(0, 6).map(e => <span key={e.name} className="avatar" title={e.name}>{initials(e.name)}</span>)}
            <span className="avatar-more">+{Math.max(0, ds.employees.length - 6)}</span>
          </div>
          <div className="team-pulse-big">{ds.gini.toFixed(3)}</div>
          <div className="muted" style={{ fontSize: 11 }}>{t(L, 'معامل جيني · ', 'Indice de Gini · ')}{ds.gini > 0.4 ? t(L, 'تركّز مرتفع', 'Forte concentration') : t(L, 'توزيع متوازن', 'Distribution équilibrée')}</div>
          <div className="mini-stat-row">
            <span className="mini-chip"><Clock3 size={13} /> {fmtHours(ds.avgHours)} h {t(L, 'متوسط', 'moy.')}</span>
            <span className="mini-chip"><AlertTriangle size={13} /> {ds.anomalies.length} {t(L, 'مراجعة', 'à vérifier')}</span>
            <span className="mini-chip"><TrendingUp size={13} /> +{ds.forecast.pressure}% {t(L, 'نهاية الدورة', 'fin cycle')}</span>
          </div>
          <div style={{ marginTop: 16 }}>
            <BarList items={ds.motifs.slice(0, 3).map(m => ({ name: m.name, value: m.hours }))} />
          </div>
        </div>
      </div>

      {/* Deeper analytic strip */}
      <div className="innov-grid">
        <button className="innov-card" onClick={() => go('intelligence')}>
          <div className="innov-icon teal"><Sparkles size={18} /></div>
          <div><h3>{t(L, 'البصمة الزمنية', 'Empreinte Temps')}</h3><p>{t(L, 'نمط كل عامل ورادار من ٥ محاور', 'Archetype & radar à 5 axes par collaborateur')}</p></div>
          <ArrowUpLeft size={16} className="innov-arrow" />
        </button>
        <button className="innov-card" onClick={() => go('anomalies')}>
          <div className="innov-icon amber"><AlertTriangle size={18} /></div>
          <div><h3>{t(L, 'رادار الشذوذ', 'Radar d’anomalies')}</h3><p>{t(L, `${ds.anomalies.length} نقطة قابلة للحل بضغطة واحدة`, `${ds.anomalies.length} points résolvables en un clic`)}</p></div>
          <ArrowUpLeft size={16} className="innov-arrow" />
        </button>
        <button className="innov-card" onClick={() => go('simulator')}>
          <div className="innov-icon violet"><TrendingUp size={18} /></div>
          <div><h3>{t(L, 'محاكي السيناريوهات', 'Simulateur')}</h3><p>{t(L, `توقع ${fmtHours(ds.forecast.nextCycleEstimate)} ساعة للـ 30 يوماً القادمة`, `Estimation ${fmtHours(ds.forecast.nextCycleEstimate)} h sur 30 jours`)}</p></div>
          <ArrowUpLeft size={16} className="innov-arrow" />
        </button>
      </div>

      <div className="grid-2">
        <Card className="pad">
          <SectionTitle lang={L} ar="اتجاه الساعات اليومية" fr="Évolution quotidienne"
            right={<Badge tone="blue" dot>{t(L, 'بيانات حقيقية', 'Données réelles')}</Badge>} />
          <AreaChart data={ds.daily} label={t(L, 'جلسة', 'séances')} />
        </Card>
        <Card className="pad">
          <SectionTitle lang={L} ar="توزيع الدوافع" fr="Répartition par Motif" />
          <Donut items={ds.motifs.map(m => ({ name: m.name, value: m.hours }))} />
        </Card>
      </div>
    </div>
  )
}
