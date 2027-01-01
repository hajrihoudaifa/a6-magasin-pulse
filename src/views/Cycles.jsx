import React from 'react'
import { CalendarRange, Download, FileSpreadsheet, Users, Clock3, UserMinus, Plane, CalendarDays } from 'lucide-react'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { fmtHours, cycleReport } from '../lib/engine'
import { exportCSV, exportWorkbook } from '../lib/io'
import { holidaysInRange } from '../lib/holidays'
import { fmtDateFr } from '../lib/rules'

export default function Cycles({ ds, lang, cycleKey, setCycleKey, settings, state }) {
  const L = lang
  const report = cycleReport(ds, cycleKey)
  const rate = settings.rate
  const totalCost = report.totalHours * rate

  return (
    <div className="view">
      <SectionTitle fr="Cycles de paie · 23 → 22"
        hint={'Chaque cycle va du 23 au 22 du mois suivant, conformément au fichier source'}
        right={<div className="btn-row">
          <button className="btn ghost" onClick={() => exportCSV(report.rows.map(r => ({
            'Nom collaborateur': r.name,
            'Heures supplémentaires': Number(r.otHours.toFixed(2)),
            'Séances': r.sessions,
            'Absences (jours)': r.absenceDays,
            'Absences (heures)': Number((r.absenceHours || 0).toFixed(2)),
            'Congé (jours)': r.leaveDays,
            'Déplacement (jours)': r.tripDays,
            'Motif principal': r.topMotif,
            'Nature principale': r.topNature
          })), `cycle-${cycleKey}.csv`)}><Download size={14} /> CSV</button>
          <button className="btn" onClick={() => exportWorkbook(state, report.rows, cycleKey)}><FileSpreadsheet size={14} /> {'Classeur Excel'}</button>
        </div>} />

      <div className="cycle-strip">
        {ds.cycles.map(c => (
          <button key={c.key} className={`cycle-card ${cycleKey === c.key ? 'on' : ''}`} onClick={() => setCycleKey(c.key)}>
            <div className="cycle-month">{c.key}</div>
            <div className="cycle-label">{c.label}</div>
            <div className="cycle-hours">{fmtHours(c.hours)} <small>h</small></div>
            <div className="cycle-meta">{c.sessions} {'séances'} · {c.headcount} {'pers.'}</div>
          </button>
        ))}
      </div>

      {report.rows.length === 0
        ? <Card className="pad"><Empty>{'Aucune donnée pour ce cycle'}</Empty></Card>
        : <>
          <Card className="pad">
            <h3 className="panel-h"><CalendarDays size={17} /> Jours fériés du cycle · DÉPÔT A6</h3>
            {(() => {
              const hs = holidaysInRange(report.cycle?.start, report.cycle?.end, settings)
              return hs.length ? <div className="chip-row">{hs.map((h, i) => (
                <span key={`${h.date}-${i}`} className="chip-btn">{fmtDateFr(h.date)} · {h.name}{h.estimated && <em> (estimée)</em>}</span>
              ))}</div> : <p className="muted">Aucun jour férié payé sur ce cycle.</p>
            })()}
          </Card>

          <div className="kpi-grid four">
            <Card className="mini-stat"><Clock3 size={16} className="t-teal" /><strong>{fmtHours(report.totalHours)} h</strong><span>{'Heures supp.'}</span></Card>
            <Card className="mini-stat"><Users size={16} className="t-blue" /><strong>{report.rows.length}</strong><span>{'Collaborateurs'}</span></Card>
            <Card className="mini-stat"><UserMinus size={16} className="t-amber" /><strong>{report.totalAbsenceDays} {'j'}</strong><span>{'Absences non payées'}</span></Card>
            <Card className="mini-stat"><Plane size={16} className="t-violet" /><strong>{report.totalLeaveDays} / {report.totalTripDays}</strong><span>{'Congés / Déplacements'}</span></Card>
          </div>

          <Card className="pad">
            <div className="report-head">
              <div>
                <h3>{'État détaillé du cycle'} <Badge tone="teal">{report.cycle?.label}</Badge></h3>
                <p>{'Coût estimé au taux de'} {rate} {'MAD/h'}: <strong>{Math.round(totalCost).toLocaleString('fr-FR')} MAD</strong></p>
              </div>
              <label className="rate-input">{'Taux horaire (MAD)'}
                <input type="number" min="0" value={rate} onChange={e => setSettings({ ...settings, rate: Number(e.target.value) || 0 })} />
              </label>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr>
                  <th>#</th><th>{'Collaborateur'}</th><th>{'Heures'}</th>
                  <th>{'Coût'}</th><th>{'Séances'}</th>
                  <th>{'Absence (j/h)'}</th><th>{'Congé'}</th>
                  <th>{'Déplacement'}</th><th>{'Motif principal'}</th>
                  <th>{'Nature principale'}</th>
                </tr></thead>
                <tbody>
                  {report.rows.map((r, i) => (
                    <tr key={r.name}>
                      <td className="mono muted">{String(i + 1).padStart(2, '0')}</td>
                      <td className="strong">{r.name}</td>
                      <td className="mono strong t-teal">{fmtHours(r.otHours)} h</td>
                      <td className="mono">{Math.round(r.otHours * rate).toLocaleString('fr-FR')}</td>
                      <td className="mono">{r.sessions}</td>
                      <td className="mono">{r.absenceDays} / {fmtHours(r.absenceHours || 0)}</td>
                      <td className="mono">{r.leaveDays}</td>
                      <td className="mono">{r.tripDays}</td>
                      <td className="small-cell" title={r.topMotif}>{r.topMotif}</td>
                      <td className="small-cell" title={r.topNature}>{r.topNature}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>}
    </div>
  )
}
