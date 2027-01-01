import React, { useMemo, useState } from 'react'
import {
  Wallet, Printer, Download, ShieldCheck, AlertTriangle, FileText, Archive,
  SlidersHorizontal, Sparkles, CheckCircle2, Trash2, Eye, Scale, Landmark
} from 'lucide-react'
import { Card, SectionTitle, Badge, Empty } from '../lib/ui'
import { computePayroll, exportPayrollWorkbook, PAIE_DEFAULTS, EMPTY_PROFILE } from '../lib/paie'
import BulletinDocument from '../components/BulletinDocument'

const n = v => Number(v || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function Paie({ ds, state, settings, setSettings, setPaieProfiles, bulletins, setBulletins, cycleKey }) {
  const [tab, setTab] = useState('register')
  const [selected, setSelected] = useState(null)
  const [msg, setMsg] = useState('')
  const profiles = state.paieProfiles || {}
  const payroll = useMemo(() => computePayroll({ ds, state, cycleKey, settings }), [ds, state, cycleKey, settings])
  const cfg = payroll.cfg
  const setCfg = patch => setSettings({ ...settings, paie: { ...cfg, ...patch } })
  const setProfile = (name, patch) => setPaieProfiles(prev => ({ ...prev, [name]: { ...EMPTY_PROFILE, ...(prev[name] || {}), ...patch } }))

  const archiveBulletin = row => {
    const b = { id: `BP-${Date.now()}`, createdAt: new Date().toISOString(), cycleKey, cfg, row }
    setBulletins(prev => [b, ...prev])
    setMsg(`Bulletin de ${row.name} archivé.`)
  }

  const applySmigAll = () => {
    setPaieProfiles(prev => {
      const next = { ...prev }
      payroll.rows.forEach(r => {
        next[r.name] = { ...EMPTY_PROFILE, ...(next[r.name] || {}), baseSalary: next[r.name]?.baseSalary || cfg.smigHourly * cfg.hourlyDivisor }
      })
      return next
    })
    setMsg('Salaire de base SMIG (17,92 × 191 = 3 422,72 MAD) appliqué aux salaires non renseignés.')
  }

  return (
    <div className="view-stack">
      <SectionTitle fr="Buan ttaj · Paie & conformité · DÉPÔT A6"
        hint="Moteur complet conforme au Code du travail marocain et à la loi de finances 2027 (n° 60-26)." />

      <div className="note-card legal-banner">
        <Scale size={15} />
        <span><strong>Référentiel légal actif :</strong> LF 2027 n°60-26 (BO 7568 bis) · IR exonéré jusqu’à 60 000 MAD/an · Frais professionnels 45 % (plafond 35 000 MAD/an) · CNSS 4,48 % salarié / 8,98 % patronal (plafond 6 000 MAD) · AMO 2,26 % / 4,11 % · Majorations art. 201 : +25 % / +50 % / +50 % / +100 % · Contingent {cfg.otQuota} h/an.</span>
      </div>

      <div className="mini-grid">
        <Card className="mini-stat"><Wallet size={16} className="t-teal" /><strong>{n(payroll.totals.net)}</strong><span>Net à payer (MAD)</span></Card>
        <Card className="mini-stat"><Landmark size={16} className="t-blue" /><strong>{n(payroll.totals.gross)}</strong><span>Brut total (MAD)</span></Card>
        <Card className="mini-stat"><Sparkles size={16} className="t-violet" /><strong>{n(payroll.totals.otAmount)}</strong><span>Montant HS ({n(payroll.totals.otHours)} h)</span></Card>
        <Card className="mini-stat"><ShieldCheck size={16} className="t-amber" /><strong>{n(payroll.totals.employerCost)}</strong><span>Coût employeur (MAD)</span></Card>
      </div>

      <div className="paie-toolbar">
        <div className="seg-tabs">
          <button className={tab === 'register' ? 'on' : ''} onClick={() => setTab('register')}>Registre de paie</button>
          <button className={tab === 'profiles' ? 'on' : ''} onClick={() => setTab('profiles')}>Salaires &amp; paramètres</button>
          <button className={tab === 'archives' ? 'on' : ''} onClick={() => setTab('archives')}>Bulletins archivés ({bulletins.length})</button>
        </div>
        <div className="row-gap">
          <label className="field inline-field"><span>Barème IR</span>
            <select value={cfg.year} onChange={e => setCfg({ year: Number(e.target.value), familyDeduction: Number(e.target.value) >= 2027 ? 700 : 600 })}>
              <option value={2027}>2027 (LF 60-26)</option>
              <option value={2026}>2026</option>
            </select>
          </label>
          <label className="field inline-field"><span>Contingent HS/an</span>
            <select value={cfg.otQuota} onChange={e => setCfg({ otQuota: Number(e.target.value) })}>
              <option value={80}>80 h</option>
              <option value={100}>100 h (accord)</option>
            </select>
          </label>
          <button className="btn small" onClick={() => exportPayrollWorkbook(payroll)}><Download size={14} /> Excel Buan ttaj</button>
        </div>
      </div>

      {msg && <div className="inline-ok"><CheckCircle2 size={15} /> {msg}</div>}

      {tab === 'register' && (
        <Card className="pad">
          <div className="created-head">
            <h3 className="panel-h"><FileText size={17} /> Registre · {payroll.cycle?.label || cycleKey}</h3>
            <Badge tone="teal">{payroll.rows.length} collaborateurs actifs</Badge>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr>
                <th>Salarié</th><th>Base</th><th>Taux/h</th><th>HS (h)</th><th>Montant HS</th>
                <th>Absence</th><th>Brut</th><th>CNSS</th><th>AMO</th><th>IR</th>
                <th>Net à payer</th><th>Coût employeur</th><th>Contrôle</th><th>Bulletin</th>
              </tr></thead>
              <tbody>{payroll.rows.map(r => <tr key={r.name}>
                <td><strong>{r.name}</strong><small className="block-muted">{r.matricule}</small></td>
                <td className="mono">{n(r.base)}</td>
                <td className="mono">{n(r.hourlyRate)}</td>
                <td className="mono">{n(r.otHours)}</td>
                <td className="mono t-teal">{n(r.otAmount)}</td>
                <td className="mono">{n(r.absenceDeduction)}</td>
                <td className="mono strong">{n(r.gross)}</td>
                <td className="mono">{n(r.cnssEmp)}</td>
                <td className="mono">{n(r.amoEmp)}</td>
                <td className="mono">{n(r.ir)}</td>
                <td className="mono strong t-blue">{n(r.net)}</td>
                <td className="mono">{n(r.employerCost)}</td>
                <td>{r.flags.length ? <Badge tone="amber" title={r.flags.join(' · ')}>{r.flags.length} alerte(s)</Badge> : <Badge tone="teal">Conforme</Badge>}</td>
                <td><button className="btn ghost tiny" onClick={() => setSelected({ cycle: payroll.cycle, cfg, row: r })}><Eye size={13} /> Voir</button></td>
              </tr>)}</tbody>
            </table>
          </div>
          {payroll.rows.some(r => r.flags.length) && (
            <div className="note-card"><AlertTriangle size={15} /><span>Contrôles : {payroll.rows.filter(r => r.flags.length).map(r => `${r.name} (${r.flags.join(', ')})`).join(' · ')}</span></div>
          )}
        </Card>
      )}

      {tab === 'profiles' && (
        <>
          <Card className="pad">
            <div className="created-head">
              <h3 className="panel-h"><SlidersHorizontal size={17} /> Salaires &amp; paramètres individuels</h3>
              <button className="btn small" onClick={applySmigAll}><Sparkles size={14} /> Appliquer SMIG aux bases vides</button>
            </div>
            <p className="muted">Renseignez le salaire de base mensuel de chaque collaborateur actif. Les autres champs sont optionnels et synchronisés dans le cloud.</p>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr>
                  <th>Salarié</th><th>Matricule</th><th>Base (MAD)</th><th>Fixes</th><th>Taxables</th>
                  <th>Exonérées</th><th>Enfants</th><th>Ancienneté (ans)</th><th>CIMR %</th><th>Avance</th><th>Exon. CNSS</th>
                </tr></thead>
                <tbody>{payroll.rows.map(r => {
                  const p = { ...EMPTY_PROFILE, ...(profiles[r.name] || {}) }
                  const f = (k, type = 'number') => <input type={type} className="mini-input" value={p[k] ?? ''}
                    onChange={e => setProfile(r.name, { [k]: type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value })} />
                  return <tr key={r.name}>
                    <td><strong>{r.name}</strong></td>
                    <td>{f('matricule', 'text')}</td>
                    <td>{f('baseSalary')}</td>
                    <td>{f('fixedAllowance')}</td>
                    <td>{f('taxableAllowance')}</td>
                    <td>{f('exemptAllowance')}</td>
                    <td>{f('dependents')}</td>
                    <td>{f('seniorityYears')}</td>
                    <td>{f('cimrRate')}</td>
                    <td>{f('advance')}</td>
                    <td><input type="checkbox" checked={Boolean(p.cnssExempt)} onChange={e => setProfile(r.name, { cnssExempt: e.target.checked })} /></td>
                  </tr>
                })}</tbody>
              </table>
            </div>
          </Card>
          <Card className="pad">
            <h3 className="panel-h"><Landmark size={17} /> Paramètres légaux généraux</h3>
            <div className="holiday-dates-grid">
              <label className="field"><span>Diviseur horaire (mensuel)</span><input type="number" value={cfg.hourlyDivisor} onChange={e => setCfg({ hourlyDivisor: Number(e.target.value) || 191 })} /></label>
              <label className="field"><span>SMIG horaire (MAD)</span><input type="number" step="0.01" value={cfg.smigHourly} onChange={e => setCfg({ smigHourly: Number(e.target.value) })} /></label>
              <label className="field"><span>Plafond CNSS (MAD/mois)</span><input type="number" value={cfg.cnssCap} onChange={e => setCfg({ cnssCap: Number(e.target.value) })} /></label>
              <label className="field"><span>Taxe accident travail (employeur %)</span><input type="number" step="0.1" value={cfg.accidentEmployer * 100} onChange={e => setCfg({ accidentEmployer: Number(e.target.value) / 100 })} /></label>
              <label className="field"><span>Diviseur absence (jours/mois)</span><input type="number" value={cfg.absenceDaysDivisor} onChange={e => setCfg({ absenceDaysDivisor: Number(e.target.value) || 26 })} /></label>
              <label className="field"><span>Début de nuit (art. 201)</span><input type="time" value={cfg.nightStart} onChange={e => setCfg({ nightStart: e.target.value })} /></label>
            </div>
          </Card>
        </>
      )}

      {tab === 'archives' && (
        <Card className="pad">
          <h3 className="panel-h"><Archive size={17} /> Bulletins archivés</h3>
          {bulletins.length ? <div className="archive-list">
            {bulletins.map(b => <div key={b.id} className="archive-row">
              <div><strong>{b.row.name}</strong><small>Cycle {b.cycleKey} · Net {n(b.row.net)} MAD · {b.createdAt.slice(0, 10)}</small></div>
              <div className="row-gap">
                <button className="btn ghost tiny" onClick={() => setSelected({ cycle: payroll.cycle, cfg: b.cfg, row: b.row })}><Eye size={13} /> Ouvrir</button>
                <button className="icon-btn tiny danger" onClick={() => setBulletins(prev => prev.filter(x => x.id !== b.id))}><Trash2 size={14} /></button>
              </div>
            </div>)}
          </div> : <Empty>Aucun bulletin archivé. Ouvrez un bulletin depuis le registre puis cliquez sur « Archiver ».</Empty>}
        </Card>
      )}

      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)}>
          <div className="bulletin-modal" onClick={e => e.stopPropagation()}>
            <div className="created-head">
              <h3 className="panel-h"><Printer size={17} /> Bulletin de paie · {selected.row.name}</h3>
              <div className="row-gap">
                <button className="btn small" onClick={() => archiveBulletin(selected.row)}><Archive size={14} /> Archiver</button>
                <button className="btn primary small" onClick={() => window.print()}><Printer size={14} /> Imprimer / PDF</button>
                <button className="icon-btn tiny" onClick={() => setSelected(null)}>✕</button>
              </div>
            </div>
            <div id="print-root"><BulletinDocument bulletin={{ ...selected, employeesCount: payroll.rows.length }} /></div>
          </div>
        </div>
      )}
    </div>
  )
}
