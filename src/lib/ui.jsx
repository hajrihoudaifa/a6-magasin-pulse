import React from 'react'

export const t = (lang, ar, fr) => lang === 'fr' ? fr : ar

export function Card({ children, className = '', ...rest }) {
  return <div className={`card ${className}`} {...rest}>{children}</div>
}

export function SectionTitle({ ar, fr, lang, hint, right }) {
  return (
    <div className="section-title">
      <div>
        <h2>{t(lang, ar, fr)}</h2>
        {hint && <p>{hint}</p>}
      </div>
      {right}
    </div>
  )
}

export function Stat({ label, value, sub, icon: Icon, tone = 'teal', spark, onClick }) {
  return (
    <div className={`stat-card tone-${tone} ${onClick ? 'clickable' : ''}`} onClick={onClick}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {Icon && <span className="stat-icon"><Icon size={16} /></span>}
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-bottom">
        <span className="stat-sub">{sub}</span>
        {spark}
      </div>
    </div>
  )
}

export function Badge({ children, tone = 'teal', dot = false }) {
  return <span className={`badge badge-${tone}`}>{dot && <i className="badge-dot" />}{children}</span>
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>
}
