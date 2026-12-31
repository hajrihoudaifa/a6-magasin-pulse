import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, Scale, TrendingUp, Sparkles, Wand2, SlidersHorizontal, ArrowRight, ShieldCheck, Flame, Zap } from 'lucide-react'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { LorenzChart, ForecastChart, BarList, Heatmap, RadarChart } from '../components/Charts'
import { fmtHours, simulate } from '../lib/engine'
import { archetypeBadge } from './Team'

export function AnomaliesView({ ds, lang, resolve, resolveAll }) {
  const L = lang
  const [sev, setSev] = useState('all')
  const list = ds.anomalies.filter(a => sev === 'all' || a.severity === sev)
  const counts = {
    high: ds.anomalies.filter(a => a.severity === 'high').length,
    medium: ds.anomalies.filter(a => a.severity === 'medium').length,
    low: ds.anomalies.filter(a => a.severity === 'low').length
  }
  const types = [...new Set(ds.anomalies.map(a => a.type))]
  const typeLabel = {
    overnight: ['Formule nuit négative'],
    inverted: ['Dates inversées'],
    duplicate: ['Doublons'],
    flag: ['Annotations'],
    statut: ['Statut manquant'],
    missing: ['Horaires manquants'],
    roster: ['Hors Effectif'],
    label: ['Libellé erroné']
  }

  return (
    <div className="view">
      <SectionTitle fr="Radar d’anomalies"
        hint={'Analyse automatique de toutes les lignes — correction en un clic'}
        right={<Badge tone="rose">{ds.anomalies.length} {'ouverts'}</Badge>} />

      <div className="kpi-grid four">
        <Card className="mini-stat"><AlertTriangle size={16} className="t-rose" /><strong>{counts.high}</strong><span>{'Priorité haute'}</span></Card>
        <Card className="mini-stat"><AlertTriangle size={16} className="t-amber" /><strong>{counts.medium}</strong><span>{'Moyenne'}</span></Card>
        <Card className="mini-stat"><ShieldCheck size={16} className="t-blue" /><strong>{counts.low}</strong><span>{'Basse'}</span></Card>
        <Card className="mini-stat"><CheckCircle2 size={16} className="t-teal" /><strong>{ds.anomalies.length}</strong><span>{'En attente'}</span></Card>
      </div>

      <Card className="pad">
        <div className="toolbar tight">
          <div className="pill-group">
            {[['all', 'Tous'], ['high', 'Haute'], ['medium', 'Moyenne'], ['low', 'Basse']].map(([k, label]) => (
              <button key={k} className={`pill ${sev === k ? 'on' : ''}`} onClick={() => setSev(k)}>{label}</button>
            ))}
          </div>
          <div className="pill-group">
            {types.map(tp => (
              <button key={tp} className="pill small" onClick={() => resolveAll(tp)}>
                <CheckCircle2 size={12} /> {'Résoudre'}: {typeLabel[tp]?.[0] || tp}
              </button>
            ))}
          </div>
        </div>

        <div className="anomaly-list">
          {list.map(a => (
            <div key={a.id} className={`anomaly-item sev-${a.severity}`}>
              <div className="anomaly-icon"><AlertTriangle size={16} /></div>
              <div className="anomaly-content">
                <div className="anomaly-title">
                  <strong>{a.titleFr}</strong>
                  <span className="ref">{a.ref}</span>
                </div>
                <p>{a.detail}</p>
              </div>
              <button className="btn small" onClick={() => resolve(a)}><CheckCircle2 size={13} /> {a.fixFr}</button>
            </div>
          ))}
          {!list.length && <Empty>{'Aucune anomalie dans cette catégorie ✨'}</Empty>}
        </div>
      </Card>
    </div>
  )
}

export function IntelligenceView({ ds, lang, setSelected, focus = 'all' }) {
  const L = lang
  const archetypes = ['backbone', 'clutch', 'night', 'multi', 'steady', 'reserve'].map(a => {
    const group = ds.employees.filter(e => e.dna.archetype === a)
    return { name: group[0]?.dna['archetypeFr'] || a, value: group.length, value2: group.reduce((s, e) => s + e.otHours, 0), group }
  })
  const topFatigue = [...ds.employees].filter(e => e.otHours > 0).sort((a, b) => b.fatigue - a.fatigue).slice(0, 7)

  return (
    <div className="view">
      <SectionTitle fr="Intelligence analytique · Au-delà des chiffres"
        hint={'Équité, prévision, empreinte temps et densité horaire'} />

      <div className="grid-2">
        <Card className="pad">
          <SectionTitle fr="Indice d’équité · Courbe de Lorenz"
            hint={'Ligne pointillée = idéal ; courbe = réel'} />
          <div className="fairness-body">
            <LorenzChart points={ds.lorenzPoints} gini={ds.gini} />
            <div className="fairness-note">
              <Badge tone={ds.gini > 0.4 ? 'amber' : 'teal'}>{ds.gini > 0.4 ? 'Forte concentration' : 'Distribution équilibrée'}</Badge>
              <p>{`${Math.round(ds.lorenzPoints[Math.floor(ds.lorenzPoints.length / 2)]?.y * 100 || 0)} % des heures pour la moitié la moins active`}</p>
              {ds.rebalance && <div className="suggestion">
                <Wand2 size={15} />
                <span>{`Transférer ${fmtHours(ds.rebalance.hours)} h de ${ds.rebalance.from} vers ${ds.rebalance.to} → Gini ${ds.rebalance.after.toFixed(3)}`}</span>
              </div>}
            </div>
          </div>
        </Card>

        <Card className="pad">
          <SectionTitle fr="Indice de fatigue & continuité"
            hint={'Séries consécutives + nuits + 14 derniers jours'} />
          <BarList items={topFatigue.map(e => ({ name: e.name, value: e.fatigue, color: e.fatigue > 65 ? 'var(--rose)' : e.fatigue > 45 ? 'var(--amber)' : 'var(--teal)' }))}
            suffix="/100" onClick={it => setSelected(it.name)} />
        </Card>
      </div>

      <Card className="pad" id="forecast-section">
        <SectionTitle fr="Moteur de prévision · 30 jours"
          hint={'Moyenne mobile + saisonnalité + tendance'}
          right={<div className="btn-row">
            <Badge tone="blue">{'Tendance'}: {ds.forecast.trend > 0 ? '+' : ''}{ds.forecast.trend}%</Badge>
            <Badge tone="amber">{'Pression fin de cycle'}: {ds.forecast.pressure > 0 ? '+' : ''}{ds.forecast.pressure}%</Badge>
          </div>} />
        <ForecastChart history={ds.daily} points={ds.forecast.points} />
        <div className="forecast-foot">
          <div><span>{'Charge estimée'}</span><strong>{fmtHours(ds.forecast.nextCycleEstimate)} h</strong></div>
          <div><span>{'Moy. journalière'}</span><strong>{fmtHours(ds.forecast.recentMean)} h</strong></div>
          <div><span>{'Écart-type'}</span><strong>{fmtHours(ds.forecast.sd)} h</strong></div>
        </div>
      </Card>

      <div className="grid-2">
        <Card className="pad">
          <SectionTitle fr="Galerie des empreintes temps"
            hint={'Typologie comportementale automatique'} />
          <div className="archetype-grid">
            {archetypes.map((a, i) => (
              <div key={i} className="archetype-card">
                <div className="arch-top"><Sparkles size={14} /><strong>{a.name}</strong><span className="mono">{a.value}</span></div>
                <small>{fmtHours(a.value2)} h · {Math.round(a.value2 / (ds.totalHours || 1) * 100)}%</small>
              </div>
            ))}
          </div>
        </Card>

        <Card className="pad">
          <SectionTitle fr="Densité · Jours & heures de pointe" />
          <Heatmap grid={ds.heatmap} />
        </Card>
      </div>
    </div>
  )
}

export function SimulatorView({ ds, lang }) {
  const L = lang
  const [capHours, setCapHours] = useState(160)
  const [rate, setRate] = useState(45)
  const [extraWorkers, setExtraWorkers] = useState(0)
  const [redistribute, setRedistribute] = useState(true)
  const sim = simulate(null, ds, { capHours, rate, extraWorkers, redistribute })

  return (
    <div className="view">
      <SectionTitle fr="Simulateur de scénarios · Et si ?"
        hint={'Testez un plafond, une redistribution ou un renfort avant de décider'} />

      <div className="grid-sim">
        <Card className="pad">
          <h3 className="panel-h"><SlidersHorizontal size={17} /> {'Paramètres'}</h3>
          <div className="slider-block">
            <label>{'Plafond d’heures / collaborateur'} <strong>{capHours} h</strong></label>
            <input type="range" min="20" max="400" step="10" value={capHours} onChange={e => setCapHours(Number(e.target.value))} className="range" />
          </div>
          <div className="slider-block">
            <label>{'Taux horaire (MAD)'} <strong>{rate} MAD</strong></label>
            <input type="range" min="10" max="150" step="5" value={rate} onChange={e => setRate(Number(e.target.value))} className="range" />
          </div>
          <div className="slider-block">
            <label>{'Renforts temps plein'} <strong>+{extraWorkers}</strong></label>
            <input type="range" min="0" max="10" value={extraWorkers} onChange={e => setExtraWorkers(Number(e.target.value))} className="range" />
          </div>
          <label className="switch-row">
            <input type="checkbox" checked={redistribute} onChange={e => setRedistribute(e.target.checked)} />
            <span>{'Redistribuer le surplus vers les moins chargés'}</span>
          </label>
          <div className="sim-alert">
            <Zap size={15} />
            <span>{`${sim.overloaded} collaborateurs dépassent ce plafond`}</span>
          </div>
        </Card>

        <Card className="pad">
          <h3 className="panel-h"><TrendingUp size={17} /> {'Résultat projeté'}</h3>
          <div className="sim-grid">
            <div className="sim-kpi"><span>{'Heures réelles'}</span><strong>{fmtHours(sim.baseTotal)} h</strong></div>
            <div className="sim-kpi"><span>{'Heures simulées'}</span><strong className="t-teal">{fmtHours(sim.projectedHours)} h</strong></div>
            <div className="sim-kpi"><span>{'Coût actuel'}</span><strong>{Math.round(sim.baseCost).toLocaleString('fr-FR')} MAD</strong></div>
            <div className="sim-kpi"><span>{'Coût projeté'}</span><strong className="t-blue">{Math.round(sim.projectedCost).toLocaleString('fr-FR')} MAD</strong></div>
          </div>
          <div className="compare-bars">
            <div><span>{'Gini avant'}</span><div className="track"><i style={{ width: `${sim.giniBefore * 100}%` }} /></div><strong>{sim.giniBefore.toFixed(3)}</strong></div>
            <div><span>{'Gini après'}</span><div className="track"><i style={{ width: `${sim.giniAfter * 100}%`, background: 'var(--teal)' }} /></div><strong>{sim.giniAfter.toFixed(3)}</strong></div>
          </div>
          <div className="sim-verdict">
            {sim.savings > 0
              ? <span className="ok"><CheckCircle2 size={15} /> {`Économie estimée ${Math.round(sim.savings).toLocaleString('fr-FR')} MAD, équité améliorée de ${(sim.giniBefore - sim.giniAfter).toFixed(3)}`}</span>
              : <span className="warn"><Flame size={15} /> {'Ce scénario ne réduit pas la charge'}</span>}
          </div>
        </Card>
      </div>
    </div>
  )
}
