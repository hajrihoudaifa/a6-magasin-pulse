// A6 Magasin — Gestion des accès par codes (administrateur + collaborateurs)
// Les codes sont hachés (SHA-256) avant stockage local ; seuls les sessions et
// métadonnées sont conservées dans le navigateur.

const STORE_KEY = 'a6-access-store-v1'
const SESSION_KEY = 'a6-session-v1'
const SALT = 'A6-MAGASIN::'

function readStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return { adminHash: null, adminUpdatedAt: null, codes: [] }
    const s = JSON.parse(raw)
    return { adminHash: s.adminHash || null, adminUpdatedAt: s.adminUpdatedAt || null, codes: Array.isArray(s.codes) ? s.codes : [] }
  } catch {
    return { adminHash: null, adminUpdatedAt: null, codes: [] }
  }
}

function writeStore(s) {
  localStorage.setItem(STORE_KEY, JSON.stringify(s))
}

async function digest(str) {
  const data = new TextEncoder().encode(SALT + str)
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
  }
  // Fallback déterministe pour contextes non sécurisés
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (const b of data) {
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0
    h2 = Math.imul(h2 + b, 0x85ebca6b) >>> 0
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`
}

function randomToken(len = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const arr = new Uint8Array(len)
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(arr)
  else for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256)
  return [...arr].map(b => alphabet[b % alphabet.length]).join('')
}

export function generateCodeString() {
  return `A6-${randomToken(4)}-${randomToken(4)}`
}

export function needsSetup() {
  return !readStore().adminHash
}

export async function setupAdmin(code) {
  const clean = (code || '').trim()
  if (clean.length < 6) return { ok: false, error: 'Le code administrateur doit contenir au moins 6 caractères.' }
  const s = readStore()
  s.adminHash = await digest(clean)
  s.adminUpdatedAt = new Date().toISOString()
  writeStore(s)
  const session = await openSession({ role: 'admin', name: 'Administrateur', label: 'Code administrateur', persistent: true })
  return { ok: true, session }
}

export async function login(code, persistent = false) {
  const clean = (code || '').trim().toUpperCase()
  if (!clean) return { ok: false, error: 'Veuillez saisir votre code d’accès.' }
  const hash = await digest(clean)
  const s = readStore()
  if (s.adminHash && s.adminHash === hash) {
    return { ok: true, session: await openSession({ role: 'admin', name: 'Administrateur', label: 'Code administrateur', persistent }) }
  }
  const entry = s.codes.find(c => c.hash === hash)
  if (!entry) return { ok: false, error: 'Code d’accès invalide. Demandez un code à l’administrateur.' }
  if (!entry.active) return { ok: false, error: 'Ce code a été révoqué.' }
  if (entry.expiresAt && new Date(entry.expiresAt).getTime() < Date.now()) return { ok: false, error: 'Ce code a expiré.' }
  if (entry.maxUses > 0 && entry.usedCount >= entry.maxUses) return { ok: false, error: 'Ce code a atteint sa limite d’utilisations.' }
  entry.usedCount = (entry.usedCount || 0) + 1
  entry.lastUsed = new Date().toISOString()
  writeStore(s)
  return {
    ok: true,
    session: await openSession({ role: entry.role || 'user', name: entry.employeeName || entry.label || 'Utilisateur', label: entry.label, persistent })
  }
}

async function openSession({ role, name, label, persistent }) {
  const now = Date.now()
  const ttl = persistent ? 30 * 86400000 : 12 * 3600000
  const token = await digest(`${randomToken(16)}:${now}`)
  const session = { role, name, label, token, issuedAt: new Date(now).toISOString(), expiresAt: new Date(now + ttl).toISOString() }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  return session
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

export function logout() {
  localStorage.removeItem(SESSION_KEY)
}

export async function createCode({ label = '', employeeName = '', role = 'user', daysValid = 60, maxUses = 0 }) {
  const s = readStore()
  if (!s.adminHash) return { ok: false, error: 'Administrateur non initialisé.' }
  const code = generateCodeString()
  const now = new Date()
  const expiresAt = daysValid > 0 ? new Date(now.getTime() + daysValid * 86400000).toISOString() : null
  const entry = {
    id: `C-${Date.now()}-${randomToken(4)}`,
    code,
    hash: await digest(code),
    label: label.trim() || employeeName.trim() || 'Accès collaborateur',
    employeeName: employeeName.trim() || null,
    role,
    active: true,
    createdAt: now.toISOString(),
    expiresAt,
    maxUses: Number(maxUses) || 0,
    usedCount: 0,
    lastUsed: null
  }
  s.codes.unshift(entry)
  writeStore(s)
  return { ok: true, code, entry }
}

export function listCodes() {
  return readStore().codes
}

export function setCodeActive(id, active) {
  const s = readStore()
  const entry = s.codes.find(c => c.id === id)
  if (!entry) return false
  entry.active = Boolean(active)
  writeStore(s)
  return true
}

export function deleteCode(id) {
  const s = readStore()
  s.codes = s.codes.filter(c => c.id !== id)
  writeStore(s)
}

export async function changeAdminCode(oldCode, newCode) {
  const cleanNew = (newCode || '').trim()
  if (cleanNew.length < 6) return { ok: false, error: 'Le nouveau code doit contenir au moins 6 caractères.' }
  const s = readStore()
  if (!s.adminHash || s.adminHash !== await digest((oldCode || '').trim())) {
    return { ok: false, error: 'Code administrateur actuel incorrect.' }
  }
  s.adminHash = await digest(cleanNew)
  s.adminUpdatedAt = new Date().toISOString()
  writeStore(s)
  return { ok: true }
}

export function exportCodesCSV() {
  const codes = listCodes()
  const head = ['Code', 'Libellé', 'Collaborateur', 'Rôle', 'Actif', 'Créé le', 'Expire le', 'Utilisations', 'Dernière utilisation']
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [head.map(esc).join(';')]
  codes.forEach(c => lines.push([
    c.code, c.label, c.employeeName || '', c.role, c.active ? 'Oui' : 'Non',
    c.createdAt?.slice(0, 10) || '', c.expiresAt?.slice(0, 10) || 'Illimité',
    c.usedCount, c.lastUsed || ''
  ].map(esc).join(';')))
  return '\uFEFF' + lines.join('\r\n')
}
