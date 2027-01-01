import React, { useEffect, useState } from 'react'
import { LockKeyhole, ShieldCheck, ArrowRight, KeyRound, Eye, EyeOff, AlertCircle, CheckCircle2, Cloud, Sparkles, Fingerprint } from 'lucide-react'
import { login, needsSetup, setupAdmin, isCloud } from '../lib/auth'
import { play } from '../lib/sound'
import BrandMark from '../components/BrandMark'
import SoundToggle from '../components/SoundToggle'

export default function Login({ onAuthenticated }) {
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [confirm, setConfirm] = useState('')
  const [cloud] = useState(() => isCloud())
  const [show, setShow] = useState(false)
  const [persistent, setPersistent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { needsSetup().then(setSetup).catch(() => setSetup(false)) }, [])

  const submit = async e => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (setup) {
        if (code.trim() !== confirm.trim()) {
          setError('Les deux codes ne correspondent pas.')
          play('error')
          setBusy(false)
          return
        }
        const res = await setupAdmin(code)
        if (!res.ok) { setError(res.error); play('error') }
        else { play('unlock'); onAuthenticated(res.session) }
      } else {
        const res = await login(code, persistent)
        if (!res.ok) { setError(res.error); play('error') }
        else { play('unlock'); onAuthenticated(res.session) }
      }
    } catch (err) {
      setError(`Erreur : ${err.message}`)
      play('error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-atelier">
      <section className="login-editorial">
        <div className="login-deco-arch" />
        <div className="login-deco-grid" />
        <div className="login-editorial-inner">
          <div className="login-top-row">
            <div className="login-brand-lockup">
              <img src="/logo.png" alt="Espace Équipements" className="login-emblem" />
              <div>
                <span className="login-eyebrow">ESPACE ÉQUIPEMENTS</span>
                <small>Importation &amp; Distribution · Agroalimentaire, Industriel &amp; BTP</small>
              </div>
            </div>
            <SoundToggle />
          </div>

          <div className="login-hero">
            <BrandMark size={104} light />
            <span className="login-kicker"><Fingerprint size={13} /> DÉPÔT A6 · PORTAIL RH PRIVÉ</span>
            <h1>La précision<br /><em>au service</em><br />de l’équipe.</h1>
            <p>Suivi horaire, pointage conforme MINTHR, buan ttaj marocain et archives signées — réunis dans une seule expérience souveraine.</p>
          </div>

          <div className="login-stats">
            <div><strong>16</strong><span>Collaborateurs actifs</span></div>
            <div><strong>14</strong><span>Jours fériés 2027</span></div>
            <div><strong>23 → 22</strong><span>Cycle de paie</span></div>
          </div>
          <div className="login-editorial-foot">Édition Prestige · {cloud ? 'Synchronisation cloud active' : 'Mode local'} · Code du travail 65-99</div>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card-glass">
          <div className="login-card-head">
            <span className="login-badge"><ShieldCheck size={13} /> Accès nominatif {cloud && <>· <Cloud size={12} /> Cloud</>}</span>
            <h2>{setup === null ? 'Chargement…' : setup ? 'Activation de l’administrateur' : 'Bienvenue'}</h2>
            <p>{setup
              ? 'Définissez le code maître qui permettra de générer les accès de toute l’équipe DÉPÔT A6.'
              : 'Saisissez le code personnel délivré par l’administrateur pour ouvrir votre espace.'}</p>
          </div>

          <form onSubmit={submit} className="login-form">
            <label className="field">
              <span>{setup ? 'Code maître (6 caractères min.)' : 'Code d’accès'}</span>
              <div className="input-icon login-input">
                <KeyRound size={17} />
                <input
                  type={show ? 'text' : 'password'}
                  value={code}
                  onChange={e => setCode(e.target.value.toUpperCase())}
                  placeholder={setup ? 'Ex. : A6ADMIN2027' : 'A6-XXXX-XXXX'}
                  autoComplete="off"
                  autoFocus
                />
                <button type="button" className="icon-btn tiny" onClick={() => setShow(v => !v)} aria-label="Afficher le code">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            {setup && (
              <label className="field">
                <span>Confirmer le code maître</span>
                <div className="input-icon login-input">
                  <LockKeyhole size={17} />
                  <input type={show ? 'text' : 'password'} value={confirm}
                    onChange={e => setConfirm(e.target.value.toUpperCase())}
                    placeholder="Répétez le code" autoComplete="off" />
                </div>
              </label>
            )}

            {!setup && (
              <label className="login-remember">
                <input type="checkbox" checked={persistent} onChange={e => setPersistent(e.target.checked)} />
                <span>Rester connecté sur cet appareil (30 jours)</span>
              </label>
            )}

            {error && <div className="login-error"><AlertCircle size={16} /> {error}</div>}

            <button className="login-submit" disabled={busy || setup === null}>
              <span>{busy ? 'Vérification…' : setup ? 'Activer et entrer' : 'Accéder à l’espace'}</span>
              <ArrowRight size={17} />
            </button>
          </form>

          <div className="login-foot">
            <CheckCircle2 size={14} />
            <span>{setup
              ? 'Code haché SHA-256 dans la base cloud. Conservez-le précieusement.'
              : 'Codes nominatifs générés par l’administrateur · session vérifiée à distance'}</span>
          </div>
          <div className="login-subtle"><Sparkles size={12} /> Signature sonore activable en haut à gauche</div>
        </div>
      </section>
    </div>
  )
}
