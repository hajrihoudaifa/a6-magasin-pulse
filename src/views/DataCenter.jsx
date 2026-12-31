import React, { useRef, useState } from 'react'
import { Upload, Download, FileSpreadsheet, Database, RotateCcw, CheckCircle2, FileJson, ShieldCheck } from 'lucide-react'
import { Card, SectionTitle, Badge, t } from '../lib/ui'
import { exportJSON, exportWorkbook, importOvertimeFile } from '../lib/io'
import { SEED, META } from '../data/seed'

export default function DataCenter({ ds, lang, state, setDelta, resetAll }) {
  const L = lang
  const ref = useRef(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const handleFile = async (file) => {
    if (!file) return
    setBusy(true); setMsg('')
    try {
      const rows = await importOvertimeFile(file)
      if (!rows.length) {
        setMsg('Aucune ligne valide trouvée (Date + Nom collaborateur requis)')
      } else {
        setDelta(d => ({ ...d, importedOvertime: [...d.importedOvertime, ...rows] }))
        setMsg(`${rows.length} lignes importées — indicateurs recalculés`)
      }
    } catch (err) {
      setMsg(`Lecture impossible : ${err.message}`)
    }
    setBusy(false)
  }

  return (
    <div className="view">
      <SectionTitle fr="Centre de données · Source & import"
        hint={'Données initiales extraites intégralement de A6-Magasin (2).xlsx'} />

      <div className="kpi-grid four">
        <Card className="mini-stat"><Database size={16} className="t-teal" /><strong>{SEED.employees.length}</strong><span>{'Collaborateurs'}</span></Card>
        <Card className="mini-stat"><FileSpreadsheet size={16} className="t-blue" /><strong>{SEED.attendance.length}</strong><span>{'Lignes présence'}</span></Card>
        <Card className="mini-stat"><FileSpreadsheet size={16} className="t-amber" /><strong>{SEED.overtime.length}</strong><span>{'Lignes heures supp.'}</span></Card>
        <Card className="mini-stat"><ShieldCheck size={16} className="t-violet" /><strong>8</strong><span>{'Feuilles sources'}</span></Card>
      </div>

      <div className="grid-2">
        <Card className="pad">
          <h3 className="panel-h"><Upload size={17} /> {'Importer de nouvelles heures'}</h3>
          <p className="muted">{'Déposez un fichier Excel/CSV avec Date, Nom collaborateur, Du, A, Motif, Nature du travail.'}</p>
          <div className="dropzone" onClick={() => ref.current?.click()} onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]) }}>
            <Upload size={26} />
            <strong>{busy ? 'Traitement…' : 'Cliquer ou déposer un fichier'}</strong>
            <small>.xlsx · .xls · .csv</small>
          </div>
          <input ref={ref} type="file" accept=".xlsx,.xls,.csv" hidden onChange={e => handleFile(e.target.files[0])} />
          {msg && <div className="msg"><CheckCircle2 size={15} /> {msg}</div>}
        </Card>

        <Card className="pad">
          <h3 className="panel-h"><Download size={17} /> {'Exports & sauvegarde'}</h3>
          <p className="muted">{'Vos modifications locales sont conservées dans le navigateur.'}</p>
          <div className="export-list">
            <button className="export-row" onClick={() => exportWorkbook(state, null, null)}><FileSpreadsheet size={17} /><span><strong>{'Classeur Excel complet'}</strong><small>Effectif · Presence · Heures-Supp</small></span><Download size={15} /></button>
            <button className="export-row" onClick={() => exportJSON(state)}><FileJson size={17} /><span><strong>{'Sauvegarde JSON'}</strong><small>{'Données + réglages + pointages'}</small></span><Download size={15} /></button>
            <button className="export-row danger" onClick={resetAll}><RotateCcw size={17} /><span><strong>{'Réinitialiser les données'}</strong><small>{'Effacer uniquement les deltas locaux'}</small></span></button>
          </div>
        </Card>
      </div>

      <Card className="pad">
        <h3 className="panel-h"><Database size={17} /> {'Provenance'}</h3>
        <div className="prov-grid">
          <div><span>{'Fichier source'}</span><strong>{META.sourceFile}</strong></div>
          <div><span>{'Site'}</span><strong>{META.site}</strong></div>
          <div><span>{'Responsable'}</span><strong>{META.manager}</strong></div>
          <div><span>{'Règle de cycle'}</span><strong>{META.cycleRule}</strong></div>
          <div><span>{'Lignes actives'}</span><strong>{ds.activeOt.length} / {ds.otRows.length}</strong></div>
          <div><span>{'Anomalies résolues'}</span><strong>{state.resolvedAnomalies.length}</strong></div>
        </div>
        <div className="prov-note"><Badge tone="teal" dot>100% {'données réelles'}</Badge>
          <span>{'Les nuits à durée négative sont corrigées (+24h) dans les statistiques, tout en restant visibles dans le radar.'}</span>
        </div>
      </Card>
    </div>
  )
}
