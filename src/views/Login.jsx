import React, { useEffect, useState } from 'react'
import { LockKeyhole, ShieldCheck, ArrowRight, KeyRound, Eye, EyeOff, AlertCircle, CheckCircle2, Cloud } from 'lucide-react'
import { login, needsSetup, setupAdmin, isCloud } from '../lib/auth'

export default function Login({ onAuthenticated }) {
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [cloud] = useState(() => isCloud())

  useEffect(() => { needsSetup().then(setSetup).catch(() => setSetup(false)) }, [])
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [persistent, setPersistent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (setup) {
        if (code.trim() !== confirm.trim()) {
          setError('Les deux codes ne correspondent pas.')
          setBusy(false)
          return
        }
        const res = await setupAdmin(code)
        if (!res.ok) setError(res.error)
        else onAuthenticated(res.session)
      } else {
        const res = await login(code, persistent)
        if (!res.ok) setError(res.error)
        else onAuthenticated(res.session)
      }
    } catch (err) {
      setError(`Erreur : ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <img src="/logo.png" alt="Espace Équipements" className="login-logo" />
          <div>
            <div className="login-company">ESPACE ÉQUIPEMENTS</div>
            <div className="login-sub">Importation &amp; Distribution Matériel Agroalimentaire, Industriel et BTP</div>
          </div>
        </div>

        <div className="login-divider" />

        <div className="login-head">
          <span className="login-kicker"><ShieldCheck size={13} /> A6- Magasin · Portail RH {cloud && <>· <Cloud size={12} /> Cloud</>}</span>
          <h1>{setup === null ? 'Chargement…' : setup ? 'Activation de l’administrateur' : 'Accès sécurisé'}</h1>
          <p>{setup
            ? 'Définissez le code maître qui vous permettra de générer les codes d’accès de toute l’équipe.'
            : 'Saisissez le code d’accès personnel fourni par l’administrateur pour ouvrir votre session.'}</p>
        </div>

        <form onSubmit={submit} className="login-form">
          <label className="field">
            <span>{setup ? 'Code administrateur (6 caractères minimum)' : 'Code d’accès'}</span>
            <div className="input-icon">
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
              <span>Confirmer le code administrateur</span>
              <div className="input-icon">
                <LockKeyhole size={17} />
                <input
                  type={show ? 'text' : 'password'}
                  value={confirm}
                  onChange={e => setConfirm(e.target.value.toUpperCase())}
                  placeholder="Répétez le code"
                  autoComplete="off"
                />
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
            <span>{busy ? 'Vérification…' : setup ? 'Activer et entrer' : 'Se connecter'}</span>
            <ArrowRight size={17} />
          </button>
        </form>

        <div className="login-foot">
          <CheckCircle2 size={14} />
          <span>{setup
            ? 'Ce code est stocké localement de façon hachée. Notez-le soigneusement.'
            : 'Accès nominatif · Codes générés par l’administrateur A6- Magasin'}</span>
        </div>
      </div>
      <div className="login-watermark">Espace Équipements · A6- Magasin · Suivi des heures supplémentaires</div>
    </div>
  )
}
