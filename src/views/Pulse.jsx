import React, { useState } from 'react'
import { Radio, Clock4, LogIn, LogOut, Users, Search, Trash2, Crosshair } from 'lucide-react'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { Heatmap } from '../components/Charts'
import { fmtMin, fmtHours } from '../lib/engine'

export default function Pulse({ ds, lang, livePunches, setLivePunches, now, setSelected }) {
  const L = lang
  const [date, setDate] = useState(now.toISOString().slice(0, 10))
  const [minute, setMinute] = useState(now.getHours() * 60 + now.getMinutes())
  const [q, setQ] = useState('')

  const expected = ds.pulse.expectedAt(date, minute)
  const activePunches = livePunches.filter(p => !p.out)
  const activeNames = new Set(activePunches.map(p => p.name))
  const combined = [...new Set([...expected, ...activeNames])]
  const candidates = ds.employees.filter(e => e.name.toLowerCase().includes(q.trim().toLowerCase()))

  const checkIn = (name) => {
    setLivePunches([{ id: `${Date.now()}-${Math.random()}`, name, date: now.toISOString().slice(0, 10), in: Date.now(), out: null }, ...livePunches])
  }
  const checkOut = (id) => {
    setLivePunches(livePunches.map(p => p.id === id ? { ...p, out: Date.now() } : p))
  }

  return (
    <div className="view">
      <SectionTitle fr="Pulse du site en direct"
        hint={'Présence estimée d’après les habitudes + pointages saisis par le responsable'}
        right={<Badge tone="teal" dot><Radio size={12} /> {'En direct'}</Badge>} />

      <Card className="pad pulse-control">
        <div className="pulse-time">
          <div className="pulse-clock">{fmtMin(minute)}</div>
          <input type="range" min="0" max="1439" value={minute} onChange={e => setMinute(Number(e.target.value))} className="range full" />
          <div className="pulse-inputs">
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="input" />
            <button className="btn ghost small" onClick={() => {
              const d = new Date()
              setDate(d.toISOString().slice(0, 10))
              setMinute(d.getHours() * 60 + d.getMinutes())
            }}><Crosshair size={14} /> {'Maintenant'}</button>
          </div>
        </div>
        <div className="pulse-summary">
          <div className="big-num">{combined.length}</div>
          <div>
            <strong>{'Présents ou attendus'}</strong>
            <p>{`${expected.length} selon l’historique · ${activePunches.length} pointages actifs`}</p>
          </div>
        </div>
      </Card>

      <div className="grid-2">
        <Card className="pad">
          <SectionTitle fr="Mur de présence"
            right={<Badge tone="blue">{combined.length} {'pers.'}</Badge>} />
          {combined.length ? <div className="presence-grid">
            {combined.map(n => {
              const e = ds.employees.find(x => x.name === n)
              const punched = activeNames.has(n)
              return (
                <button key={n} className={`presence-chip ${punched ? 'punched' : ''}`} onClick={() => setSelected(n)}>
                  <span className="pulse-avatar">{n.split(' ').slice(-2).map(x => x[0]).join('').toUpperCase()}</span>
                  <span><strong>{n}</strong><small>{punched ? 'Pointé' : e?.dna.archetypeFr || ''}</small></span>
                  {punched && <i className="live-dot" />}
                </button>
              )
            })}
          </div> : <Empty>{'Aucune activité attendue à cette heure'}</Empty>}
        </Card>

        <Card className="pad">
          <SectionTitle fr="Pointage rapide"
            hint={'Enregistré localement et intégré au pulse'} />
          <div className="search-field"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={'Choisir un collaborateur…'} /></div>
          <div className="quick-list">
            {candidates.slice(0, 6).map(e => {
              const active = activePunches.find(p => p.name === e.name)
              return (
                <div key={e.name} className="quick-row">
                  <span>{e.name}</span>
                  {active
                    ? <button className="btn ghost small" onClick={() => checkOut(active.id)}><LogOut size={13} /> {'Sortie'}</button>
                    : <button className="btn small" onClick={() => checkIn(e.name)}><LogIn size={13} /> {'Entrée'}</button>}
                </div>
              )
            })}
          </div>
          {livePunches.length > 0 && (
            <div className="punch-log">
              <h4>{'Journal des pointages'}</h4>
              {livePunches.slice(0, 8).map(p => (
                <div key={p.id} className="log-row">
                  <span>{p.name}</span>
                  <span className="mono">{new Date(p.in).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} → {p.out ? new Date(p.out).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '…'}</span>
                  <span className="mono">{fmtHours(p.out ? (p.out - p.in) / 3600000 : (now.getTime() - p.in) / 3600000)} h</span>
                  <button className="icon-btn tiny" onClick={() => setLivePunches(livePunches.filter(x => x.id !== p.id))}><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="pad">
        <SectionTitle fr="Carte de densité · Jour × Heure"
          hint={'Dérivée des horaires réels de toutes les séances'} />
        <Heatmap grid={ds.heatmap} />
      </Card>
    </div>
  )
}
