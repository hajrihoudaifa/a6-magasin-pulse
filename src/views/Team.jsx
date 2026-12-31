import React, { useMemo, useState } from 'react'
import { Search, UserCheck, UserX, X, Clock3, CalendarDays, MapPin, BatteryCharging, NotebookPen, Mail, Phone, Plus, SquarePen, CalendarClock, ArrowUpRight } from 'lucide-react'
import { RadarChart, MiniSpark, BarList } from '../components/Charts'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { fmtHours, DAYS_FR, fmtMin } from '../lib/engine'

const ARCHETONES = [
  ['backbone', 'Colonne vertébrale', 'teal'],
  ['clutch', 'Pompier des urgences', 'amber'],
  ['night', 'Noctambule', 'violet'],
  ['multi', 'Polyvalent', 'blue'],
  ['steady', 'Régulier', 'green'],
  ['reserve', 'Réserve', 'slate']
]

export function archetypeBadge(a) {
  const item = ARCHETONES.find(x => x[0] === a.archetype) || ARCHETONES[5]
  return <Badge tone={item[2]} dot>{item[1]}</Badge>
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
      <SectionTitle fr="Effectif · Équipe"
        hint={`${ds.employees.length} personnes · ${ds.rosterCount} dans l’Effectif · ${ds.outsideCount} hors liste`} />

      <Card className="pad toolbar">
        <div className="search-field"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={'Rechercher un collaborateur…'} /></div>
        <div className="pill-group">
          {[['all', 'Tous'], ['roster', 'Effectif'], ['outside', 'Hors liste'], ['active', 'Actifs'], ['fatigue', 'Fatigue élevée']].map(([k, label]) => (
            <button key={k} className={`pill ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
        <select className="select" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="hours">{'Tri : Heures'}</option>
          <option value="fatigue">{'Tri : Fatigue'}</option>
          <option value="absence">{'Tri : Absences'}</option>
          <option value="score">{'Tri : Empreinte'}</option>
          <option value="name">{'Tri : Nom'}</option>
        </select>
      </Card>

      <Card className="table-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th><th>{'Collaborateur'}</th><th>{'Empreinte'}</th>
                <th>{'Heures'}</th><th>{'Séances'}</th>
                <th>{'Moy. séance'}</th><th>{'Abs/Congé'}</th>
                <th>{'Fatigue'}</th><th>{'Activité'}</th>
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
                          ? `Effectif #${e.employee.rosterOrder}`
                          : <span className="warn-text">{'Hors Effectif'}</span>}</small>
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
          {!rows.length && <Empty>{'Aucun résultat'}</Empty>}
        </div>
      </Card>
    </div>
  )
}

export function EmployeeDrawer({ emp, ds, lang, onClose, notes, setNotes }) {
  const L = lang
  if (!emp) return null
  const days = DAYS_FR}
