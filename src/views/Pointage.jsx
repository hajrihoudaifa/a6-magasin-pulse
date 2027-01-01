import React, { useMemo, useState } from 'react'
import {
  CalendarCheck2, Plus, Trash2, Download, CheckCircle2, AlertTriangle, Info,
  ShieldCheck, Users, Clock3, Table2, Search
} from 'lucide-react'
import { Card, SectionTitle, Badge, Empty } from '../lib/ui'
import { WORK_SCHEDULE, DAYS_FR, weekdayOf, fmtDateFr, toMin, fmtMin } from '../lib/rules'
import { holidayOf } from '../lib/holidays'
import { cycleOf, fmtHours } from '../lib/engine'
import {
  STATUTS, plannedHours, computePointageRow, pointageSynthesis, exportPointageWorkbook
} from '../lib/pointage'

const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Pointage({ ds, state, settings = {}, setPointage }) {
  const rows = state.pointage || []
  const employees = useMemo(() => [...new Set(ds.employees.map(e => e.name))].sort((a, b) => a.localeCompare(b, 'fr')), [ds.employees])
  const matriculeOf = useMemo(() => {
    const m = new Map()
    ds.employees.forEach(e => m.set(e.name, e.matricule || e.rosterOrder || ''))
    return m
  }, [ds.employees])

  const [date, setDate] = useState(todayIso)
  const [salarie, setSalarie] = useState('')
  const [statut, setStatut] = useState('Présent')
  const [arrivee, setArrivee] = useState('09:00')
  const [depart, setDepart] = useState('18:00')
  const [pause, setPause] = useState(90)
  const [prevu, setPrevu] = useState(7.5)
  const [observations, setObservations] = useState('')
  const [valide, setValide] = useState(false)
  const [filterMode, setFilterMode] = useState('month')
  const [filterKey, setFilterKey] = useState(todayIso().slice(0, 7))
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')

  const wkd = weekdayOf(date)
  const holiday = holidayOf(date, settings)
  const cycle = cycleOf(date)

  const applyDate = iso => {
    setDate(iso)
    const w = weekdayOf(iso)
    const h = holidayOf(iso, settings)
    const slots = WORK_SCHEDULE[w]?.slots || []
    const start = slots[0]?.[0] || ''
    const end = slots[slots.length - 1]?.[1] || ''
    const ph = plannedHours(w)
    const gross = (start && end) ? (((toMin(end) - toMin(start)) % 1440 + 1440) % 1440) / 60 : 0
    setArrivee(start)
    setDepart(end)
    setPause(Math.max(0, Math.round((gross - ph) * 60)))
    setPrevu(ph)
    setStatut(h ? 'Férié' : (w === 0 ? 'Repos' : 'Présent'))
  }

  const draft = computePointageRow({
    matricule: matriculeOf.get(salarie) || '', salarie, date, statut,
    arrivee, depart, pause, prevu, observations, valide: valide ? 'Validé' : 'À valider'
  }, settings)

  const computed = useMemo(() => rows.map(r => computePointageRow(r, settings)), [rows, settings])

  const periodRows = useMemo(() => computed.filter(r => {
    if (filterMode === 'month') return r.mois === filterKey
    if (filterMode === 'cycle') return r.cycle === filterKey
    return true
  }), [computed, filterMode, filterKey])

  const shown = useMemo(() => periodRows.filter(r =>
    !q.trim() || (r.salarie || '').toLowerCase().includes(q.trim().toLowerCase()) ||
    (r.controle || '').toLowerCase().includes(q.trim().toLowerCase())
  ).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.salarie || '').localeCompare(b.salarie || '', 'fr')), [periodRows, q])

  const synthesis = useMemo(() => pointageSynthesis(computed, ds.employees,
    filterMode === 'month' ? { month: filterKey } : { cycleKey: filterKey }), [computed, ds.employees, filterMode, filterKey])

  const add = () => {
    setMsg('')
    if (!salarie) { setMsg('Sélectionnez un collaborateur.'); return }
    if (!date) { setMsg('Sélectionnez une date.'); return }
    const entry = {
      id: `PT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      matricule: matriculeOf.get(salarie) || '', salarie, date, statut,
      arrivee: statut === 'Présent' ? arrivee : '',
      depart: statut === 'Présent' ? depart : '',
      pause: statut === 'Présent' ? pause : null,
      prevu: statut === 'Présent' || statut === 'Absence' ? prevu : null,
      observations, valide: valide ? 'Validé' : 'À valider'
    }
    setPointage(prev => [...prev, entry])
    setObservations('')
  }

  const toggleValid = id => setPointage(prev => prev.map(r =>
    r.id === id ? { ...r, valide: r.valide === 'Validé' ? 'À valider' : 'Validé' } : r))
  const remove = id => setPointage(prev => prev.filter(r => r.id !== id))

  const monthsOptions = [...new Set(computed.map(r => r.mois).filter(Boolean))].sort().reverse()
  const cycleOptions = [...new Set(computed.map(r => r.cycle).filter(Boolean))].sort()
  const anomalyCount = periodRows.filter(r => ['Pointage incomplet', 'Pause manquante', 'Pause excessive', 'Prévu manquant', 'Ligne incomplète', 'Écart à vérifier', 'Absence à vérifier'].includes(r.controle)).length

  return (
    <div className="view-stack">
      <SectionTitle fr="Pointage & Synthèse · DÉPÔT A6"
        hint="Modèle de pointage conforme au référentiel MINTHR : durées, écarts, contrôle automatique et validation manager." />

      <div className="note-card">
        <AlertTriangle size={15} />
        <span><strong>Écart ≠ heures supplémentaires · Absence ≠ retenue.</strong> Cet outil calcule les durées réalisées et les écarts, puis soumet chaque ligne au contrôle automatique et à la validation du responsible. Les majorations et déductions relèvent de la paie après validation (Code du travail marocain, art. 184 et 196–202).</span>
      </div>

      <div className="mini-grid">
        <Card className="mini-stat"><CalendarCheck2 size={16} className="t-teal" /><strong>{synthesis.totalJours}</strong><span>Jours pointés</span></Card>
        <Card className="mini-stat"><Clock3 size={16} className="t-blue" /><strong>{fmtHours(synthesis.totalRealise)} h</strong><span>Réalisé</span></Card>
        <Card className="mini-stat"><AlertTriangle size={16} className="t-amber" /><strong>{anomalyCount}</strong><span>Contrôles à traiter</span></Card>
        <Card className="mini-stat"><ShieldCheck size={16} className="t-violet" /><strong>{synthesis.totalValides}</strong><span>Lignes validées</span></Card>
      </div>

      <div className="two-col">
        <Card className="pad">
          <h3 className="panel-h"><Plus size={17} /> Nouvelle ligne de pointage</h3>
          <div className="form-grid">
            <label className="field"><span>Collaborateur (effectif actif)</span>
              <select value={salarie} onChange={e => setSalarie(e.target.value)}>
                <option value="">— Choisir un nom —</option>
                {employees.map(n => <option key={n} value={n}>{matriculeOf.get(n) ? `${matriculeOf.get(n)} · ` : ''}{n}</option>)}
              </select>
            </label>
            <label className="field"><span>Date</span>
              <input type="date" value={date} onChange={e => applyDate(e.target.value)} />
            </label>
            <label className="field"><span>Statut</span>
              <select value={statut} onChange={e => setStatut(e.target.value)}>
                {STATUTS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="field"><span>Arrivée</span>
              <input type="time" value={arrivee} disabled={statut !== 'Présent'} onChange={e => setArrivee(e.target.value)} />
            </label>
            <label className="field"><span>Départ (night shift : lendemain)</span>
              <input type="time" value={depart} disabled={statut !== 'Présent'} onChange={e => setDepart(e.target.value)} />
            </label>
            <label className="field"><span>Pause (min)</span>
              <input type="number" min="0" value={pause ?? ''} disabled={statut !== 'Présent'} onChange={e => setPause(e.target.value === '' ? null : Number(e.target.value))} />
            </label>
            <label className="field"><span>Prévu (h · décimal)</span>
              <input type="number" step="0.25" min="0" value={prevu ?? ''} onChange={e => setPrevu(e.target.value === '' ? null : Number(e.target.value))} />
            </label>
            <label className="field"><span>Observations</span>
              <input value={observations} onChange={e => setObservations(e.target.value)} placeholder="Ex. : Retard, sortie non enregistrée…" />
            </label>
          </div>
          <div className="rule-messages">
            {holiday && <div className="rule-msg info"><Info size={14} /> Jour férié payé : {holiday.name} — statut « Férié » proposé automatiquement.</div>}
            <span className="muted">{DAYS_FR[wkd]} · Horaires DÉPÔT A6 : {WORK_SCHEDULE[wkd]?.label} · Prévu {plannedHours(wkd)} h · Cycle {cycle?.label || '—'}</span>
          </div>
          <div className="pointage-preview">
            <div><span>Réalisé</span><strong>{draft.realise != null ? `${fmtHours(draft.realise)} h` : '—'}</strong></div>
            <div><span>Écart</span><strong className={draft.ecart > 0 ? 't-teal' : draft.ecart < 0 ? 't-amber' : ''}>{draft.ecart != null ? `${draft.ecart > 0 ? '+' : ''}${fmtHours(draft.ecart)} h` : '—'}</strong></div>
            <div><span>Contrôle</span><Badge tone={draft.controle === 'Conforme' || draft.controle === 'Statut renseigné' ? 'teal' : 'amber'}>{draft.controle || '—'}</Badge></div>
          </div>
          <label className="switch-inline"><input type="checkbox" checked={valide} onChange={e => setValide(e.target.checked)} /> <span>Validation manager : Validé</span></label>
          <button className="btn primary" onClick={add}><Plus size={15} /> Ajouter la ligne</button>
          {msg && <div className="inline-ok"><CheckCircle2 size={15} /> {msg}</div>}
        </Card>

        <Card className="pad">
          <h3 className="panel-h"><Table2 size={17} /> Synthèse par collaborateur</h3>
          <p className="muted">Agrégation des lignes de pointage sur la période sélectionnée (Prévu = Présent + Absence).</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Salarié</th><th>Présents</th><th>Absences</th><th>Prévu</th><th>Réalisé</th><th>Écart</th><th>Anom.</th><th>Valid.</th></tr></thead>
              <tbody>{synthesis.rows.map(t => <tr key={t.name}>
                <td><strong>{t.name}</strong></td>
                <td>{t.jours}</td><td>{t.absences}</td>
                <td>{fmtHours(t.prevu)}</td><td>{fmtHours(t.realise)}</td>
                <td>{t.ecart > 0 ? '+' : ''}{fmtHours(t.ecart)}</td>
                <td>{t.anomalies > 0 ? <Badge tone="amber">{t.anomalies}</Badge> : '0'}</td>
                <td>{t.valides}/{t.lignes}</td>
              </tr>)}</tbody>
            </table>
            {!synthesis.rows.length && <Empty>Aucune ligne de pointage pour cette période. Ajoutez une ligne à gauche pour démarrer.</Empty>}
          </div>
        </Card>
      </div>

      <Card className="pad">
        <div className="created-head">
          <h3 className="panel-h"><CalendarCheck2 size={17} /> Registre du pointage ({periodRows.length})</h3>
          <div className="row-gap">
            <div className="seg-tabs">
              <button className={filterMode === 'month' ? 'on' : ''} onClick={() => { setFilterMode('month'); setFilterKey(todayIso().slice(0, 7)) }}>Mois</button>
              <button className={filterMode === 'cycle' ? 'on' : ''} onClick={() => { setFilterMode('cycle'); setFilterKey(cycleOptions[0] || cycle?.key || '') }}>Cycle 23→22</button>
              <button className={filterMode === 'all' ? 'on' : ''} onClick={() => setFilterMode('all')}>Tout</button>
            </div>
            {filterMode === 'month' && <select className="select" value={filterKey} onChange={e => setFilterKey(e.target.value)}>
              {[...new Set([todayIso().slice(0, 7), ...monthsOptions])].sort().reverse().map(m => <option key={m} value={m}>{m}</option>)}
            </select>}
            {filterMode === 'cycle' && <select className="select" value={filterKey} onChange={e => setFilterKey(e.target.value)}>
              {cycleOptions.map(c => <option key={c} value={c}>{c}</option>)}
            </select>}
            <div className="search-field"><Search size={15} />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Filtrer…" />
            </div>
            <button className="btn small" onClick={() => exportPointageWorkbook(periodRows, ds.employees)}><Download size={14} /> Export Excel MINTHR</button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr>
              <th>Matricule</th><th>Salarié</th><th>Date</th><th>Statut</th>
              <th>Arrivée</th><th>Départ</th><th>Pause</th><th>Prévu</th>
              <th>Réalisé</th><th>Écart</th><th>Contrôle automatique</th><th>Validation</th><th>Actions</th>
            </tr></thead>
            <tbody>{shown.map(r => <tr key={r.id}>
              <td className="mono muted">{r.matricule}</td>
              <td><strong>{r.salarie}</strong></td>
              <td className="mono">{fmtDateFr(r.date)}</td>
              <td><Badge tone={r.statut === 'Présent' ? 'blue' : r.statut === 'Férié' ? 'violet' : 'amber'}>{r.statut}</Badge></td>
              <td className="mono">{r.arrivee || '—'}</td>
              <td className="mono">{r.depart || '—'}</td>
              <td className="mono">{r.pause != null ? `${r.pause} min` : '—'}</td>
              <td className="mono">{r.prevu != null ? fmtHours(r.prevu) : '—'}</td>
              <td className="mono strong">{r.realise != null ? fmtHours(r.realise) : '—'}</td>
              <td className="mono">{r.ecart != null ? `${r.ecart > 0 ? '+' : ''}${fmtHours(r.ecart)}` : '—'}</td>
              <td><Badge tone={r.controle === 'Conforme' || r.controle === 'Statut renseigné' ? 'teal' : 'amber'}>{r.controle}</Badge></td>
              <td><button className="btn ghost tiny" onClick={() => toggleValid(r.id)}>
                {r.valide ? <><ShieldCheck size={12} /> Validé</> : 'À valider'}
              </button></td>
              <td><button className="icon-btn tiny danger" title="Supprimer" onClick={() => remove(r.id)}><Trash2 size={14} /></button></td>
            </tr>)}</tbody>
          </table>
          {!shown.length && <Empty>Aucune ligne affichée.</Empty>}
        </div>
      </Card>
    </div>
  )
}
