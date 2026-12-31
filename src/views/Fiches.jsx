import React, { useEffect, useMemo, useState } from 'react'
import {
  Printer, Archive, FileSpreadsheet, Trash2, CalendarDays,
  CheckCircle2, Search, Eye, Download, Plus, AlertCircle
} from 'lucide-react'
import { Card, SectionTitle, Badge, Empty } from '../lib/ui'
import { cycleOf, fmtHours } from '../lib/engine'
import { fmtDateFr } from '../lib/rules'
import { exportOvertimeRows, exportCompanyWorkbook, exportCSV } from '../lib/io'
import SheetDocument from '../components/SheetDocument'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Fiches({ state, archives, setArchives, session, go }) {
  const [date, setDate] = useState(today)
  const [selectedArchive, setSelectedArchive] = useState(null)
  const [printSheet, setPrintSheet] = useState(null)
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const dateRows = useMemo(() => state.overtime
    .filter(r => r.date === date)
    .map(r => ({
      employeeName: r.employeeName, nature: r.nature, motif: r.motif,
      du: r.du, a: r.a, dureeHours: r.dureeHours
    })), [state.overtime, date])

  const cycle = cycleOf(date)
  const liveSheet = useMemo(() => ({
    id: `LIVE-${date}`,
    date,
    cycleLabel: cycle ? `${cycle.start} → ${cycle.end}` : '',
    rows: dateRows
  }), [date, dateRows, cycle])

  const activeSheet = selectedArchive || liveSheet
  const filteredArchives = useMemo(() => archives.filter(a =>
    !q.trim() || (a.date || '').includes(q.trim()) || (a.rows || []).some(r => (r.employeeName || '').toLowerCase().includes(q.trim().toLowerCase()))
  ), [archives, q])

  const archiveSheet = () => {
    setErr(''); setMsg('')
    if (!dateRows.length) { setErr('Aucune heure supplémentaire enregistrée à cette date.'); return }
    const archive = {
      ...liveSheet,
      id: `ARC-${Date.now()}`,
      createdAt: new Date().toISOString(),
      createdBy: session?.name || 'Utilisateur',
      totalHours: dateRows.reduce((s, r) => s + (Number(r.dureeHours) || 0), 0)
    }
    setArchives(prev => [archive, ...prev])
    setMsg(`Fiche du ${fmtDateFr(date)} archivée (${dateRows.length} lignes · ${fmtHours(archive.totalHours)} h).`)
  }

  const doPrint = sheet => {
    if (!sheet?.rows?.length) { setErr('Aucune ligne à imprimer pour cette fiche.'); return }
    setPrintSheet(sheet)
    setTimeout(() => window.print(), 150)
  }

  const exportExcelDate = () => {
    if (!dateRows.length) { setErr('Aucune ligne à exporter à cette date.'); return }
    exportOvertimeRows(state.overtime.filter(r => r.date === date), `Heures-Supp-A6-${date}.xlsx`)
    setMsg('Fichier Excel au format entreprise téléchargé.')
  }

  const exportCSVDate = () => {
    if (!dateRows.length) return
    exportCSV(dateRows, `Fiche-Heures-Supp-${date}.csv`)
  }

  useEffect(() => {
    if (printSheet) {
      const t = setTimeout(() => setPrintSheet(null), 2000)
      return () => clearTimeout(t)
    }
  }, [printSheet])

  return (
    <div className="view-stack">
      <SectionTitle fr="Fiches imprimables & archives"
        hint="Fiche noir et blanc A4 fidèle au modèle Espace Équipements, prête à imprimer, signer et archiver dans l’application." />

      {msg && <div className="inline-ok"><CheckCircle2 size={15} /> {msg}</div>}
      {err && <div className="inline-err"><AlertCircle size={15} /> {err}</div>}

      <div className="fiches-layout">
        <div className="fiches-controls">
          <Card className="pad">
            <h3 className="panel-h"><CalendarDays size={17} /> Fiche d’une date</h3>
            <label className="field"><span>Date de la fiche</span>
              <input type="date" value={date} onChange={e => { setDate(e.target.value); setSelectedArchive(null) }} />
            </label>
            <div className="fiche-stat">
              <div><strong>{dateRows.length}</strong><span>lignes</span></div>
              <div><strong>{fmtHours(dateRows.reduce((s, r) => s + (Number(r.dureeHours) || 0), 0))} h</strong><span>total</span></div>
            </div>
            {cycle && <div className="cycle-chip">Cycle {cycle.label}</div>}
            <div className="stack-btns">
              <button className="btn primary" onClick={() => setSelectedArchive(null)}><Eye size={15} /> Prévisualiser la fiche</button>
              <button className="btn" onClick={archiveSheet}><Archive size={15} /> Archiver cette fiche</button>
              <button className="btn" onClick={() => doPrint(activeSheet)}><Printer size={15} /> Imprimer / PDF (N&amp;B)</button>
              <button className="btn ghost" onClick={exportExcelDate}><FileSpreadsheet size={15} /> Excel format entreprise</button>
              <button className="btn ghost" onClick={exportCSVDate}><Download size={15} /> CSV</button>
            </div>
          </Card>

          <Card className="pad">
            <h3 className="panel-h"><Download size={17} /> Classeur complet</h3>
            <p className="muted">Exporte les 5 feuilles au format exact de <code>A6-Magasin (2).xlsx</code> (Effectif, 2026, 2027, Heures-Supp 2026, Heures-Supp 2027), avec les mêmes formules, pour transfert direct dans Google Sheets.</p>
            <button className="btn" onClick={() => exportCompanyWorkbook(state)}><FileSpreadsheet size={15} /> Télécharger le classeur A6</button>
          </Card>

          <Card className="pad">
            <div className="created-head">
              <h3 className="panel-h"><Archive size={17} /> Archives ({archives.length})</h3>
              {selectedArchive && <button className="btn ghost tiny" onClick={() => setSelectedArchive(null)}>Fiche du jour</button>}
            </div>
            <div className="search-field"><Search size={15} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher une archive…" /></div>
            <div className="archive-list">
              {filteredArchives.map(ar => <div key={ar.id} className={`archive-row ${selectedArchive?.id === ar.id ? 'on' : ''}`}>
                <button className="archive-open" onClick={() => setSelectedArchive(ar)}>
                  <strong>{fmtDateFr(ar.date)}</strong>
                  <small>{ar.rows.length} lignes · {fmtHours(ar.totalHours)} h · {ar.createdBy}</small>
                </button>
                <div className="row-gap">
                  <button className="icon-btn tiny" title="Imprimer" onClick={() => doPrint(ar)}><Printer size={14} /></button>
                  <button className="icon-btn tiny danger" title="Supprimer" onClick={() => {
                    if (window.confirm('Supprimer cette fiche des archives ?')) {
                      setArchives(prev => prev.filter(x => x.id !== ar.id))
                      if (selectedArchive?.id === ar.id) setSelectedArchive(null)
                    }
                  }}><Trash2 size={14} /></button>
                </div>
              </div>)}
              {!filteredArchives.length && <Empty>Aucune fiche archivée. Créez la fiche du jour puis cliquez sur « Archiver ».</Empty>}
            </div>
          </Card>
        </div>

        <Card className="pad sheet-preview-wrap">
          <div className="preview-head">
            <div>
              <h3>{selectedArchive ? `Archive du ${fmtDateFr(selectedArchive.date)}` : `Aperçu · ${fmtDateFr(date)}`}</h3>
              <p>{activeSheet.rows.length} ligne(s) · Noir &amp; blanc · Format A4 portrait</p>
            </div>
            <div className="row-gap">
              {!selectedArchive && <button className="btn small" onClick={() => go('saisie')}><Plus size={14} /> Ajouter une saisie</button>}
              <button className="btn primary small" onClick={() => doPrint(activeSheet)}><Printer size={14} /> Imprimer</button>
            </div>
          </div>
          {activeSheet.rows.length ? <SheetDocument sheet={activeSheet} /> : (
            <Empty>Aucune heure supplémentaire à cette date. Choisissez une autre date ou saisissez de nouvelles heures.</Empty>
          )}
        </Card>
      </div>

      <div id="print-root">{printSheet && <SheetDocument sheet={printSheet} />}</div>
    </div>
  )
}
