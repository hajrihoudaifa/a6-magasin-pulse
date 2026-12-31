// Façade d'authentification : base cloud partagée (Supabase) ou stockage local
// Toutes les fonctions conservent la même interface pour les vues.

import * as cloud from './cloud'
import * as local from './authLocal'

const SESSION_KEY = 'a6-session-v1'

export const isCloud = () => Boolean(cloud.getCloudConfig())
export const cloudInfo = () => cloud.getCloudConfig()

function cacheSession(s) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(s))
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const s = JSON.parse(raw)
    if (!s.token || (s.expiresAt && new Date(s.expiresAt).getTime() < Date.now())) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return s
  } catch { return null }
}

export async function validateSession() {
  const s = getSession()
  if (!s) return null
  if (!isCloud()) return s
  try {
    const row = await cloud.cloudGetSession(s.token)
    if (!row || (row.expires_at && new Date(row.expires_at).getTime() < Date.now())) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return s
  } catch (e) {
    throw new Error(`Impossible de vérifier la session cloud : ${e.message}`)
  }
}

async function openCloudSession({ role, name, label, persistent }) {
  const now = Date.now()
  const ttl = persistent ? 30 * 86400000 : 12 * 3600000
  const token = `S-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
  const session = {
    role, name, label, token,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttl).toISOString()
  }
  await cloud.cloudSaveSession(session)
  cacheSession(session)
  return session
}

export async function needsSetup() {
  if (!isCloud()) return local.needsSetup()
  return cloud.cloudNeedsSetup()
}

export async function setupAdmin(code) {
  const clean = (code || '').trim()
  if (clean.length < 6) return { ok: false, error: 'Le code administrateur doit contenir au moins 6 caractères.' }
  if (!isCloud()) return local.setupAdmin(code)
  try {
    await cloud.cloudSetAdminHash(await cloud.sha256(clean))
    return { ok: true, session: await openCloudSession({ role: 'admin', name: 'Administrateur', label: 'Code administrateur', persistent: true }) }
  } catch (e) { return { ok: false, error: e.message } }
}

export async function login(code, persistent = false) {
  const clean = (code || '').trim().toUpperCase()
  if (!clean) return { ok: false, error: 'Veuillez saisir votre code d’accès.' }
  if (!isCloud()) return local.login(code, persistent)
  try {
    const hash = await cloud.sha256(clean)
    const adminHash = await cloud.cloudGetAdminHash()
    if (adminHash && adminHash === hash) {
      return { ok: true, session: await openCloudSession({ role: 'admin', name: 'Administrateur', label: 'Code administrateur', persistent }) }
    }
    const rows = await cloud.cloudListCodes()
    const entry = rows.find(c => c.hash === hash)
    if (!entry) return { ok: false, error: 'Code d’accès invalide. Demandez un code à l’administrateur.' }
    if (!entry.active) return { ok: false, error: 'Ce code a été révoqué.' }
    if (entry.expires_at && new Date(entry.expires_at).getTime() < Date.now()) return { ok: false, error: 'Ce code a expiré.' }
    if (entry.max_uses > 0 && (entry.used_count || 0) >= entry.max_uses) return { ok: false, error: 'Ce code a atteint sa limite d’utilisations.' }
    await cloud.cloudIncrementUse(entry.id, (entry.used_count || 0) + 1, new Date().toISOString())
    return {
      ok: true,
      session: await openCloudSession({
        role: entry.role || 'user',
        name: entry.employee_name || entry.label || 'Utilisateur',
        label: entry.label,
        persistent
      })
    }
  } catch (e) {
    return { ok: false, error: e.message }
  }
}

export async function logout() {
  const s = getSession()
  if (isCloud() && s?.token) await cloud.cloudDeleteSession(s.token).catch(() => {})
  localStorage.removeItem(SESSION_KEY)
}

export async function createCode(opts) {
  if (!isCloud()) return local.createCode(opts)
  try {
    const { code, entry } = await cloud.cloudCreateCode(opts)
    return {
      ok: true, code,
      entry: {
        id: entry.id, code, label: entry.label, employeeName: entry.employee_name,
        role: entry.role, active: entry.active, createdAt: entry.created_at,
        expiresAt: entry.expires_at, maxUses: entry.max_uses, usedCount: entry.used_count,
        lastUsed: entry.last_used
      }
    }
  } catch (e) { return { ok: false, error: e.message } }
}

export async function listCodes() {
  if (!isCloud()) return local.listCodes()
  const rows = await cloud.cloudListCodes()
  return rows.map(c => ({
    id: c.id, code: c.hint ? `••••-${c.hint}` : '••••', label: c.label, employeeName: c.employee_name,
    role: c.role, active: c.active, createdAt: c.created_at, expiresAt: c.expires_at,
    maxUses: c.max_uses, usedCount: c.used_count || 0, lastUsed: c.last_used
  }))
}

export async function setCodeActive(id, active) {
  if (!isCloud()) return local.setCodeActive(id, active)
  await cloud.cloudSetCodeActive(id, active)
}

export async function deleteCode(id) {
  if (!isCloud()) return local.deleteCode(id)
  await cloud.cloudDeleteCode(id)
}

export async function changeAdminCode(oldCode, newCode) {
  const cleanNew = (newCode || '').trim()
  if (cleanNew.length < 6) return { ok: false, error: 'Le nouveau code doit contenir au moins 6 caractères.' }
  if (!isCloud()) return local.changeAdminCode(oldCode, newCode)
  try {
    const current = await cloud.cloudGetAdminHash()
    if (!current || current !== await cloud.sha256((oldCode || '').trim())) {
      return { ok: false, error: 'Code administrateur actuel incorrect.' }
    }
    await cloud.cloudSetAdminHash(await cloud.sha256(cleanNew))
    return { ok: true }
  } catch (e) { return { ok: false, error: e.message } }
}

export function exportCodesCSV(codes) {
  const head = ['Code', 'Libellé', 'Collaborateur', 'Rôle', 'Actif', 'Créé le', 'Expire le', 'Utilisations', 'Dernière utilisation']
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [head.map(esc).join(';')]
  codes.forEach(c => lines.push([
    c.code, c.label, c.employeeName || '', c.role, c.active ? 'Oui' : 'Non',
    (c.createdAt || '').slice(0, 10) || '', (c.expiresAt || '').slice(0, 10) || 'Illimité',
    c.usedCount, c.lastUsed || ''
  ].map(esc).join(';')))
  return '\uFEFF' + lines.join('\r\n')
}

// État applicatif partagé (saisies, archives, notes, réglages)
export async function loadSharedStateMeta() {
  if (!isCloud()) return null
  return cloud.cloudLoadStateMeta()
}

export async function loadSharedState() {
  if (!isCloud()) return null
  return cloud.cloudLoadState()
}

export async function saveSharedState(payload) {
  if (!isCloud()) return null
  return cloud.cloudSaveState(payload)
}
