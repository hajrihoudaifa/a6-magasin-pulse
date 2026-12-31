import React, { useMemo, useState } from 'react'
import { Search, UserCheck, UserX, X, Clock3, CalendarDays, MapPin, BatteryCharging, NotebookPen, Mail, Phone, Plus, SquarePen, CalendarClock, ArrowUpRight } from 'lucide-react'
import { RadarChart, MiniSpark, BarList } from '../components/Charts'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { fmtHours, DAYS_AR, DAYS_FR, fmtMin } from '../lib/engine'

const ARCHETONES = [
  ['backbone', 'العمود الفقري', 'Colonne vertébrale', 'teal'],
  ['clutch', 'منقذ الأزمات', 'Pompier des urgences', 'amber'],
  ['night', 'صائد الليل', 'Noctambule', 'violet'],
  ['multi', 'متعدد المهام', 'Polyvalent', 'blue'],
  ['steady', 'وتيرة ثابتة', 'Régulier', 'green'],
  ['reserve', 'طاقة احتياطية', 'Réserve', 'slate']
]

export function archetypeBadge(a, lang) {
  const item = ARCHETONES.find(x => x[0] === a.archetype) || ARCHETONES[5]
  return <Badge tone={item[3]} dot>{lang === 'fr' ? item[2] : item[1]}</Badge>
}

export default function Team({ ds, lang, setSelected, notes, setNotes }) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('hours')
  const L = lang

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    let list = ds.employees.filter(e => {
      if (s && !e.name.toLowerCase().includes(s)) return false
      if (filter === 'roster') return e.employee?.inRoster
      if (filter === 'outside') return !e.employee?.inRoster
      if (filter === 'active') return e.otHours > 0
      if (filter === 'fatigue') return e.fatigue >= 45
      return true
    })
    return [...list].sort((a, b) => {
      if (sort === 'hours') return b.otHours - a.otHours
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'fatigue') return b.fatigue - a.fatigue
      if (sort === 'absence') return b.absenceDays - a.absenceDays
      return b.dna.score - a.dna.score
    })
  }, [ds.employees, q, filter, sort])

  return (
    <div className="view">
      <SectionTitle lang={L} ar="لوحة الفريق · Effectif" fr="Effectif · Équipe"
        hint={t(L, `${ds.employees.length} عامل · ${ds.rosterCount} في اللائحة · ${ds.outsideCount} خارجها`, `${ds.employees.length} personnes · ${ds.rosterCount} dans l’Effectif · ${ds.outsideCount} hors liste`)} />

      <Card className="pad toolbar">
        <div className="search-field"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t(L, 'ابحث باسم العامل…', 'Rechercher un collaborateur…')} /></div>
        <div className="pill-group">
          {[['all', t(L, 'الكل', 'Tous')], ['roster', t(L, 'اللائحة', 'Effectif')], ['outside', t(L, 'خارج اللائحة', 'Hors liste')], ['active', t(L, 'نشطون', 'Actifs')], ['fatigue', t(L, 'إجهاد عالٍ', 'Fatigue élevée')]].map(([k, label]) => (
            <button key={k} className={`pill ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
        <select className="select" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="hours">{t(L, 'ترتيب: الساعات', 'Tri : Heures')}</option>
          <option value="fatigue">{t(L, 'ترتيب: الإجهاد', 'Tri : Fatigue')}</option>
          <option value="absence">{t(L, 'ترتيب: الغياب', 'Tri : Absences')}</option>
          <option value="score">{t(L, 'ترتيب: البصمة', 'Tri : Empreinte')}</option>
          <option value="name">{t(L, 'ترتيب: الاسم', 'Tri : Nom')}</option>
        </select>
      </Card>

      <Card className="table-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th><th>{t(L, 'العامل', 'Collaborateur')}</th><th>{t(L, 'البصمة', 'Empreinte')}</th>
                <th>{t(L, 'الساعات', 'Heures')}</th><th>{t(L, 'الجلسات', 'Séances')}</th>
                <th>{t(L, 'متوسط الجلسة', 'Moy. séance')}</th><th>{t(L, 'غياب/إجازة', 'Abs/Congé')}</th>
                <th>{t(L, 'الإجهاد', 'Fatigue')}</th><th>{t(L, 'النشاط', 'Activité')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e, i) => (
                <tr key={e.name} className="clickable" onClick={() => setSelected(e.name)}>
                  <td className="mono muted">{String(i + 1).padStart(2, '0')}</td>
                  <td>
                    <div className="person">
                      <span className="avatar">{e.name.split(' ').slice(-2).map(x => x[0]).join('').toUpperCase()}</span>
                      <div>
                        <strong>{e.name}</strong>
                        <small>{e.employee?.inRoster
                          ? `${t(L, 'اللائحة', 'Effectif')} #${e.employee.rosterOrder}`
                          : <span className="warn-text">{t(L, 'خارج اللائحة', 'Hors Effectif')}</span>}</small>
                      </div>
                    </div>
                  </td>
                  <td>{archetypeBadge(e.dna, L)}</td>
                  <td className="mono strong">{fmtHours(e.otHours)} h</td>
                  <td className="mono">{e.otSessions}</td>
                  <td className="mono">{fmtHours(e.avgSession)} h</td>
                  <td className="mono">{e.absenceDays} / {e.leaveDays}</td>
                  <td>
                    <div className="fatigue"><div className="fatigue-bar"><span style={{ width: `${e.fatigue}%`, background: e.fatigue > 65 ? 'var(--rose)' : e.fatigue > 40 ? 'var(--yellow)' : 'var(--green)' }} /></div><span className="mono">{e.fatigue}</span></div>
                  </td>
                  <td><MiniSpark values={[...e.cycleHours.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1])} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty>{t(L, 'لا توجد نتائج مطابقة', 'Aucun résultat')}</Empty>}
        </div>
      </Card>
    </div>
  )
}

export function EmployeeDrawer({ emp, ds, lang, onClose, notes, setNotes }) {
  const L = lang
  if (!emp) return null
  const days = L === 'fr' ? DAYS_FR : DAYS_AR
  const note = notes[emp.name] || ''
  const sessions = [...emp.sessions].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const att = [...emp.attendance].sort((a, b) => (b.leaveFrom || b.unpaidAbsenceFrom || b.tripFrom || '').localeCompare(a.leaveFrom || a.unpaidAbsenceFrom || a.tripFrom || ''))
  const avg = ds.avgHours || 1
  const ratio = Math.round((emp.otHours / avg) * 100)
  const weekdayBars = Array.from({ length: 7 }, (_, i) => ({ name: days[i], value: emp.weekdayCount.get(i) || 0 }))
  const motifHours = [...emp.sessions.reduce((m, r) => {
    if (r.motif) m.set(r.motif, (m.get(r.motif) || 0) + r.hours)
    return m
  }, new Map()).entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  const initials = emp.name.split(' ').slice(-2).map(x => x[0]).join('').toUpperCase()

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={e => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <div className="t-label">{t(L, 'ملف العامل · 360°', 'Fiche collaborateur · 360°')}</div>
            <h2>{emp.name}</h2>
            <div className="muted" style={{ fontSize: 11.5 }}>
              {emp.employee?.inRoster ? `${t(L, 'رقم اللائحة', 'N° Effectif')} ${emp.employee.rosterOrder}` : t(L, 'خارج لائحة Effectif', 'Hors Effectif')} · {emp.dna[L === 'fr' ? 'archetypeFr' : 'archetypeAr']} · A6- Magasin
            </div>
            <div className="drawer-actions">
              <button className="action-circle" title={t(L, 'تعديل', 'Modifier')}><SquarePen size={15} /></button>
              <button className="action-circle" title="Email"><Mail size={15} /></button>
              <button className="action-circle" title={t(L, 'هاتف', 'Téléphone')}><Phone size={15} /></button>
              <button className="action-circle" title={t(L, 'إضافة', 'Ajouter')}><Plus size={15} /></button>
              <button className="action-circle" title={t(L, 'الجدول', 'Calendrier')}><CalendarClock size={15} /></button>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="avatar lg">{initials}</span>
            <button className="icon-btn" onClick={onClose}><X size={18} /></button>
          </div>
        </div>

        <div className="drawer-body">
          {/* Colored interaction tiles */}
          <div className="colored-tiles">
            <div className="color-tile blue"><small>{t(L, 'الساعات الإضافية', 'Heures supp.')}</small><strong>{fmtHours(emp.otHours)} h</strong><div className="tile-foot"><span>{emp.otSessions} {t(L, 'جلسة', 'séances')}</span><ArrowUpRight size={14} /></div></div>
            <div className="color-tile teal"><small>{t(L, 'أيام نشطة', 'Jours actifs')}</small><strong>{emp.activeDays}</strong><div className="tile-foot"><span>{ratio}% {t(L, 'من المتوسط', 'vs moy.')}</span><ArrowUpRight size={14} /></div></div>
            <div className="color-tile dark"><small>{t(L, 'مؤشر البصمة', 'Score empreinte')}</small><strong>{emp.dna.score}/100</strong><div className="tile-foot"><span>{emp.dna[L === 'fr' ? 'archetypeFr' : 'archetypeAr']}</span><ArrowUpRight size={14} /></div></div>
            <div className="color-tile yellow"><small>{t(L, 'الإجهاد', 'Fatigue')}</small><strong>{emp.fatigue}/100</strong><div className="tile-foot"><span>{emp.maxStreak} {t(L, 'يوم متتالٍ', 'j consécutifs')}</span><ArrowUpRight size={14} /></div></div>
            <div className="color-tile lime"><small>{t(L, 'غياب / إجازة', 'Absences / Congé')}</small><strong>{emp.absenceDays} / {emp.leaveDays}</strong><div className="tile-foot"><span>{fmtHours(emp.absenceHours)} h</span><ArrowUpRight size={14} /></div></div>
            <div className="color-tile white"><small>{t(L, 'آخر نشاط', 'Dernière activité')}</small><strong style={{ fontSize: 14 }}>{emp.lastDate || '—'}</strong><div className="tile-foot"><span>{emp.firstDate || '—'}</span><ArrowUpRight size={14} /></div></div>
          </div>

          <div className="grid-2" style={{ gap: 14 }}>
            <div>
              <div className="drawer-section"><h4>{t(L, 'أسبوع العمل', 'Rythme hebdomadaire')}</h4><BarList items={weekdayBars} suffix="" /></div>
              <div className="drawer-section"><h4>{t(L, 'الدوافع الرئيسية', 'Motifs principaux')}</h4>
                {motifHours.map(([m, h], i) => (
                  <div key={m} className="color-tile" style={{ padding: '9px 11px', minHeight: 0, marginBottom: 6, background: ['var(--blue-soft)', 'var(--teal-soft)', 'var(--yellow-soft)'][i], color: 'var(--ink)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700 }}><span>{m}</span><span className="mono">{fmtHours(h)} h</span></div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="drawer-section"><h4>{t(L, 'البصمة الزمنية', 'Empreinte Temps')}</h4>
                <div className="drawer-hero" style={{ padding: 10 }}><RadarChart axes={emp.dna.axes} size={190} lang={L} /></div>
              </div>
            </div>
          </div>

          <div className="info-panel">
            <h4 style={{ margin: '0 0 6px', fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--muted)' }}>{t(L, 'معلومات تفصيلية', 'Informations détaillées')}</h4>
            <div className="info-row"><span><MapPin size={13} /> {t(L, 'الموقع', 'Site')}</span><strong>A6- Magasin</strong></div>
            <div className="info-row"><span><UserCheck size={13} /> {t(L, 'اللائحة', 'Effectif')}</span><strong>{emp.employee?.inRoster ? `#${emp.employee.rosterOrder}` : t(L, 'غير مدرج', 'Hors liste')}</strong></div>
            <div className="info-row"><span><Clock3 size={13} /> {t(L, 'الدافع الأعلى', 'Motif principal')}</span><strong>{emp.topMotif}</strong></div>
            <div className="info-row"><span><CalendarDays size={13} /> {t(L, 'النشاط حسب الدورة', 'Activité par cycle')}</span><MiniSpark values={[...emp.cycleHours.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1])} /></div>
          </div>

          <div className="grid-2" style={{ gap: 14 }}>
            <div className="drawer-section">
              <h4>{t(L, 'آخر الساعات', 'Dernières heures')}</h4>
              <div className="log-list">
                {sessions.slice(0, 7).map(r => (
                  <div key={r.uid} className="log-row">
                    <span className="mono">{r.date}</span>
                    <span className="mono">{fmtMin(r.startMin)}–{fmtMin(r.endMin)}</span>
                    <span className="log-nature">{r.nature || '—'}</span>
                    <strong className="mono">{fmtHours(r.hours)} h</strong>
                  </div>
                ))}
              </div>
            </div>
            <div className="drawer-section">
              <h4>{t(L, 'الغياب · الإجازات', 'Absences · Congés')}</h4>
              {att.length ? <div className="log-list">
                {att.slice(0, 7).map(r => (
                  <div key={r.uid} className="log-row">
                    <span className={`type-tag ${r.type}`}>{r.type === 'leave' ? t(L, 'إجازة', 'Congé') : r.type === 'trip' ? t(L, 'تنقل', 'Déplacement') : t(L, 'غياب', 'Absence')}</span>
                    <span className="mono">{r.leaveFrom || r.unpaidAbsenceFrom || r.tripFrom || '—'}</span>
                    <span className="log-nature">{r.motif || '—'}</span>
                    <strong className="mono">{r.days} {t(L, 'يوم', 'j')}</strong>
                  </div>
                ))}
              </div> : <Empty>{t(L, 'لا تسجيلات', 'Aucune saisie')}</Empty>}
            </div>
          </div>

          <div className="drawer-section">
            <h4><NotebookPen size={13} /> {t(L, 'ملاحظة المشرف', 'Note du responsable')}</h4>
            <textarea className="note-area" value={note} onChange={e => setNotes(emp.name, e.target.value)}
              placeholder={t(L, 'أضف ملاحظة محفوظة محلياً…', 'Ajouter une note locale…')} />
          </div>
        </div>
      </div>
    </div>
  )
}
