import React, { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, Users, CalendarRange, Radio, Radar, Sparkles, SlidersHorizontal,
  Database, Command, Search, Sun, Moon, X, CornerDownLeft, Menu, Bell, Download
} from 'lucide-react'
import { SEED } from './data/seed'
import { computeDataset } from './lib/engine'
import { runCommand } from './lib/nlp'
import { t } from './lib/ui'
import { exportWorkbook } from './lib/io'
import Overview from './views/Overview'
import Team, { EmployeeDrawer } from './views/Team'
import Cycles from './views/Cycles'
import Pulse from './views/Pulse'
import { AnomaliesView, IntelligenceView, SimulatorView } from './views/Intelligence'
import DataCenter from './views/DataCenter'

const DELTA_KEY = 'a6pulse-delta-v3'
const EMPTY_DELTA = {
  livePunches: [], notes: {}, resolvedAnomalies: [], excludedRowUids: [],
  addedRoster: [], importedOvertime: [], importedAttendance: [],
  settings: { rate: 45, lang: 'fr', theme: 'light', cycle: '2026-11' }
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
  const p = new URLSearchParams(window.location.search)
  const lang = p.get('lang'), theme = p.get('theme')
  if (!['ar', 'fr'].includes(lang) && !['dark', 'light'].includes(theme)) return delta
  return { ...delta, settings: { ...delta.settings, ...(lang ? { lang } : {}), ...(theme ? { theme } : {}) } }
}

const NAV = [
  ['overview', 'لوحة القيادة', 'Tableau de bord', LayoutDashboard],
  ['team', 'الفريق', 'Effectif', Users],
  ['cycles', 'دورات الرواتب', 'Cycles de paie', CalendarRange],
  ['pulse', 'نبض الموقع', 'Pulse du site', Radio],
  ['anomalies', 'رادار الشذوذ', 'Radar d’anomalies', Radar],
  ['intelligence', 'الذكاء والتنبؤ', 'Intelligence', Sparkles],
  ['simulator', 'محاكي السيناريوهات', 'Simulateur', SlidersHorizontal],
  ['data', 'البيانات', 'Données', Database]
]

export default function App() {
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

  useEffect(() => {
    try { localStorage.setItem(DELTA_KEY, JSON.stringify(delta)) } catch {}
  }, [delta])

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
    window.addEventListener('keydown', key)
    return () => { clearInterval(timer); window.removeEventListener('keydown', key) }
  }, [])

  useEffect(() => {
    document.documentElement.lang = delta.settings.lang
    document.documentElement.dir = delta.settings.lang === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.dataset.theme = delta.settings.theme
  }, [delta.settings.lang, delta.settings.theme])

  const state = useMemo(() => ({
    employees: [...SEED.employees, ...delta.addedRoster],
    attendance: [...SEED.attendance, ...delta.importedAttendance],
    overtime: [...SEED.overtime, ...delta.importedOvertime],
    livePunches: delta.livePunches,
    notes: delta.notes,
    resolvedAnomalies: delta.resolvedAnomalies,
    excludedRowUids: delta.excludedRowUids,
    settings: delta.settings
  }), [delta])

  const ds = useMemo(() => computeDataset(state), [state])
  const L = delta.settings.lang
  const cycleKey = ds.cycles.some(c => c.key === delta.settings.cycle)
    ? delta.settings.cycle : (ds.cycles[ds.cycles.length - 1]?.key || '2026-11')
  const setSettings = s => setDelta(d => ({ ...d, settings: { ...d.settings, ...s } }))
  const setSelected = name => { setSelectedEmp(name); setPalette(false) }

  const resolve = a => {
    if (a.type === 'roster') {
      const exists = state.employees.find(e => e.name === a.employeeName)
      if (!exists) setDelta(d => ({ ...d, addedRoster: [...d.addedRoster, {
        id: 200 + d.addedRoster.length, name: a.employeeName, inRoster: true,
        rosterOrder: null, manager: 'M. Ahmed RADI', site: 'A6- Magasin'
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
        rosterOrder: null, manager: 'M. Ahmed RADI', site: 'A6- Magasin'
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
  const resetAll = () => {
    if (window.confirm(t(L, 'هل تريد حذف كل التعديلات المحلية والعودة للبيانات الأصلية؟', 'Effacer toutes les modifications locales ?'))) {
      setDelta(EMPTY_DELTA)
    }
  }

  const go = v => {
    setView(v)
    if (window.location.hash !== `#${v}`) window.location.hash = v
    setMenuOpen(false)
    setPalette(false)
  }
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace('#', '')
      if (NAV.some(n => n[0] === h)) setView(h)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const result = useMemo(() => cmdResult ? runCommand(cmdResult, ds, L) : null, [cmdResult, ds, L])
  const suggestions = [
    t(L, 'من أكثر من عمل ساعات إضافية؟', 'Qui a le plus d’heures supplémentaires ?'),
    t(L, 'تقرير RADI Ahmed', 'Profil RADI Ahmed'),
    t(L, 'كم ساعة في أكتوبر؟', 'Combien d’heures en octobre ?'),
    t(L, 'مؤشر العدالة', 'Indice d’équité'),
    t(L, 'رادار الشذوذ', 'Radar d’anomalies')
  ]

  const props = { ds, lang: L, state, settings: delta.settings, setSettings, go, setSelected, now }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand" onClick={() => go('overview')}>
          <div className="brand-mark"><span className="pulse-line" /></div>
          <div><strong>A6 <em>Pulse</em></strong><small>A6- Magasin · RH</small></div>
        </div>
        <nav className="nav">
          {NAV.map(([id, ar, fr, Icon]) => (
            <button key={id} className={`nav-item ${view === id ? 'on' : ''}`} onClick={() => go(id)} title={t(L, ar, fr)}>
              <Icon size={18} />
              <span>{t(L, ar, fr)}</span>
              {id === 'anomalies' && ds.anomalies.length > 0 && <em className="nav-badge">{ds.anomalies.length}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="side-status"><span className="live-dot" /><span>{t(L, 'متصل · بيانات محلية', 'Actif · données locales')}</span></div>
          <small>{t(L, 'المسؤول: M. Ahmed RADI', 'Resp. : M. Ahmed RADI')}</small>
          <small>{t(L, 'الدورة: 23 → 22', 'Cycle : 23 → 22')}</small>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setMenuOpen(v => !v)}><Menu size={19} /></button>
          <div className="nav-pill">
            {NAV.map(([id, ar, fr]) => (
              <button key={id} className={view === id ? 'on' : ''} onClick={() => go(id)}>{t(L, ar, fr)}</button>
            ))}
          </div>
          <div className="topbar-title">
            <strong>{t(L, NAV.find(n => n[0] === view)?.[1], NAV.find(n => n[0] === view)?.[2])}</strong>
            <span>A6- Magasin</span>
          </div>
          <div className="topbar-actions">
            <button className="cmd-trigger" onClick={() => setPalette(true)}>
              <Search size={15} /><span>{t(L, 'اسأل البيانات…', 'Interroger les données…')}</span><kbd>Ctrl K</kbd>
            </button>
            <select className="select cycle-select" value={cycleKey} onChange={e => setSettings({ cycle: e.target.value })}
              title={t(L, 'اختر دورة الرواتب', 'Choisir le cycle')}>
              {ds.cycles.map(c => <option key={c.key} value={c.key}>{c.key} · {c.label}</option>)}
            </select>
            <div className="lang-switch" aria-label="Langue / اللغة">
              <button className={L === 'ar' ? 'on' : ''} onClick={() => setSettings({ lang: 'ar' })}>ع</button>
              <button className={L === 'fr' ? 'on' : ''} onClick={() => setSettings({ lang: 'fr' })}>FR</button>
            </div>
            <button className="icon-btn" onClick={() => setSettings({ theme: delta.settings.theme === 'dark' ? 'light' : 'dark' })}
              title={t(L, 'المظهر', 'Thème')}>{delta.settings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
            <button className="icon-btn" onClick={() => exportWorkbook(state, null, null)} title={t(L, 'تصدير Excel', 'Exporter Excel')}><Download size={17} /></button>
            <button className="icon-btn notif" onClick={() => go('anomalies')} title={t(L, 'الشذوذات', 'Anomalies')}>
              <Bell size={17} />{ds.anomalies.length > 0 && <i>{ds.anomalies.length > 99 ? '99+' : ds.anomalies.length}</i>}
            </button>
          </div>
        </header>

        <main className="content">
          {view === 'overview' && <Overview {...props} />}
          {view === 'team' && <Team {...props} notes={delta.notes} setNotes={setNotes} />}
          {view === 'cycles' && <Cycles {...props} cycleKey={cycleKey} />}
          {view === 'pulse' && <Pulse {...props} livePunches={delta.livePunches} setLivePunches={setLivePunches} />}
          {view === 'anomalies' && <AnomaliesView ds={ds} lang={L} resolve={resolve} resolveAll={resolveAll} />}
          {view === 'intelligence' && <IntelligenceView ds={ds} lang={L} setSelected={setSelected} focus="all" />}
          {view === 'simulator' && <SimulatorView ds={ds} lang={L} />}
          {view === 'data' && <DataCenter {...props} setDelta={setDelta} resetAll={resetAll} />}
        </main>
      </div>

      <EmployeeDrawer emp={selectedEmp ? ds.employees.find(e => e.name === selectedEmp) : null}
        ds={ds} lang={L} onClose={() => setSelectedEmp(null)} notes={delta.notes} setNotes={setNotes} />

      {palette && (
        <div className="modal-overlay" onClick={() => setPalette(false)}>
          <div className="palette" onClick={e => e.stopPropagation()}>
            <div className="palette-input">
              <Command size={17} />
              <input autoFocus value={query} onChange={e => { setQuery(e.target.value); setCmdResult(e.target.value) }}
                onKeyDown={e => { if (e.key === 'Enter' && result?.action) go(result.action) }}
                placeholder={t(L, 'اكتب سؤالاً: من الأكثر عملاً؟ تقرير RADI…', 'Posez une question : top heures, profil RADI…')} />
              <button className="icon-btn tiny" onClick={() => setPalette(false)}><X size={15} /></button>
            </div>
            {!query.trim() && <div className="palette-suggest">
              <span className="t-label">{t(L, 'اقتراحات', 'Suggestions')}</span>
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
              }}>{t(L, 'فتح التفاصيل', 'Ouvrir')} <CornerDownLeft size={13} /></button>}
            </div>}
          </div>
        </div>
      )}
    </div>
  )
}
