import React from 'react'
import { fmtDateFr, DAYS_FR, weekdayOf } from '../lib/rules'

/** Fiche des heures supplémentaires — version A4 noir et blanc, archivable et imprimable */
export default function SheetDocument({ sheet }) {
  if (!sheet) return null
  const rows = sheet.rows || []
  const date = sheet.date
  const dayName = date ? DAYS_FR[weekdayOf(date)] : ''
  const total = rows.reduce((s, r) => s + (Number(r.dureeHours) || 0), 0)
  const fmtDur = h => {
    if (h == null || Number.isNaN(h)) return '—'
    const mins = Math.round(h * 60)
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
  }

  return (
    <div className="sheet-doc">
      <div className="sheet-header">
        <div className="sheet-identity">
          <div className="sheet-logo-wrap"><img src="/logo-bw.png" alt="Espace Équipements" /></div>
          <div>
            <div className="sheet-company">ESPACE ÉQUIPEMENTS</div>
            <div className="sheet-tagline">Importation et Distribution Matériel Agroalimentaire, Industriel et BTP</div>
          </div>
        </div>
        <div className="sheet-meta">
          <div><strong>Date :</strong> {fmtDateFr(date)}</div>
          <div><strong>Jour :</strong> {dayName}</div>
          <div><strong>Site :</strong> A6- Magasin</div>
        </div>
      </div>

      <div className="sheet-title">FICHE DES HEURES SUPPLÉMENTAIRES</div>
      <div className="sheet-subtitle">Période de paie : {sheet.cycleLabel || '—'} &nbsp;·&nbsp; Responsable : M. Ahmed RADI</div>

      <table className="sheet-table">
        <thead>
          <tr>
            <th style={{ width: '5%' }}>N°</th>
            <th style={{ width: '25%' }}>Nom &amp; Prénom</th>
            <th style={{ width: '24%' }}>Nature du travail</th>
            <th style={{ width: '24%' }}>Motif</th>
            <th style={{ width: '7%' }}>De</th>
            <th style={{ width: '7%' }}>À</th>
            <th style={{ width: '8%' }}>Durée</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => <tr key={i}>
            <td className="center">{i + 1}</td>
            <td>{r.employeeName}</td>
            <td>{r.nature || '—'}</td>
            <td>{r.motif || '—'}</td>
            <td className="center">{r.du || '—'}</td>
            <td className="center">{r.a || '—'}</td>
            <td className="center">{fmtDur(r.dureeHours)}</td>
          </tr>)}
          {Array.from({ length: Math.max(0, 14 - rows.length) }, (_, i) => <tr key={`e-${i}`} className="empty-line">
            <td className="center">{rows.length + i + 1}</td><td /><td /><td /><td /><td /><td />
          </tr>)}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan="6" className="total-label">TOTAL DES HEURES SUPPLÉMENTAIRES</td>
            <td className="center total-val">{fmtDur(total)}</td>
          </tr>
        </tfoot>
      </table>

      <div className="sheet-sign">
        <div className="sign-col">
          <div className="sign-label">Visa du chef de service</div>
          <div className="sign-line" />
        </div>
        <div className="sign-col">
          <div className="sign-label">Cachet et signature du responsable</div>
          <div className="sign-line" />
        </div>
      </div>
      <div className="sheet-foot">Espace Équipements · A6- Magasin · Document généré par l’application de suivi RH</div>
    </div>
  )
}
