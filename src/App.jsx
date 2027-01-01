import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  LayoutDashboard, Users, CalendarRange, Radio, Radar, Sparkles, SlidersHorizontal,
  Database, Command, Search, Sun, Moon, X, CornerDownLeft, Menu, Bell, Download,
  PenLine, Printer, KeyRound, LogOut, ShieldCheck, Plus, CalendarCheck2, Wallet
} from 'lucide-react'
import { SEED } from './data/seed'
import { computeDataset } from './lib/engine'
import { runCommand } from './lib/nlp'
import { exportCompanyWorkbook } from './lib/io'
import { getSession, logout, isCloud, validateSession, loadSharedStateMeta, saveSharedState } from './lib/auth'
import Login from './views/Login'
import Overview from './views/Overview'
import Team, { EmployeeDrawer } from './views/Team'
import Cycles from './views/Cycles'
import Pulse from './views/Pulse'
import { AnomaliesView, IntelligenceView, SimulatorView } from './views/Intelligence'
import DataCenter from './views/DataCenter'
import Saisie from './views/Saisie'
import Pointage from './views/Pointage'
import Paie from './views/Paie'
import Fiches from './views/Fiches'
import AccessAdmin from './views/AccessAdmin'
import SoundToggle from './components/SoundToggle'
import { play } from './lib/sound'

const DELTA_KEY = 'a6pulse-delta-v4'
const EMPTY_DELTA = {
  livePunches: [], notes: {}, resolvedAnomalies: [], excludedRowUids: [],
  addedRoster: [], importedOvertime: [], importedAttendance: [], archives: [], pointage: [],
  paieProfiles: {}, bulletins: [],
  settings: { rate: 45, lang: 'fr', theme: 'light', cycle: '2026-12', aidSecondDay: false, holidayOverrides: {}, customHolidays: [] }
}

function loadDelta() {
  try {
    const raw = localStorage.getItem(DELTA_KEY)
    if (!raw) return EMPTY_DELTA
    const d = JSON.parse(raw)
    return { ...EMPTY_DELTA, ...d, settings: { ...EMPTY_DELTA.settings, ...(d.settings || {}) } }
  } catch { return EMPTY_DELTA }
}

function applyUrlOverrides(delta) {
  const theme = new URLSearchParams(window.location.search).get('theme')
  if (!['dark', 'light'].includes(theme)) return delta
  return { ...delta, settings: { ...delta.settings, lang: 'fr', theme } }
}

const NAV = [
  ['overview', 'Tableau de bord', LayoutDashboard],
  ['saisie', 'Saisie assistée', PenLine],
  ['pointage', 'Pointage', CalendarCheck2],
  ['paie', 'Buan ttaj · Paie', Wallet],
  ['fiches', 'Fiches & Archives', Printer],
  ['team', 'Effectif', Users],
  ['cycles', 'Cycles de paie', CalendarRange],
  ['pulse', 'Pulse du site', Radio],
  ['anomalies', 'Radar d’anomalies', Radar],
  ['intelligence', 'Intelligence', Sparkles],
  ['simulator', 'Simulateur', SlidersHorizontal],
  ['data', 'Données', Database],
  ['acces', 'Codes d’accès', KeyRound, true]
]

const MOBILE_NAV = [['overview', 'Accueil', LayoutDashboard], ['saisie', 'Saisie', PenLine], ['fiches', 'Fiches', Printer], ['team', 'Équipe', Users]]

export default function App() {
  const [session, setSession] = useState(() => getSession())
  const [delta, setDelta] = useState(() => applyUrlOverrides(loadDelta()))
  const [view, setView] = useState(() => {
    const h = window.location.hash.replace('#', '')
    return NAV.some(n => n[0] === h) ? h : 'overview'
  })
  const [selectedEmp, setSelectedEmp] = useState(null)
  const [palette, setPalette] = useState(false)
  const [query, setQuery] = useState('')
  const [cmdResult, setCmdResult] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [now, setNow] = useState(new Date())
  const [cloudMode, setCloudMode] = useState(() => isCloud())
  const [cloudLoaded, setCloudLoaded] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')
  const skipNextSave = useRef(false)
  const remoteStamp = useRef('')

  useEffect(() => {
    try { localStorage.setItem(DELTA_KEY, JSON.stringify(delta)) } catch {}
  }, [delta])

  // Validation de la session distante au démarrage
  useEffect(() => {
    if (!session || !cloudMode) return
    let alive = true
    validateSession().then(s => { if (alive && !s) setSession(null) }).catch(() => {})
    return () => { alive = false }
  }, [session, cloudMode])

  // Chargement initial de l'état partagé avant toute écriture cloud
  useEffect(() => {
    if (!session || !cloudMode) { setCloudLoaded(false); remoteStamp.current = ''; return }
    let alive = true
    setCloudLoaded(false)
    loadSharedStateMeta().then(row => {
      if (!alive) return
      remoteStamp.current = row?.updated_at || ''
      if (row?.payload && typeof row.payload === 'object') {
        skipNextSave.current = true
        setDelta(d => ({ ...d, ...row.payload, settings: { ...d.settings, ...(row.payload.settings || {}) } }))
      }
      setCloudLoaded(true)
    }).catch(e => {
      if (alive) { setSyncMsg(`Synchronisation impossible : ${e.message}`); setCloudLoaded(true) }
    })
    return () => { alive = false }
  }, [session, cloudMode])

  // Sauvegarde automatique de l'état dans la base cloud (avec anti-rebond)
  useEffect(() => {
    if (!session || !cloudMode || !cloudLoaded) return
    const t = setTimeout(() => {
      if (skipNextSave.current) { skipNextSave.current = false; return }
      saveSharedState(delta)
        .then(stamp => { if (stamp) remoteStamp.current = stamp; setSyncMsg('') })
        .catch(e => setSyncMsg(`Sauvegarde cloud en échec : ${e.message}`))
    }, 900)
    return () => clearTimeout(t)
  }, [delta, session, cloudMode, cloudLoaded])

  // Rapport périodique depuis les autres appareils (synchronisation multi-appareils)
  useEffect(() => {
    if (!session || !cloudMode || !cloudLoaded) return
    let alive = true
    const timer = setInterval(async () => {
      try {
        const row = await loadSharedStateMeta()
        if (!alive || !row?.updated_at) return
        if (remoteStamp.current && row.updated_at !== remoteStamp.current) {
          remoteStamp.current = row.updated_at
          skipNextSave.current = true
          setDelta(d => ({ ...d, ...(row.payload || {}), settings: { ...d.settings, ...(row.payload?.settings || {}) } }))
        } else if (!remoteStamp.current) remoteStamp.current = row.updated_at
      } catch {}
    }, 20000)
    return () => { alive = false; clearInterval(timer) }
  }, [session, cloudMode, cloudLoaded])

  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('employee')
    if (name) setSelectedEmp(name)
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    const key = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(v => !v) }
      if (e.key === 'Escape') { setPalette(false); setSelected(null); setMenuOpen(false) }
    }
    const clickCue = e => {
      if (e.target.closest('.btn, .nav-item, .chip-btn, .icon-btn, .nav-pill button, .mobile-bottom-nav button')) play('tap')
    }
    window.addEventListener('keydown', key)
    document.addEventListener('click', clickCue)
    return () => { clearInterval(timer); window.removeEventListener('keydown', key); document.removeEventListener('click', clickCue) }
  }, [])

  useEffect(() => {
    document.documentElement.lang = 'fr'
    document.documentElement.dir = 'ltr'
    document.documentElement.dataset.theme = delta.settings.theme
  }, [delta.settings.theme])

  const state = useMemo(() => ({
    employees: [...SEED.employees.filter(e => e.active !== false), ...delta.addedRoster],
    removedEmployees: SEED.removedEmployees,
    attendance: [...SEED.attendance, ...delta.importedAttendance],
    overtime: [...SEED.overtime, ...delta.importedOvertime],
    pointage: delta.pointage || [],
    livePunches: delta.livePunches,
    notes: delta.notes,
    resolvedAnomalies: delta.resolvedAnomalies,
    excludedRowUids: delta.excludedRowUids,
    settings: delta.settings
  }), [delta])

  const ds = useMemo(() => computeDataset(state), [state])
  const L = 'fr'
  const cycleKey = ds.cycles.some(c => c.key === delta.settings.cycle)
    ? delta.settings.cycle : (ds.cycles[ds.cycles.length - 1]?.key || '2026-12')
  const setSettings = s => setDelta(d => ({ ...d, settings: { ...d.settings, ...s } }))
  const setSelected = name => { setSelectedEmp(name); setPalette(false) }
  const isAdmin = session?.role === 'admin'
  const visibleNav = NAV.filter(n => !n[3] || isAdmin)

  const resolve = a => {
    if (a.type === 'roster') {
      const exists = state.employees.find(e => e.name === a.employeeName)
      if (!exists) setDelta(d => ({ ...d, addedRoster: [...d.addedRoster, {
        id: 200 + d.addedRoster.length, name: a.employeeName, inRoster: true,
        rosterOrder: null, manager: 'M. Ahmed RADI', site: 'DÉPÔT A6'
      }] }))
    }
    if (a.type === 'duplicate') setDelta(d => ({ ...d, excludedRowUids: [...d.excludedRowUids, a.rowUid] }))
    setDelta(d => ({ ...d, resolvedAnomalies: [...d.resolvedAnomalies, a.id] }))
  }
  const resolveAll = type => {
    const items = ds.anomalies.filter(a => a.type === type)
    if (type === 'roster') {
      const existing = new Set(state.employees.map(e => e.name))
      const add = items.filter(a => a.employeeName && !existing.has(a.employeeName)).map((a, i) => ({
        id: 200 + delta.addedRoster.length + i, name: a.employeeName, inRoster: true,
        rosterOrder: null, manager: 'M. Ahmed RADI', site: 'DÉPÔT A6'
      }))
      setDelta(d => ({ ...d, addedRoster: [...d.addedRoster, ...add] }))
    }
    if (type === 'duplicate') {
      const uids = items.map(a => a.rowUid).filter(Boolean)
      setDelta(d => ({ ...d, excludedRowUids: [...d.excludedRowUids, ...uids] }))
    }
    setDelta(d => ({ ...d, resolvedAnomalies: [...d.resolvedAnomalies, ...items.map(a => a.id)] }))
  }
  const setLivePunches = fn => setDelta(d => ({ ...d, livePunches: typeof fn === 'function' ? fn(d.livePunches) : fn }))
  const setNotes = (name, text) => setDelta(d => ({ ...d, notes: { ...d.notes, [name]: text } }))
  const onSaveOvertime = rows => setDelta(d => ({ ...d, importedOvertime: [...d.importedOvertime, ...rows] }))
  const onDeleteOvertime = uid => setDelta(d => ({ ...d, importedOvertime: d.importedOvertime.filter(r => r.sourceRow !== uid) }))
  const onSaveAttendance = rows => setDelta(d => ({ ...d, importedAttendance: [...d.importedAttendance, ...rows] }))
  const setArchives = fn => setDelta(d => ({ ...d, archives: typeof fn === 'function' ? fn(d.archives) : fn }))
  const setPointage = fn => setDelta(d => ({ ...d, pointage: typeof fn === 'function' ? fn(d.pointage || []) : fn }))
  const setPaieProfiles = fn => setDelta(d => ({ ...d, paieProfiles: typeof fn === 'function' ? fn(d.paieProfiles || {}) : fn }))
  const setBulletins = fn => setDelta(d => ({ ...d, bulletins: typeof fn === 'function' ? fn(d.bulletins || []) : fn }))
  const resetAll = () => {
    if (window.confirm('Effacer toutes les modifications locales ?')) setDelta(EMPTY_DELTA)
  }

  const go = v => {
    if (v === 'acces' && !isAdmin) return
    setView(v)
    if (window.location.hash !== `#${v}`) window.location.hash = v
    setMenuOpen(false)
    setPalette(false)
  }
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace('#', '')
      if (NAV.some(n => n[0] === h) && (h !== 'acces' || isAdmin)) setView(h)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [isAdmin])
  const result = useMemo(() => cmdResult ? runCommand(cmdResult, ds, L) : null, [cmdResult, ds, L])
  const suggestions = [
    'Qui a le plus d’heures supplémentaires ?',
    'Profil RADI Ahmed',
    'Combien d’heures en octobre ?',
    'Indice d’équité',
    'Radar d’anomalies'
  ]

  if (!session) return <Login onAuthenticated={s => { play('success'); setSession(s); setView('overview') }} />

  const props = { ds, lang: L, state, settings: delta.settings, setSettings, go, setSelected, now, session }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand" onClick={() => go('overview')}>
          <img src="/logo.png" alt="Espace Équipements" className="brand-logo" />
          <div><strong>ESPACE <em>ÉQUIPEMENTS</em></strong><small>DÉPÔT A6 · RH</small></div>
        </div>
        <nav className="nav">
          {visibleNav.map(([id, label, Icon]) => (
            <button key={id} className={`nav-item ${view === id ? 'on' : ''}`} onClick={() => go(id)} title={label}>
              <Icon size={18} />
              <span>{label}</span>
              {id === 'anomalies' && ds.anomalies.length > 0 && <em className="nav-badge">{ds.anomalies.length}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="side-status"><span className="live-dot" /><span>{cloudMode ? 'Cloud actif · partagé' : 'Actif · données locales'}</span></div>
          <small>Resp. : M. Ahmed RADI</small>
          <small>Cycle : 23 → 22</small>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setMenuOpen(v => !v)}><Menu size={19} /></button>
          <div className="nav-pill">
            {visibleNav.map(([id, label]) => (
              <button key={id} className={view === id ? 'on' : ''} onClick={() => go(id)}>{label}</button>
            ))}
          </div>
          <div className="topbar-title">
            <strong>{visibleNav.find(n => n[0] === view)?.[1]}</strong>
            <span>DÉPÔT A6</span>
          </div>
          <div className="topbar-actions">
            <button className="btn primary small top-saisie" onClick={() => go('saisie')}><Plus size={14} /> Nouvelle saisie</button>
            <button className="cmd-trigger" onClick={() => setPalette(true)}>
              <Search size={15} /><span>Interroger les données…</span><kbd>Ctrl K</kbd>
            </button>
            <select className="select cycle-select" value={cycleKey} onChange={e => setSettings({ cycle: e.target.value })} title="Choisir le cycle">
              {ds.cycles.map(c => <option key={c.key} value={c.key}>{c.key} · {c.label}</option>)}
            </select>
            <SoundToggle />
            <button className="icon-btn" onClick={() => setSettings({ theme: delta.settings.theme === 'dark' ? 'light' : 'dark' })} title="Thème">
              {delta.settings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button className="icon-btn" onClick={() => exportCompanyWorkbook(state)} title="Exporter le classeur Excel A6"><Download size={17} /></button>
            <button className="icon-btn notif" onClick={() => go('anomalies')} title="Anomalies">
              <Bell size={17} />{ds.anomalies.length > 0 && <i>{ds.anomalies.length > 99 ? '99+' : ds.anomalies.length}</i>}
            </button>
            <div className="user-chip" title={`Session : ${session.name} (${session.role})`}>
              <ShieldCheck size={14} />
              <span>{session.name}</span>
              {isAdmin && <em>Admin</em>}
            </div>
            <button className="icon-btn" onClick={async () => { await logout(); setSession(null); setView('overview') }} title="Déconnexion"><LogOut size={17} /></button>
          </div>
        </header>

        <main className="content">
          {view === 'overview' && <Overview {...props} />}
          {view === 'saisie' && <Saisie {...props} onSaveOvertime={onSaveOvertime} onDeleteOvertime={onDeleteOvertime} onSaveAttendance={onSaveAttendance} />}
          {view === 'pointage' && <Pointage {...props} setPointage={setPointage} />}
          {view === 'paie' && <Paie {...props} setPaieProfiles={setPaieProfiles} bulletins={delta.bulletins} setBulletins={setBulletins} cycleKey={cycleKey} />}
          {view === 'fiches' && <Fiches {...props} archives={delta.archives} setArchives={setArchives} />}
          {view === 'team' && <Team {...props} notes={delta.notes} setNotes={setNotes} />}
          {view === 'cycles' && <Cycles {...props} cycleKey={cycleKey} />}
          {view === 'pulse' && <Pulse {...props} livePunches={delta.livePunches} setLivePunches={setLivePunches} />}
          {view === 'anomalies' && <AnomaliesView ds={ds} resolve={resolve} resolveAll={resolveAll} />}
          {view === 'intelligence' && <IntelligenceView ds={ds} setSelected={setSelected} focus="all" />}
          {view === 'simulator' && <SimulatorView ds={ds} />}
          {view === 'data' && <DataCenter {...props} setDelta={setDelta} resetAll={resetAll} />}
          {syncMsg && <div className="inline-err">{syncMsg}</div>}
          {view === 'acces' && isAdmin && <AccessAdmin ds={ds} cloudMode={cloudMode} onCloudChange={v => setCloudMode(v)} />}
        </main>
      </div>

      <nav className="mobile-bottom-nav">
        {MOBILE_NAV.map(([id, label, Icon]) => (
          <button key={id} className={view === id ? 'on' : ''} onClick={() => go(id)}><Icon size={20} /><span>{label}</span></button>
        ))}
        <button onClick={() => setMenuOpen(v => !v)}><Menu size={20} /><span>Plus</span></button>
      </nav>

      <EmployeeDrawer emp={selectedEmp ? ds.employees.find(e => e.name === selectedEmp) : null}
        ds={ds} onClose={() => setSelectedEmp(null)} notes={delta.notes} setNotes={setNotes} />

      {palette && (
        <div className="modal-overlay" onClick={() => setPalette(false)}>
          <div className="palette" onClick={e => e.stopPropagation()}>
            <div className="palette-input">
              <Command size={17} />
              <input autoFocus value={query} onChange={e => { setQuery(e.target.value); setCmdResult(e.target.value) }}
                onKeyDown={e => { if (e.key === 'Enter' && result?.action) go(result.action) }}
                placeholder="Posez une question : top heures, profil RADI…" />
              <button className="icon-btn tiny" onClick={() => setPalette(false)}><X size={15} /></button>
            </div>
            {!query.trim() && <div className="palette-suggest">
              <span className="t-label">Suggestions</span>
              {suggestions.map(s => <button key={s} onClick={() => { setQuery(s); setCmdResult(s) }}><Search size={13} /> {s}</button>)}
            </div>}
            {result && <div className="palette-result">
              <div className="pr-head">
                <div><h3>{result.title}</h3><p>{result.subtitle}</p></div>
                {result.metric && <div className="pr-metric"><strong>{result.metric}</strong><span>{result.metricLabel}</span></div>}
              </div>
              {result.rows?.length > 0 && <div className="pr-rows">{result.rows.map((r, i) => <div key={i}>{r}</div>)}</div>}
              {result.action && <button className="btn small" onClick={() => {
                if (result.action === 'employee' && result.employee) setSelectedEmp(result.employee.name)
                else go(result.action)
              }}>Ouvrir <CornerDownLeft size={13} /></button>}
            </div>}
          </div>
        </div>
      )}
    </div>
  )
}
