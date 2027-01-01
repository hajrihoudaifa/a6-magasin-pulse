import React, { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays, Clock3, Users, Sparkles, CheckCircle2, Plus, Trash2, Wand2,
  AlertCircle, Info, ChevronDown, Search, Printer, Copy, X, Zap
} from 'lucide-react'
import { Card, SectionTitle, Badge, Empty } from '../lib/ui'
import { fmtHours, cycleOf } from '../lib/engine'
import {
  DAYS_FR, DAYS_SHORT, MONTHS_FR, WORK_SCHEDULE, overtimeRule, durationHours,
  validateEntry, isoOf, weekdayOf, shiftDays, fmtDateFr, employeeSuggestions
} from '../lib/rules'
import { holidayOf, holidaysOfYear, holidayOvertimeRule } from '../lib/holidays'

const todayIso = () => {
  const d = new Date()
  return isoOf(d.getFullYear(), d.getMonth(), d.getDate())
}

export default function Saisie({ state, ds, settings = {}, onSaveOvertime, onDeleteOvertime, onSaveAttendance, go }) {
  const [mode, setMode] = useState('ot')
  const [date, setDate] = useState(todayIso)
  const [du, setDu] = useState('18:30')
  const [a, setA] = useState('')
  const [manualStart, setManualStart] = useState(false)
  const [employee, setEmployee] = useState('')
  const [batch, setBatch] = useState(false)
  const [selected, setSelected] = useState([])
  const [empSearch, setEmpSearch] = useState('')
  const [empOpen, setEmpOpen] = useState(false)
  const [motif, setMotif] = useState('')
  const [nature, setNature] = useState('')
  const [autoHint, setAutoHint] = useState('')
  const [presenceType, setPresenceType] = useState('absence')
  const [toDate, setToDate] = useState('')
  const [pFrom, setPFrom] = useState('')
  const [pTo, setPTo] = useState('')
  const [pMotif, setPMotif] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const names = useMemo(() => [...new Set(ds.employees.map(e => e.name))].sort((x, y) => x.localeCompare(y, 'fr')), [ds.employees])
  const [y, m, d] = date.split('-').map(Number)
  const weekday = weekdayOf(date)
  const holiday = holidayOf(date, settings)
  const rule = holiday ? holidayOvertimeRule(holiday) : overtimeRule(weekday)
  const sched = WORK_SCHEDULE[weekday]
  const cycle = cycleOf(date)
  const duration = durationHours(du, a)
  const messages = validateEntry(weekday, du, a, holiday)
  const yearHolidays = holidaysOfYear(y, settings)
  const hasError = messages.some(x => x.level === 'error')

  const allMotifs = useMemo(() => [...new Set(state.overtime.map(r => r.motif).filter(Boolean))].sort((x, z) => x.localeCompare(z, 'fr')), [state.overtime])
  const allNatures = useMemo(() => [...new Set(state.overtime.map(r => r.nature).filter(Boolean))].sort((x, z) => x.localeCompare(z, 'fr')), [state.overtime])
  const sugg = useMemo(() => employeeSuggestions(employee, state.overtime), [employee, state.overtime])
  const targets = batch ? selected : (employee ? [employee] : [])

  // Auto-remplissage du début selon le jour de la semaine
  useEffect(() => {
    if (!manualStart) setDu(rule.start)
    if (!toDate) setToDate(date)
  }, [date, rule.start, manualStart])

  // Suggestions automatiques dès qu'un collaborateur est choisi
  const pickEmployee = (name, applySuggestions = true) => {
    setEmployee(name)
    setEmpOpen(false); setEmpSearch('')
    setAutoHint('')
    if (!applySuggestions) return
    const s = employeeSuggestions(name, state.overtime)
    if (s.pairs.length) {
      const best = s.pairs[0]
      setMotif(best.motif)
      setNature(best.nature)
      setAutoHint(`Motif et nature proposés automatiquement d’après ${s.count} saisie(s) pour ${name} — modifiables`)
    }
  }

  const applyPair = p => {
    setMotif(p.motif); setNature(p.nature)
    if (p.du && toMinSafe(p.du) >= toMinSafe(rule.start)) { setDu(p.du); setManualStart(true) }
    if (p.a) setA(p.a)
    setAutoHint('Suggestion issue de l’historique — vérifiez puis enregistrez')
  }

  const saveOT = () => {
    setErr(''); setMsg('')
    if (!targets.length) { setErr('Sélectionnez au moins un collaborateur.'); return }
    if (hasError) { setErr(messages.find(x => x.level === 'error').text); return }
    if (!motif.trim()) { setErr('Saisissez ou choisissez un motif.'); return }
    const rows = targets.map(name => ({
      sourceSheet: 'Saisie A6',
      sourceRow: `NEW-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      statut: 'Confirmées',
      date,
      employeeName: name,
      motif: motif.trim(),
      nature: nature.trim(),
      du,
      a,
      dureeHours: duration,
      flag: null,
      createdBy: 'Saisie application'
    }))
    onSaveOvertime(rows)
    setMsg(`${rows.length} saisie(s) enregistrée(s) · ${fmtHours(duration)} h chacune · ${fmtDateFr(date)}`)
    setA('')
  }

  const savePresence = () => {
    setErr(''); setMsg('')
    if (!targets.length) { setErr('Sélectionnez au moins un collaborateur.'); return }
    const rows = targets.map(name => ({
      year: String(y),
      cycleLabel: cycle ? `(du ${cycle.label})` : null,
      cycleStart: cycle?.start || null,
      cycleEnd: cycle?.end || null,
      employeeName: name,
      unpaidAbsenceFrom: presenceType === 'absence' ? date : null,
      unpaidAbsenceTo: presenceType === 'absence' ? (toDate || date) : null,
      unpaidTimeFrom: presenceType === 'absence' ? (pFrom || null) : null,
      unpaidTimeTo: presenceType === 'absence' ? (pTo || null) : null,
      leaveFrom: presenceType === 'leave' ? date : null,
      leaveTo: presenceType === 'leave' ? (toDate || date) : null,
      tripFrom: presenceType === 'trip' ? date : null,
      tripTo: presenceType === 'trip' ? (toDate || date) : null,
      tripTimeFrom: presenceType === 'trip' ? (pFrom || null) : null,
      tripTimeTo: presenceType === 'trip' ? (pTo || null) : null,
      motif: pMotif.trim() || null,
      sourceRow: `NEW-AT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }))
    onSaveAttendance(rows)
    setMsg(`${rows.length} enregistrement(s) de présence pour le ${fmtDateFr(date)}`)
    setPMotif('')
  }

  const recent = useMemo(() => state.overtime
    .filter(r => String(r.sourceSheet || '').startsWith('Saisie A6'))
    .slice(-10).reverse(), [state.overtime])

  const filteredNames = names.filter(n => n.toLowerCase().includes(empSearch.toLowerCase()))

  return (
    <div className="view-stack">
      <SectionTitle fr="Saisie assistée · DÉPÔT A6"
        hint="La date, le collaborateur, le motif et l’heure de début sont proposés automatiquement ; chaque champ reste modifiable." />

      <div className="saisie-tabs">
        <button className={mode === 'ot' ? 'on' : ''} onClick={() => setMode('ot')}><Clock3 size={16} /> Heures supplémentaires</button>
        <button className={mode === 'presence' ? 'on' : ''} onClick={() => setMode('presence')}><CalendarDays size={16} /> Absence · Congé · Déplacement</button>
      </div>

      <div className="saisie-grid">
        <div className="saisie-main">
          <Card className="pad">
            <div className="saisie-step"><span>1</span><h3>Date de l’événement</h3></div>
            <div className="date-selectors">
              <label className="field"><span>Jour</span>
                <select value={d} onChange={e => setDate(isoOf(y, m, Number(e.target.value)))}>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map(i => <option key={i} value={i}>{String(i).padStart(2, '0')}</option>)}
                </select>
              </label>
              <label className="field"><span>Mois</span>
                <select value={m} onChange={e => setDate(isoOf(y, Number(e.target.value), Math.min(d, new Date(y, Number(e.target.value) + 1, 0).getDate())))}>
                  {MONTHS_FR.map((mo, i) => <option key={mo} value={i}>{mo}</option>)}
                </select>
              </label>
              <label className="field"><span>Année</span>
                <select value={y} onChange={e => setDate(isoOf(Number(e.target.value), m, Math.min(d, new Date(Number(e.target.value), m + 1, 0).getDate())))}>
                  {[2025, 2026, 2027, 2028].map(yr => <option key={yr} value={yr}>{yr}</option>)}
                </select>
              </label>
            </div>
            <div className="quick-dates">
              <button className="chip-btn" onClick={() => setDate(todayIso())}>Aujourd’hui</button>
              <button className="chip-btn" onClick={() => setDate(shiftDays(todayIso(), 1))}>Demain</button>
              <button className="chip-btn" onClick={() => setDate(shiftDays(todayIso(), -1))}>Hier</button>
              <Badge tone="blue">{DAYS_FR[weekday]} · {fmtDateFr(date)}</Badge>
              {cycle && <Badge tone="teal">Cycle {cycle.label}</Badge>}
              {holiday && <Badge tone="violet">Férié · {holiday.name}</Badge>}
            </div>
            {yearHolidays.length > 0 && (
              <div className="holiday-quick">
                <span className="holiday-quick-title">Jours fériés {y} (secteur privé)</span>
                <div className="chip-row">
                  {yearHolidays.map((h, i) => (
                    <button key={`${h.date}-${i}`} className={`chip-btn ${date === h.date ? 'on' : ''}`}
                      title={h.note} onClick={() => setDate(h.date)}>
                      {String(Number(h.date.slice(8))).padStart(2, '0')}/{h.date.slice(5, 7)} · {h.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card className="pad">
            <div className="saisie-step"><span>2</span><h3>Collaborateur concerné</h3>
              <label className="switch-inline"><input type="checkbox" checked={batch} onChange={e => setBatch(e.target.checked)} /> <span>Saisie groupée</span></label>
            </div>
            {!batch ? (
              <div className="combobox">
                <div className="search-field"><Search size={16} />
                  <input value={empOpen ? empSearch : employee}
                    onFocus={() => { setEmpOpen(true); setEmpSearch('') }}
                    onChange={e => { setEmpSearch(e.target.value); setEmpOpen(true) }}
                    placeholder="Rechercher un nom dans la liste A6…" />
                  <ChevronDown size={15} />
                </div>
                {empOpen && <div className="combo-list">
                  {filteredNames.map(n => <button key={n} onMouseDown={e => e.preventDefault()} onClick={() => pickEmployee(n)}>{n}</button>)}
                  {!filteredNames.length && <div className="combo-empty">Aucun nom trouvé</div>}
                </div>}
              </div>
            ) : (
              <div className="batch-picker">
                <div className="search-field"><Search size={16} />
                  <input value={empSearch} onChange={e => setEmpSearch(e.target.value)} placeholder="Filtrer les noms…" />
                </div>
                <div className="batch-list">
                  {filteredNames.map(n => <label key={n} className={`batch-item ${selected.includes(n) ? 'on' : ''}`}>
                    <input type="checkbox" checked={selected.includes(n)} onChange={e => {
                      setSelected(prev => e.target.checked ? [...prev, n] : prev.filter(x => x !== n))
                    }} />
                    <span>{n}</span>
                  </label>)}
                </div>
                <div className="batch-foot">
                  <span>{selected.length} sélectionné(s)</span>
                  <button className="btn ghost tiny" onClick={() => setSelected(filteredNames)}>Tout filtrer</button>
                  <button className="btn ghost tiny" onClick={() => setSelected([])}>Effacer</button>
                </div>
              </div>
            )}
            {autoHint && <div className="auto-hint"><Sparkles size={14} /> {autoHint}</div>}
          </Card>

          {mode === 'ot' ? (
            <Card className="pad">
              <div className="saisie-step"><span>3</span><h3>Motif, nature et horaires</h3></div>
              <div className="form-grid">
                <label className="field"><span>Motif <em>(proposé selon l’historique)</em></span>
                  <input list="motifs-list" value={motif} onChange={e => setMotif(e.target.value)} placeholder="Ex. : Préparation des commandes en retard" />
                  <datalist id="motifs-list">
                    {[...new Set([...sugg.motifs, ...allMotifs])].map(v => <option key={v} value={v} />)}
                  </datalist>
                </label>
                <label className="field"><span>Nature du travail <em>(modifiable)</em></span>
                  <input list="natures-list" value={nature} onChange={e => setNature(e.target.value)} placeholder="Ex. : PREPARATION, CARISTE, CONTROLE…" />
                  <datalist id="natures-list">
                    {[...new Set([...sugg.natures, ...allNatures])].map(v => <option key={v} value={v} />)}
                  </datalist>
                </label>
              </div>

              {sugg.pairs.length > 0 && !batch && (
                <div className="suggest-block">
                  <div className="suggest-title"><Wand2 size={14} /> Tâches habituelles de {employee}</div>
                  <div className="chip-row">
                    {sugg.pairs.map((p, i) => <button key={i} className="chip-btn" onClick={() => applyPair(p)}>
                      {p.nature || p.motif} <small>{p.motif}</small>
                    </button>)}
                  </div>
                </div>
              )}

              <div className="time-row">
                <label className="field"><span>De (début)</span>
                  <input type="time" value={du} onChange={e => { setDu(e.target.value); setManualStart(true) }} />
                </label>
                <label className="field"><span>À (fin)</span>
                  <input type="time" value={a} onChange={e => setA(e.target.value)} />
                </label>
                <div className="duration-box">
                  <span>Durée calculée</span>
                  <strong>{duration != null ? `${fmtHours(duration)} h` : '—'}</strong>
                </div>
              </div>
              <div className="rule-messages">
                {messages.map((x, i) => <div key={i} className={`rule-msg ${x.level}`}>
                  {x.level === 'error' ? <AlertCircle size={14} /> : <Info size={14} />} {x.text}
                </div>)}
              </div>
              {err && <div className="inline-err"><AlertCircle size={15} /> {err}</div>}
              {msg && <div className="inline-ok"><CheckCircle2 size={15} /> {msg}</div>}
              <div className="saisie-actions">
                <button className="btn primary" onClick={saveOT}><Plus size={16} /> Enregistrer {targets.length > 1 ? `${targets.length} saisies` : 'la saisie'}</button>
                <button className="btn ghost" onClick={() => go('fiches')}><Printer size={15} /> Fiche imprimable</button>
              </div>
            </Card>
          ) : (
            <Card className="pad">
              <div className="saisie-step"><span>3</span><h3>Type et précisions</h3></div>
              <div className="seg-tabs">
                {[['absence', 'Absence non payée'], ['leave', 'Congé'], ['trip', 'Déplacement']].map(([k, lbl]) =>
                  <button key={k} className={presenceType === k ? 'on' : ''} onClick={() => setPresenceType(k)}>{lbl}</button>)}
              </div>
              <div className="form-grid">
                <label className="field"><span>Du</span><input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
                <label className="field"><span>Au</span><input type="date" value={toDate} onChange={e => setToDate(e.target.value)} /></label>
                <label className="field"><span>Heure début (optionnel)</span><input type="time" value={pFrom} onChange={e => setPFrom(e.target.value)} /></label>
                <label className="field"><span>Heure fin (optionnel)</span><input type="time" value={pTo} onChange={e => setPTo(e.target.value)} /></label>
                <label className="field"><span>Motif</span><input value={pMotif} onChange={e => setPMotif(e.target.value)} placeholder="Ex. : MALADIE, 1J, DAB…" /></label>
              </div>
              {err && <div className="inline-err"><AlertCircle size={15} /> {err}</div>}
              {msg && <div className="inline-ok"><CheckCircle2 size={15} /> {msg}</div>}
              <div className="saisie-actions">
                <button className="btn primary" onClick={savePresence}><Plus size={16} /> Enregistrer la présence</button>
              </div>
            </Card>
          )}
        </div>

        <div className="saisie-side">
          <Card className="pad rules-card">
            <h3 className="panel-h"><Clock3 size={17} /> Règles applicables</h3>
            <div className="rule-highlight">
              <Zap size={15} />
              <div><strong>{rule.text}</strong><small>Heure de début proposée : {rule.start}</small></div>
            </div>
            <h4>Heures de travail</h4>
            <ul className="schedule-list">
              {[
                ['Lundi – Jeudi', '09:00–13:00 · 14:30–18:00'],
                ['Vendredi', '09:00–12:00 · 14:00–18:30'],
                ['Samedi', '08:30–13:00'],
                ['Dimanche', 'Repos']
              ].map(([k, v]) => <li key={k} className={DAYS_FR[weekday].startsWith(k.split(' ')[0]) ? 'today' : ''}>
                <span>{k}</span><strong>{v}</strong>
              </li>)}
            </ul>
            <h4>Seuils d’heures supplémentaires</h4>
            <ul className="schedule-list">
              <li><span>Lundi – Vendredi</span><strong>18:30 +</strong></li>
              <li><span>Samedi</span><strong>13:00 +</strong></li>
              <li><span>Dimanche</span><strong>09:00 + (journée)</strong></li>
              <li className={holiday ? 'today' : ''}><span>Jour férié payé</span><strong>09:00 + (journée)</strong></li>
            </ul>
            <div className="sched-today"><strong>Aujourd’hui ({DAYS_FR[weekday]})</strong> : {sched.label}</div>
          </Card>

          {holidaysOfYear(2027, settings).length > 0 && (
            <Card className="pad">
              <h3 className="panel-h"><CalendarDays size={17} /> Jours fériés 2027 · secteur privé</h3>
              <p className="muted">14 jours payés (hors 1er janvier et hors éventuel 2e jour d’Aïd). Les dates estimées sont ajustables dans <em>Données → Réglages fériés</em>.</p>
              <ul className="holiday-list">
                {holidaysOfYear(2027, settings).map((h, i) => (
                  <li key={`${h.date}-${i}`} className={date === h.date ? 'on' : ''}>
                    <button onClick={() => setDate(h.date)}>
                      <strong>{fmtDateFr(h.date)}</strong>
                      <span>{h.name}{h.estimated && <em> · estimée</em>}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="pad">
            <h3 className="panel-h"><Copy size={16} /> Dernières saisies</h3>
            {recent.length ? <div className="recent-list">{recent.map(r => <div key={r.sourceRow} className="recent-row">
              <div><strong>{r.employeeName}</strong><small>{fmtDateFr(r.date)} · {r.du}–{r.a} · {(r.dureeHours ?? 0).toFixed(1)} h</small>
                <small className="muted">{r.nature || r.motif}</small></div>
              <button className="icon-btn tiny danger" title="Supprimer" onClick={() => onDeleteOvertime(r.sourceRow)}><Trash2 size={14} /></button>
            </div>)}</div> : <Empty>Aucune saisie depuis le lancement. Vos nouvelles saisies apparaîtront ici.</Empty>}
          </Card>
        </div>
      </div>
    </div>
  )
}

function toMinSafe(s) {
  const [h, m] = (s || '').split(':').map(Number)
  return Number.isNaN(h) ? 0 : h * 60 + (m || 0)
}
