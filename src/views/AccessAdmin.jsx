import React, { useEffect, useMemo, useState } from 'react'
import { KeyRound, Plus, Copy, Check, Shield, Ban, CheckCircle2, Trash2, Download, Users, Search, LockKeyhole, AlertTriangle, Cloud, Database } from 'lucide-react'
import { Card, SectionTitle, Badge, Empty } from '../lib/ui'
import { createCode, listCodes, setCodeActive, deleteCode, changeAdminCode, exportCodesCSV } from '../lib/auth'
import { testCloudConnection, setCloudConfig, clearCloudConfig, getCloudConfig } from '../lib/cloud'

export default function AccessAdmin({ ds, cloudMode, onCloudChange }) {
  const [codes, setCodes] = useState([])
  const [sbUrl, setSbUrl] = useState(() => getCloudConfig()?.url || 'https://cuvpgaeufzqvjelxbsit.supabase.co')
  const [sbKey, setSbKey] = useState('')
  const [cloudBusy, setCloudBusy] = useState(false)
  const [cloudMsg, setCloudMsg] = useState('')
  const [employeeName, setEmployeeName] = useState('')
  const [label, setLabel] = useState('')
  const [role, setRole] = useState('user')
  const [daysValid, setDaysValid] = useState(60)
  const [maxUses, setMaxUses] = useState(0)
  const [created, setCreated] = useState([])
  const [copied, setCopied] = useState(false)
  const [q, setQ] = useState('')
  const [oldAdmin, setOldAdmin] = useState('')
  const [newAdmin, setNewAdmin] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const refresh = async () => { try { setCodes(await listCodes()) } catch (e) { setErr(e.message) } }
  useEffect(() => { refresh() }, [cloudMode])

  const names = useMemo(() => [...new Set(ds.employees.map(e => e.name))].sort((a, b) => a.localeCompare(b, 'fr')), [ds.employees])

  const connectCloud = async () => {
    setCloudBusy(true); setCloudMsg(''); setErr('')
    try {
      setCloudConfig({ url: sbUrl, anonKey: sbKey })
      await testCloudConnection()
      onCloudChange(true)
      setCloudMsg('Base cloud connectée : les codes et les saisies sont désormais partagés sur tous les appareils.')
      setSbKey('')
    } catch (e) {
      setErr(e.message)
    } finally { setCloudBusy(false) }
  }

  const disconnectCloud = () => {
    clearCloudConfig()
    setSbKey('')
    onCloudChange(false)
    setCloudMsg('Retour au stockage local sur cet appareil.')
  }

  const generate = async (name = employeeName) => {
    setErr(''); setMsg('')
    const res = await createCode({ employeeName: name, label: label || name, role, daysValid, maxUses })
    if (!res.ok) { setErr(res.error); return }
    setCreated(prev => [res.code, ...prev])
    await refresh()
    setLabel('')
    setMsg(`Code généré pour ${res.entry.label}.`)
  }

  const generateBulk = async () => {
    const selected = names.filter(n => q.trim() ? n.toLowerCase().includes(q.trim().toLowerCase()) : false)
    if (!selected.length) { setErr('Saisissez un filtre pour sélectionner plusieurs collaborateurs.'); return }
    setErr(''); setMsg('')
    const batch = []
    for (const n of selected.slice(0, 60)) {
      const res = await createCode({ employeeName: n, label: n, role: 'user', daysValid, maxUses })
      if (res.ok) batch.push(res.code)
    }
    setCreated(prev => [...batch, ...prev])
    refresh()
    setMsg(`${batch.length} codes générés pour la sélection.`)
  }

  const copyAll = async () => {
    if (!created.length) return
    await navigator.clipboard?.writeText(created.join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const downloadCSV = () => {
    const blob = new Blob([exportCodesCSV(codes)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `codes-acces-A6-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const changeAdmin = async e => {
    e.preventDefault()
    setErr(''); setMsg('')
    const res = await changeAdminCode(oldAdmin, newAdmin)
    if (!res.ok) setErr(res.error)
    else { setMsg('Code administrateur modifié avec succès.'); setOldAdmin(''); setNewAdmin('') }
  }

  const activeCount = codes.filter(c => c.active && (!c.expiresAt || new Date(c.expiresAt) > new Date())).length
  const totalUses = codes.reduce((s, c) => s + (c.usedCount || 0), 0)

  return (
    <div className="view-stack">
      <SectionTitle fr="Codes d’accès · Administration" hint="Générez et gérez les codes nominatifs obligatoires pour ouvrir l’application." />

      <Card className="pad cloud-card">
        <div className="created-head">
          <h3 className="panel-h"><Cloud size={17} /> Base de données cloud partagée (Supabase · gratuite)</h3>
          <Badge tone={cloudMode ? 'teal' : 'amber'}>{cloudMode ? 'Cloud actif' : 'Mode local'}</Badge>
        </div>
        <p className="muted">Pour que les codes générés par l’administrateur fonctionnent sur le téléphone de chaque collaborateur et que les saisies soient partagées, connectez un projet Supabase gratuit (compatible Vercel). Les données restent dans votre propre projet.</p>
        <ol className="cloud-steps">
          <li>Créez un projet gratuit sur <strong>supabase.com</strong> → <em>New project</em>.</li>
          <li>Ouvrez <strong>SQL Editor</strong> → collez le contenu de <code>supabase/schema.sql</code> → <em>Run</em>.</li>
          <li>Copiez <strong>Project URL</strong> et <strong>Publishable key / anon public key</strong> (Settings → API) ci-dessous, puis cliquez sur <em>Connecter</em>.</li>
        </ol>
        <div className="cloud-fields">
          <label className="field"><span>Project URL</span><input value={sbUrl} onChange={e => setSbUrl(e.target.value)} placeholder="https://cuvpgaeufzqvjelxbsit.supabase.co" /></label>
          <label className="field"><span>Clé publique (publishable / anon key)</span><input type="password" value={sbKey} onChange={e => setSbKey(e.target.value)} placeholder="sb_publishable_... ou eyJhbGciOi..." autoComplete="off" /></label>
          <div className="cloud-btns">
            <button className="btn primary" disabled={cloudBusy} onClick={connectCloud}><Database size={15} /> {cloudBusy ? 'Test…' : 'Connecter'}</button>
            {cloudMode && <button className="btn ghost" onClick={disconnectCloud}>Désactiver</button>}
          </div>
        </div>
        {cloudMsg && <div className="inline-ok"><CheckCircle2 size={15} /> {cloudMsg}</div>}
        {cloudMode && <div className="note-card"><AlertTriangle size={15} /><span>Le premier administrateur doit être activé une fois sur un appareil connecté au cloud ; le code maître sera alors valable partout. Les codes existants en mode local ne sont pas migrés automatiquement.</span></div>}
      </Card>

      <div className="mini-grid">
        <Card className="mini-stat"><KeyRound size={16} className="t-teal" /><strong>{activeCount}</strong><span>Codes actifs</span></Card>
        <Card className="mini-stat"><Users size={16} className="t-blue" /><strong>{codes.length}</strong><span>Codes générés</span></Card>
        <Card className="mini-stat"><Shield size={16} className="t-violet" /><strong>{totalUses}</strong><span>Connexions</span></Card>
      </div>

      {msg && <div className="inline-ok"><CheckCircle2 size={15} /> {msg}</div>}
      {err && <div className="inline-err"><AlertTriangle size={15} /> {err}</div>}

      <div className="two-col">
        <Card className="pad">
          <h3 className="panel-h"><Plus size={17} /> Générer un code d’accès</h3>
          <div className="form-grid">
            <label className="field">
              <span>Collaborateur (liste A6)</span>
              <select value={employeeName} onChange={e => { setEmployeeName(e.target.value); if (!label) setLabel(e.target.value) }}>
                <option value="">— Choisir un nom —</option>
                {names.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Libellé du code</span>
              <input value={label} onChange={e => setLabel(e.target.value)} placeholder="Ex. : Poste magasin / Superviseur" />
            </label>
            <label className="field">
              <span>Rôle</span>
              <select value={role} onChange={e => setRole(e.target.value)}>
                <option value="user">Utilisateur (saisie &amp; consultation)</option>
                <option value="admin">Administrateur (codes &amp; paramètres)</option>
              </select>
            </label>
            <label className="field">
              <span>Validité</span>
              <select value={daysValid} onChange={e => setDaysValid(Number(e.target.value))}>
                <option value={7}>7 jours</option>
                <option value={30}>30 jours</option>
                <option value={60}>60 jours</option>
                <option value={90}>90 jours</option>
                <option value={365}>1 an</option>
                <option value={0}>Sans expiration</option>
              </select>
            </label>
            <label className="field">
              <span>Limite d’utilisations</span>
              <select value={maxUses} onChange={e => setMaxUses(Number(e.target.value))}>
                <option value={0}>Illimitée</option>
                <option value={1}>1 connexion</option>
                <option value={3}>3 connexions</option>
                <option value={10}>10 connexions</option>
              </select>
            </label>
          </div>
          <button className="btn primary" onClick={() => generate()}><KeyRound size={15} /> Générer le code</button>
        </Card>

        <Card className="pad">
          <h3 className="panel-h"><Users size={17} /> Génération en lot</h3>
          <p className="muted">Filtrez la liste des collaborateurs pour créer un code nominatif pour chacun d’eux en une seule opération.</p>
          <label className="field">
            <span>Filtre de sélection (nom)</span>
            <div className="search-field"><Search size={16} />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ex. : RADI, AIT, MOHAMED…" />
            </div>
          </label>
          <div className="bulk-preview">
            {q.trim()
              ? <>{names.filter(n => n.toLowerCase().includes(q.trim().toLowerCase())).length} collaborateur(s) correspondant(s)</>
              : 'Saisissez un texte pour afficher la sélection'}
          </div>
          <button className="btn" onClick={generateBulk}><Plus size={15} /> Générer pour la sélection</button>
          <hr className="soft-hr" />
          <h3 className="panel-h"><LockKeyhole size={17} /> Modifier le code administrateur</h3>
          <form onSubmit={changeAdmin} className="form-grid">
            <label className="field"><span>Code actuel</span><input type="password" value={oldAdmin} onChange={e => setOldAdmin(e.target.value)} autoComplete="off" /></label>
            <label className="field"><span>Nouveau code (6 car. min.)</span><input type="password" value={newAdmin} onChange={e => setNewAdmin(e.target.value)} autoComplete="off" /></label>
            <button className="btn small" type="submit">Enregistrer</button>
          </form>
        </Card>
      </div>

      {created.length > 0 && (
        <Card className="pad created-box">
          <div className="created-head">
            <h3 className="panel-h"><CheckCircle2 size={17} /> Codes nouvellement générés ({created.length})</h3>
            <div className="row-gap">
              <button className="btn small" onClick={copyAll}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copiés' : 'Tout copier'}</button>
              <button className="btn ghost small" onClick={() => setCreated([])}>Fermer</button>
            </div>
          </div>
          <p className="muted">Conservez ces codes : ils ne sont plus affichables en clair après fermeture (stockage haché).</p>
          <div className="code-chips">{created.map((c, i) => <span key={`${c}-${i}`} className="code-chip">{c}</span>)}</div>
        </Card>
      )}

      <Card className="pad">
        <div className="created-head">
          <h3 className="panel-h"><KeyRound size={17} /> Registre des codes</h3>
          <button className="btn small" onClick={downloadCSV}><Download size={14} /> Exporter CSV</button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr>
              <th>Code</th><th>Collaborateur / Libellé</th><th>Rôle</th><th>État</th>
              <th>Expiration</th><th>Utilisations</th><th>Dernière connexion</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {codes.map(c => {
                const expired = c.expiresAt && new Date(c.expiresAt) < new Date()
                return <tr key={c.id}>
                  <td><code className="code-inline">{c.code}</code></td>
                  <td><strong>{c.employeeName || c.label}</strong>{c.employeeName && c.label !== c.employeeName && <small className="block-muted">{c.label}</small>}</td>
                  <td><Badge tone={c.role === 'admin' ? 'violet' : 'blue'}>{c.role === 'admin' ? 'Admin' : 'Utilisateur'}</Badge></td>
                  <td>{!c.active ? <Badge tone="rose">Révoqué</Badge> : expired ? <Badge tone="amber">Expiré</Badge> : <Badge tone="teal">Actif</Badge>}</td>
                  <td>{c.expiresAt ? c.expiresAt.slice(0, 10) : 'Illimitée'}</td>
                  <td>{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ''}</td>
                  <td>{c.lastUsed ? c.lastUsed.slice(0, 16).replace('T', ' ') : '—'}</td>
                  <td className="row-gap">
                    <button className="icon-btn tiny" title={c.active ? 'Révoquer' : 'Réactiver'} onClick={async () => { await setCodeActive(c.id, !c.active); await refresh() }}>
                      {c.active ? <Ban size={14} /> : <CheckCircle2 size={14} />}
                    </button>
                    <button className="icon-btn tiny danger" title="Supprimer" onClick={async () => { if (window.confirm(`Supprimer le code ${c.code} ?`)) { await deleteCode(c.id); await refresh() } }}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              })}
            </tbody>
          </table>
          {!codes.length && <Empty>Aucun code généré pour le moment. Créez le premier code ci-dessus.</Empty>}
        </div>
      </Card>

      <div className="note-card">
        <AlertTriangle size={15} />
        <span>{cloudMode
          ? 'Les codes et les saisies sont stockés dans votre base Supabase partagée (codes hachés SHA-256) : un code créé ici fonctionne immédiatement sur n’importe quel téléphone ou ordinateur.'
          : 'Les codes sont actuellement stockés hachés dans le navigateur de cet appareil uniquement. Connectez la base cloud ci-dessus pour les partager entre tous les appareils.'}</span>
      </div>
    </div>
  )
}
