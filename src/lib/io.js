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
