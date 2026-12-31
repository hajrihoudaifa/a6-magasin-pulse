import React, { useState } from 'react'

const V = 'var(--blue)'
const V2 = 'var(--teal)'
const V3 = 'var(--lime)'
const GRID = 'var(--line-strong)'
const MUTED = 'var(--muted)'

export function MiniSpark({ values, color = V, height = 34, width = 110 }) {
  if (!values?.length) return null
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * width},${height - 3 - ((v - min) / span) * (height - 8)}`).join(' ')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="spark">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function AreaChart({ data, height = 220, color = V, label = '' }) {
  const [hover, setHover] = useState(null)
  if (!data?.length) return <div className="empty">—</div>
  const W = 760, H = height, pad = { l: 38, r: 12, t: 14, b: 26 }
  const max = Math.max(...data.map(d => d.hours), 1) * 1.15
  const x = i => pad.l + (i / Math.max(1, data.length - 1)) * (W - pad.l - pad.r)
  const y = v => H - pad.b - (v / max) * (H - pad.t - pad.b)
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.hours).toFixed(1)}`).join(' ')
  const area = `${line} L${x(data.length - 1).toFixed(1)},${H - pad.b} L${x(0).toFixed(1)},${H - pad.b} Z`
  const gid = `ag-${color.replace(/[^a-z]/gi, '')}-${label.replace(/[^a-z0-9]/gi, '')}`
  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" preserveAspectRatio="none"
        onMouseLeave={() => setHover(null)} onMouseMove={e => {
          const rect = e.currentTarget.getBoundingClientRect()
          const rel = (e.clientX - rect.left) / rect.width * W
          const idx = Math.round((rel - pad.l) / (W - pad.l - pad.r) * (data.length - 1))
          setHover(Math.max(0, Math.min(data.length - 1, idx)))
        }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map(f => (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y(max * f)} y2={y(max * f)} stroke={GRID} strokeDasharray="3 5" />
            <text x={pad.l - 6} y={y(max * f) + 3} textAnchor="end" fill={MUTED} fontSize="9">{Math.round(max * f)}</text>
          </g>
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke={color} strokeOpacity="0.45" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(data[hover].hours)} r="4.5" fill={color} stroke="var(--card)" strokeWidth="2" />
          </g>
        )}
        {data.filter((_, i) => i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 6) === 0).map((d, i, arr) => null)}
        {[0, Math.floor(data.length / 4), Math.floor(data.length / 2), Math.floor(3 * data.length / 4), data.length - 1].map(i => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fill={MUTED} fontSize="9">
            {data[i].date.slice(5)}
          </text>
        ))}
      </svg>
      {hover != null && (
        <div className="chart-tip" style={{ left: `${Math.min(82, Math.max(6, (x(hover) / W) * 100))}%` }}>
          <strong>{data[hover].date}</strong><br />
          {data[hover].hours.toFixed(1)} h · {data[hover].sessions} {label}
        </div>
      )}
    </div>
  )
}

export function RadarChart({ axes, size = 230, lang = 'ar' }) {
  const keys = [
    ['volume', 'الحجم', 'Volume'],
    ['consistency', 'الانتظام', 'Régularité'],
    ['versatility', 'التنوع', 'Polyvalence'],
    ['urgency', 'الاستعجال', 'Urgence'],
    ['endurance', 'التحمّل', 'Endurance']
  ].map(k => [k[0], lang === 'fr' ? k[2] : k[1]])
  const cx = size / 2, cy = size / 2, R = size * 0.34
  const pt = (i, v) => {
    const ang = -Math.PI / 2 + i * (2 * Math.PI / 5)
    return [cx + Math.cos(ang) * R * v, cy + Math.sin(ang) * R * v]
  }
  const poly = keys.map((k, i) => pt(i, Math.max(0.06, (axes[k[0]] || 0) / 100)).join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="radar">
      {[0.25, 0.5, 0.75, 1].map(r => (
        <polygon key={r} points={keys.map((_, i) => pt(i, r).join(',')).join(' ')} fill="none" stroke={GRID} strokeWidth="1" />
      ))}
      {keys.map((k, i) => {
        const [ex, ey] = pt(i, 1)
        const [lx, ly] = pt(i, 1.24)
        return (
          <g key={k[0]}>
            <line x1={cx} y1={cy} x2={ex} y2={ey} stroke={GRID} />
            <text x={lx} y={ly + 3} textAnchor="middle" fill={MUTED} fontSize="9.5">{k[1]}</text>
          </g>
        )
      })}
      <polygon points={poly} fill={V} fillOpacity="0.24" stroke={V} strokeWidth="2" />
      {keys.map((k, i) => {
        const [px, py] = pt(i, Math.max(0.06, (axes[k[0]] || 0) / 100))
        return <circle key={k[0]} cx={px} cy={py} r="3.2" fill={V} />
      })}
    </svg>
  )
}

export function LorenzChart({ points, gini, lang = 'ar' }) {
  const W = 300, H = 200, pad = 28
  const x = v => pad + v * (W - pad * 2)
  const y = v => H - pad - v * (H - pad * 2)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)},${y(p.y)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="lorenz">
      <rect x={pad} y={pad} width={W - pad * 2} height={H - pad * 2} fill="none" stroke={GRID} />
      <line x1={pad} y1={H - pad} x2={W - pad} y2={pad} stroke={MUTED} strokeDasharray="4 4" strokeOpacity="0.6" />
      <path d={`M${x(0)},${y(0)} L${x(1)},${y(1)} L${x(1)},${y(0)} Z`} fill={V2} fillOpacity="0.06" />
      <path d={d} fill="none" stroke={V} strokeWidth="2.6" strokeLinecap="round" />
      <text x={W / 2} y={H - 6} textAnchor="middle" fill={MUTED} fontSize="9">{lang === 'fr' ? '% Effectif' : '% العمالة'}</text>
      <text x="10" y={H / 2} textAnchor="middle" fill={MUTED} fontSize="9" transform={`rotate(-90 10 ${H / 2})`}>{lang === 'fr' ? '% Heures' : '% الساعات'}</text>
      <text x={W - pad - 6} y={pad + 16} textAnchor="end" fill={V3} fontSize="11" fontWeight="700">G = {gini.toFixed(3)}</text>
    </svg>
  )
}

export function ForecastChart({ history, points, height = 210, lang = 'ar' }) {
  const all = [...history.slice(-45).map(d => ({ date: d.date, pred: d.hours, low: null, high: null, actual: true })), ...points]
  if (!all.length) return <div className="empty">—</div>
  const W = 760, H = height, pad = { l: 38, r: 12, t: 14, b: 26 }
  const max = Math.max(...all.map(d => d.high || d.pred), 1) * 1.15
  const x = i => pad.l + (i / Math.max(1, all.length - 1)) * (W - pad.l - pad.r)
  const y = v => H - pad.b - (v / max) * (H - pad.t - pad.b)
  const hist = all.map((d, i) => d.actual ? `${i ? 'L' : 'M'}${x(i)},${y(d.pred)}` : '').filter(Boolean).join(' ')
  const split = all.findIndex(d => !d.actual)
  const fc = all.slice(Math.max(0, split - 1)).map((d, i) => `${i ? 'L' : 'M'}${x(Math.max(0, split - 1) + i)},${y(d.pred)}`).join(' ')
  const band = points.map((p, i) => `${x(split + i)},${y(p.high)}`).join(' ') + ' ' +
    [...points].reverse().map((p, i) => `${x(split + points.length - 1 - i)},${y(p.low)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" preserveAspectRatio="none">
      {[0, 0.5, 1].map(f => (
        <line key={f} x1={pad.l} x2={W - pad.r} y1={y(max * f)} y2={y(max * f)} stroke={GRID} strokeDasharray="3 5" />
      ))}
      {split > 0 && <line x1={x(split - 0.5)} x2={x(split - 0.5)} y1={pad.t} y2={H - pad.b} stroke={V3} strokeDasharray="4 4" />}
      <polygon points={band} fill={V3} fillOpacity="0.16" />
      <path d={hist} fill="none" stroke={V} strokeWidth="2.2" />
      <path d={fc} fill="none" stroke={V3} strokeWidth="2.4" strokeDasharray="6 4" />
      <text x={x(split) + 6} y={pad.t + 12} fill={V3} fontSize="10" fontWeight="600">{lang === 'fr' ? 'Prévision →' : '← توقع'}</text>
      {[0, Math.floor(all.length / 3), Math.floor(2 * all.length / 3), all.length - 1].map(i => (
        <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === all.length - 1 ? 'end' : 'middle'} fill={MUTED} fontSize="9">{all[i].date.slice(5)}</text>
      ))}
    </svg>
  )
}

export function Heatmap({ grid, lang = 'ar' }) {
  const days = lang === 'fr' ? ['D', 'L', 'M', 'M', 'J', 'V', 'S'] : ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت']
  const max = Math.max(...grid.flat(), 1)
  return (
    <div className="heatmap">
      <div className="heatmap-grid" style={{ gridTemplateColumns: '34px repeat(24, 1fr)' }}>
        <div />
        {Array.from({ length: 24 }, (_, h) => <div key={h} className="hm-hour" style={{ fontSize: '8px' }}>{h % 3 === 0 ? String(h).padStart(2, '0') : ''}</div>)}
        {grid.map((row, d) => (
          <React.Fragment key={d}>
            <div className="hm-day">{days[d]}</div>
            {row.map((v, h) => {
              const t = v / max
              return <div key={h} className="hm-cell" title={`${days[d]} ${String(h).padStart(2, '0')}:00 · ${v}`}
                style={{ background: v ? `color-mix(in srgb, var(--teal) ${Math.round(18 + t * 82)}%, transparent)` : 'var(--grid)', opacity: v ? 0.55 + t * 0.45 : 0.5 }} />
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}

export function BarList({ items, max, suffix = ' h', onClick, color = V }) {
  const m = max || Math.max(...items.map(i => i.value), 1)
  return (
    <div className="barlist">
      {items.map((it, i) => (
        <button key={it.name + i} className={`barrow ${onClick ? 'clickable' : ''}`} onClick={() => onClick?.(it)}>
          <div className="barrow-top">
            <span className="barrow-name" title={it.name}>{it.name}</span>
            <span className="barrow-val">{typeof it.value === 'number' ? it.value.toFixed(1) : it.value}{suffix}</span>
          </div>
          <div className="barrow-track"><div className="barrow-fill" style={{ width: `${Math.max(2, (it.value / m) * 100)}%`, background: it.color || color }} /></div>
        </button>
      ))}
    </div>
  )
}

export function Donut({ items, total }) {
  const sum = total || items.reduce((a, b) => a + b.value, 0) || 1
  const colors = ['var(--blue)', 'var(--lime)', 'var(--teal)', 'var(--violet)', 'var(--yellow)', 'var(--rose)']
  let acc = 0
  const R = 56, C = 2 * Math.PI * R
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 150 150" className="donut">
        <circle cx="75" cy="75" r={R} fill="none" stroke="var(--grid)" strokeWidth="18" />
        {items.slice(0, 6).map((it, i) => {
          const len = (it.value / sum) * C
          const el = <circle key={i} cx="75" cy="75" r={R} fill="none" stroke={colors[i % colors.length]} strokeWidth="18"
            strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 75 75)" />
          acc += len
          return el
        })}
        <text x="75" y="73" textAnchor="middle" fill="var(--text)" fontSize="17" fontWeight="700">{Math.round(sum)}</text>
        <text x="75" y="90" textAnchor="middle" fill={MUTED} fontSize="9">h</text>
      </svg>
      <div className="donut-legend">
        {items.slice(0, 6).map((it, i) => (
          <div key={i} className="legend-row">
            <span className="dot" style={{ background: colors[i % colors.length] }} />
            <span className="legend-label" title={it.name}>{it.name}</span>
            <strong>{Math.round((it.value / sum) * 100)}%</strong>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Capsule bar chart inspired by the Calescence "Engagement rate" tile */
export function RoundedBars({ items, highlightIndex = -1 }) {
  if (!items?.length) return <div className="empty">—</div>
  const max = Math.max(...items.map(i => i.value), 1)
  const step = max <= 25 ? 10 : max <= 80 ? 25 : max <= 200 ? 50 : max <= 500 ? 100 : 250
  const top = Math.ceil((max * 1.12) / step) * step
  return (
    <div className="round-bars">
      <div className="rb-plot">
        <div className="rb-grid">
          {[1, 0.75, 0.5, 0.25, 0].map(f => (
            <div key={f}><span>{Math.round(top * f)}</span></div>
          ))}
        </div>
        {items.map((it, i) => (
          <div key={it.label + i} className={`rb-col ${i === highlightIndex ? 'active' : ''}`}>
            <span className="rb-tip" style={{ opacity: 0 }}>{it.tip || `${it.value.toFixed(1)} h`}</span>
            <div className="rb-bar" style={{ height: `${Math.max(4, (it.value / top) * 100)}%` }} title={it.tip || `${it.value.toFixed(1)} h`} />
            <span className="rb-label">{it.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
