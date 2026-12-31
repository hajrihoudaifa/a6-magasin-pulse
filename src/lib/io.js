import * as XLSX from 'xlsx'

function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const EPOCH = Date.UTC(1899, 11, 30)

function serialToDate(v) {
  if (v == null || v === '') return null
  if (typeof v === 'number') {
    const d = new Date(EPOCH + Math.round(v) * 86400000)
    return d.toISOString().slice(0, 10)
  }
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const s = String(v).trim()
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  return null
}

function serialToTime(v) {
  if (v == null || v === '') return null
  if (typeof v === 'number') {
    let mins = Math.round((v - Math.floor(v)) * 1440) % 1440
    if (mins < 0) mins += 1440
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
  }
  const s = String(v).trim()
  if (/^\d{1,2}:\d{2}/.test(s)) return s.slice(0, 5)
  return null
}

export function exportJSON(state) {
  const blob = new Blob([JSON.stringify({
    exportedAt: new Date().toISOString(),
    meta: { site: 'A6- Magasin', manager: 'M. Ahmed RADI', cycleRule: '23 → 22' },
    employees: state.employees,
    attendance: state.attendance,
    overtime: state.overtime,
    livePunches: state.livePunches,
    notes: state.notes,
    resolvedAnomalies: state.resolvedAnomalies,
    settings: state.settings
  }, null, 2)], { type: 'application/json;charset=utf-8' })
  download(blob, `A6-Magasin-Pulse-backup-${new Date().toISOString().slice(0, 10)}.json`)
}

export function exportWorkbook(state, cycleRows, cycleKey) {
  const wb = XLSX.utils.book_new()
  const clean = arr => arr.map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === null || v === undefined ? '' : v])))
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(clean(state.employees)), 'Effectif')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(clean(state.attendance)), 'Presence')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(clean(state.overtime)), 'Heures-Supp')
  if (cycleRows?.length) {
    const report = cycleRows.map(r => ({
      'Nom collaborateur': r.name,
      'Heures supplémentaires': Number(r.otHours.toFixed(2)),
      'Séances': r.sessions,
      'Absences (jours)': r.absenceDays,
      'Absences (heures)': Number((r.absenceHours || 0).toFixed(2)),
      'Congé (jours)': r.leaveDays,
      'Déplacement (jours)': r.tripDays,
      'Motif principal': r.topMotif,
      'Nature principale': r.topNature
    }))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report), `Cycle ${cycleKey}`)
  }
  XLSX.writeFile(wb, `A6-Magasin-Rapport-${cycleKey || 'complet'}.xlsx`)
}

export function exportCSV(rows, filename) {
  if (!rows?.length) return
  const head = Object.keys(rows[0])
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [head.join(','), ...rows.map(r => head.map(k => esc(r[k])).join(','))].join('\r\n')
  download(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), filename)
}

// ---- Export conforme au classeur A6-Magasin (2).xlsx ----

function dateSerial(iso) {
  if (!iso) return null
  const [y, m, d] = iso.split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000)
}

function timeSerial(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return (h * 60 + m) / 1440
}

/** Feuille « Heures-Supp » identique au modèle entreprise (formules incluses) */
export function appendOvertimeSheet(wb, rows, sheetName) {
  const ws = {}
  const headers = ['Statut', 'Année', 'Mois', 'Jours', 'Date', 'Nom collaborateur', 'Motif', 'Nature du travail', 'Du', 'A', 'Durée']
  headers.forEach((h, i) => { ws[XLSX.utils.encode_cell({ r: 0, c: i })] = { t: 's', v: h } })
  rows.forEach((r, idx) => {
    const row = idx + 1
    const n = row + 1
    const ds = dateSerial(r.date)
    const set = (c, v, z) => {
      if (v == null || v === '') return
      const cell = { v }
      if (typeof v === 'string') cell.t = 's'
      else cell.t = 'n'
      if (z) cell.z = z
      ws[XLSX.utils.encode_cell({ r: row, c })] = cell
    }
    set(0, r.statut || 'Confirmées')
    ws[XLSX.utils.encode_cell({ r: row, c: 1 })] = { t: 'n', f: `TEXT(E${n},"YYYY")` }
    ws[XLSX.utils.encode_cell({ r: row, c: 2 })] = { t: 'n', f: `TEXT(E${n},"MMMM")` }
    ws[XLSX.utils.encode_cell({ r: row, c: 3 })] = { t: 'n', f: `TEXT(E${n},"DDDD")`, z: 'd/m' }
    set(4, ds, 'd/m')
    set(5, r.employeeName)
    set(6, r.motif)
    set(7, r.nature)
    set(8, timeSerial(r.du), 'h:mm')
    set(9, timeSerial(r.a), 'h:mm')
    ws[XLSX.utils.encode_cell({ r: row, c: 10 })] = { t: 'n', f: `J${n}-I${n}`, z: 'h:mm' }
  })
  ws['!ref'] = `A1:K${Math.max(1, rows.length + 1)}`
  ws['!cols'] = [{ wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 11 }, { wch: 10 }, { wch: 26 }, { wch: 44 }, { wch: 34 }, { wch: 8 }, { wch: 8 }, { wch: 9 }]
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  return ws
}

/** Feuille « Suivi-Présence Personnel » identique au modèle entreprise */
export function appendAttendanceSheet(wb, rows, sheetName, label = '(du 23/12/2026 au 22/01/2027)') {
  const ws = {}
  const set = (r, c, v, z) => {
    if (v == null || v === '') return
    ws[XLSX.utils.encode_cell({ r, c })] = typeof v === 'string' ? { t: 's', v } : { t: 'n', v, z }
  }
  set(0, 0, 'Responsable : M. Ahmed RADI')
  set(1, 0, 'Suivi- Présence Personnel')
  set(1, 11, 'A6- Magasin')
  const start = rows.find(r => r.cycleStart)?.cycleStart
  set(3, 0, start ? dateSerial(start) : null, 'd/m')
  set(3, 5, `    ${label}`)
  set(4, 0, 'Nom & Prénom')
  set(4, 1, 'Absence non payée'); set(4, 5, 'Congé'); set(4, 7, 'Déplacement'); set(4, 11, 'Motif')
  set(5, 1, 'Jours'); set(5, 3, 'Heures'); set(5, 7, 'Jours'); set(5, 9, 'Heures')
  ;['du', 'au'].forEach((t, i) => {
    ;[1, 3, 5, 7, 9].forEach(c => set(6, c + i, t))
  })
  rows.forEach((r, idx) => {
    const row = idx + 7
    set(row, 0, r.employeeName)
    ;[r.unpaidAbsenceFrom, r.unpaidAbsenceTo, r.unpaidTimeFrom, r.unpaidTimeTo,
      r.leaveFrom, r.leaveTo, r.tripFrom, r.tripTo, r.tripTimeFrom, r.tripTimeTo].forEach((v, i) => {
      if (!v) return
      const isTime = i === 2 || i === 3 || i === 8 || i === 9
      set(row, 1 + i, isTime ? timeSerial(v) : dateSerial(v), isTime ? 'h:mm' : 'd/m')
    })
    set(row, 11, r.motif)
  })
  ws['!ref'] = `A1:L${Math.max(7, rows.length + 7)}`
  ws['!cols'] = [{ wch: 26 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 40 }]
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  return ws
}

/** Classeur complet au format exact du fichier source, prêt à être transféré dans Google Sheets */
export function exportCompanyWorkbook(state) {
  const wb = XLSX.utils.book_new()
  const roster = state.employees.filter(e => e.inRoster)
    .sort((a, b) => (a.rosterOrder || 999) - (b.rosterOrder || 999))
    .map(e => ({ Effectif: e.rosterOrder, 'Nom & Prénom': e.name }))
  const wsEff = XLSX.utils.json_to_sheet([{ '²': 'A6- Magasin' }, { 'Nom & Prénom': 'Nom & Prénom' }, ...roster], { skipHeader: true })
  wsEff['!cols'] = [{ wch: 10 }, { wch: 30 }]
  XLSX.utils.book_append_sheet(wb, wsEff, 'Effectif')

  // Année de paie : cycle 23 → 22 (fin de cycle en décembre de l'année N ⇒ feuille N)
  const payrollYear = row => {
    const iso = row.date || row.unpaidAbsenceFrom || row.leaveFrom || row.tripFrom
    if (!iso) return String(row.year || '2026')
    const [y, m, d] = iso.split('-').map(Number)
    return String(new Date(y, m - 1, d + (d >= 23 ? 31 : 0)).getFullYear())
  }

  const byYear = year => state.attendance.filter(r => payrollYear(r) === year)
  appendAttendanceSheet(wb, byYear('2026'), '2026', '(du 23/12/2025 au 22/01/2026)')
  appendAttendanceSheet(wb, byYear('2027'), '2027', '(du 23/12/2026 au 22/01/2027)')

  const otByYear = year => state.overtime.filter(r => payrollYear(r) === year)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  appendOvertimeSheet(wb, otByYear('2026'), ' Heures-Supp De 01 A 12 2026')
  appendOvertimeSheet(wb, otByYear('2027'), ' Heures-Supp De 01 A 12 2027')
  XLSX.writeFile(wb, `A6-Magasin-Classeur-${new Date().toISOString().slice(0, 10)}.xlsx`)
}

/** Export d'une sélection de lignes d'heures supplémentaires au format entreprise */
export function exportOvertimeRows(rows, filename = 'Heures-Supp-A6.xlsx') {
  const wb = XLSX.utils.book_new()
  appendOvertimeSheet(wb, rows, 'Heures-Supp A6')
  XLSX.writeFile(wb, filename)
}

/** Import new overtime rows from an Excel/CSV file matching the source schema */
export async function importOvertimeFile(file) {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', raw: false, cellDates: true })
  const added = []
  wb.SheetNames.forEach(sn => {
    const ws = wb.Sheets[sn]
    const rows = XLSX.utils.sheet_to_json(ws, { defval: null, raw: true })
    rows.forEach((r, i) => {
      const get = (...keys) => {
        for (const k of keys) {
          const found = Object.keys(r).find(x => x.trim().toLowerCase() === k.toLowerCase())
          if (found && r[found] != null && String(r[found]).trim() !== '') return r[found]
        }
        return null
      }
      const name = get('Nom collaborateur', 'Nom & Prénom', 'name', 'employe', 'employee')
      const date = serialToDate(get('Date', 'date'))
      const du = serialToTime(get('Du', 'du', 'start'))
      const a = serialToTime(get('A', 'a', 'end'))
      if (!name || !date) return
      const duM = du ? Number(du.slice(0, 2)) * 60 + Number(du.slice(3, 5)) : null
      const aM = a ? Number(a.slice(0, 2)) * 60 + Number(a.slice(3, 5)) : null
      const dur = duM != null && aM != null ? (aM < duM ? aM + 1440 - duM : aM - duM) / 60 : null
      added.push({
        sourceSheet: `Import · ${sn}`,
        sourceRow: i + 2,
        statut: get('Statut', 'statut') ? String(get('Statut', 'statut')).trim() : null,
        date,
        employeeName: String(name).trim(),
        motif: get('Motif', 'motif') ? String(get('Motif', 'motif')).trim() : null,
        nature: get('Nature du travail', 'nature', 'tache') ? String(get('Nature du travail', 'nature', 'tache')).trim() : null,
        du, a, dureeHours: dur, flag: null
      })
    })
  })
  return added
}
