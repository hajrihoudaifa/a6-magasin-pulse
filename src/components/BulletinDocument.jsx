import React from 'react'
import { fmtDateFr } from '../lib/paie'

export default function BulletinDocument({ bulletin }) {
  if (!bulletin) return null
  const { row, cycle, cfg, employeesCount } = bulletin
  const n = v => Number(v || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return (
    <div className="sheet-doc bulletin-doc">
      <div className="sheet-head">
        <div className="sheet-logo-wrap"><img src="/logo-bw.png" alt="Espace Équipements" /></div>
        <div className="sheet-company">
          <strong>ESPACE ÉQUIPEMENTS</strong>
          <span>DÉPÔT A6 · Service Ressources Humaines</span>
          <span>Responsable : M. Ahmed RADI</span>
        </div>
        <div className="sheet-meta">
          <div><strong>BULLETIN DE PAIE</strong></div>
          <div>Cycle : {cycle?.label || '—'}</div>
          <div>Du {fmtDateFr(cycle?.start)} au {fmtDateFr(cycle?.end)}</div>
          <div>Réf. : BP-{cycle?.key}-{row.matricule || '000'}</div>
        </div>
      </div>

      <div className="bulletin-identity">
        <div><strong>Matricule :</strong> {row.matricule || '—'}</div>
        <div><strong>Salarié :</strong> {row.name}</div>
        <div><strong>Ancienneté :</strong> {row.seniorityYears} an(s) · Prime {Math.round(row.senRate * 100)} %</div>
        <div><strong>Personnes à charge :</strong> {row.dependents}</div>
      </div>

      <div className="bulletin-grid">
        <div className="bulletin-col">
          <h4>GAINS (MAD)</h4>
          <table className="sheet-table">
            <tbody>
              <tr><td>Salaire de base</td><td>{n(row.base)}</td></tr>
              <tr><td>Prime d’ancienneté</td><td>{n(row.senPrime)}</td></tr>
              <tr><td>Indemnités &amp; accessoires</td><td>{n(row.fixed + row.taxableAll)}</td></tr>
              <tr><td>Heures supplémentaires ({row.otHours} h)</td><td>{n(row.otAmount)}</td></tr>
              <tr><td>Indemnités exonérées</td><td>{n(row.exempt)}</td></tr>
              <tr className="total-row"><td>BRUT AVANT ABSENCES</td><td>{n(row.grossEarned)}</td></tr>
            </tbody>
          </table>
          <h4>DÉDUCTIONS SALARIÉ (MAD)</h4>
          <table className="sheet-table">
            <tbody>
              <tr><td>Absences non payées</td><td>{n(row.absenceDeduction)}</td></tr>
              <tr><td>CNSS salarié (4,48 % · plafond 6 000)</td><td>{n(row.cnssEmp)}</td></tr>
              <tr><td>AMO salarié (2,26 %)</td><td>{n(row.amoEmp)}</td></tr>
              <tr><td>CIMR / complémentaire</td><td>{n(row.cimr)}</td></tr>
              <tr><td>Impôt sur le revenu (IR · LF {cfg.year})</td><td>{n(row.ir)}</td></tr>
              <tr><td>Avances / acomptes</td><td>{n(row.advance)}</td></tr>
              <tr className="total-row"><td>TOTAL RETENUES</td><td>{n(row.absenceDeduction + row.cnssEmp + row.amoEmp + row.cimr + row.ir + row.advance)}</td></tr>
            </tbody>
          </table>
          <div className="bulletin-net"><span>NET À PAYER</span><strong>{n(row.net)} MAD</strong></div>
        </div>

        <div className="bulletin-col">
          <h4>DÉTAIL DES HEURES SUPPLÉMENTAIRES (art. 201)</h4>
          <table className="sheet-table">
            <thead><tr><th>Base horaire</th><th>Quantité</th><th>Majoration</th><th>Montant</th></tr></thead>
            <tbody>
              <tr><td>Jour ouvré · 06:00–21:00</td><td>{n(row.buckets.day25)} h</td><td>+25 %</td><td>{n(row.buckets.day25 * row.hourlyRate * 1.25)}</td></tr>
              <tr><td>Jour ouvré · 21:00–06:00</td><td>{n(row.buckets.night50)} h</td><td>+50 %</td><td>{n(row.buckets.night50 * row.hourlyRate * 1.50)}</td></tr>
              <tr><td>Repos / férié · jour</td><td>{n(row.buckets.restDay50)} h</td><td>+50 %</td><td>{n(row.buckets.restDay50 * row.hourlyRate * 1.50)}</td></tr>
              <tr><td>Repos / férié · nuit</td><td>{n(row.buckets.restNight100)} h</td><td>+100 %</td><td>{n(row.buckets.restNight100 * row.hourlyRate * 2.00)}</td></tr>
              <tr><td>Taux horaire de référence</td><td colSpan="3">{n(row.hourlyRate)} MAD/h (base ÷ {cfg.hourlyDivisor} h)</td></tr>
            </tbody>
          </table>
          <h4>BASE IMPOSABLE &amp; CHARGES PATRONALES</h4>
          <table className="sheet-table">
            <tbody>
              <tr><td>Base imposable mensuelle</td><td>{n(row.taxableNet)}</td></tr>
              <tr><td>Frais professionnels déduits</td><td>{n(row.fp)}</td></tr>
              <tr><td>CNSS patronale (8,98 % · plafond)</td><td>{n(row.cnssEmployer)}</td></tr>
              <tr><td>Allocations familiales (6,40 %)</td><td>{n(row.familyEmployer)}</td></tr>
              <tr><td>AMO patronale (4,11 %)</td><td>{n(row.amoEmployer)}</td></tr>
              <tr><td>Taxe formation professionnelle (1,60 %)</td><td>{n(row.tfp)}</td></tr>
              <tr className="total-row"><td>COÛT EMPLOYEUR TOTAL</td><td>{n(row.employerCost)}</td></tr>
            </tbody>
          </table>
          {row.flags?.length > 0 && <div className="bulletin-flags">Contrôle : {row.flags.join(' · ')}</div>}
        </div>
      </div>

      <div className="sheet-foot-note">
        Établi conformément au Code du travail marocain (art. 184, 196–202), au décret 2-04-570 et à la loi de finances {cfg.year}.
        Les heures supplémentaires sont réglées avec le salaire du même mois (art. 198). Document généré par l’application DÉPÔT A6 · {employeesCount} collaborateurs actifs.
      </div>
      <div className="sheet-sign">
        <div><span>Signature du salarié</span><i /></div>
        <div><span>Visa du responsable</span><i /></div>
        <div><span>Cachet de l’entreprise</span><i /></div>
      </div>
      <div className="sheet-foot">Espace Équipements · DÉPÔT A6 · Bulletin de paie · Document confidentiel</div>
    </div>
  )
}
