// A6 Magasin — Client Supabase (REST / PostgREST) pour base de données cloud gratuite
// Compatible Vercel : aucune clé secrète côté navigateur, uniquement URL + clé publique (anon).

const CFG_KEY = 'a6-cloud-config-v1'

export function envConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  return url && anonKey ? { url: url.replace(/\/+$/, ''), anonKey } : null
}

export function getCloudConfig() {
  try {
    const raw = localStorage.getItem(CFG_KEY)
    if (raw) {
      const c = JSON.parse(raw)
      if (c?.url && c?.anonKey) return { url: c.url.replace(/\/+$/, ''), anonKey: c.anonKey }
    }
  } catch {}
  return envConfig()
}

export function setCloudConfig(cfg) {
  if (!cfg?.url || !cfg?.anonKey) throw new Error('URL et clé publique requis.')
  const clean = { url: cfg.url.trim().replace(/\/+$/, ''), anonKey: cfg.anonKey.trim() }
  if (!/^https:\/\/.+\.supabase\.co$/.test(clean.url)) throw new Error('URL invalide : https://xxxx.supabase.co')
  localStorage.setItem(CFG_KEY, JSON.stringify(clean))
  return clean
}

export function clearCloudConfig() {
  localStorage.removeItem(CFG_KEY)
}

export async function cloudRequest(path, { method = 'GET', body, prefer } = {}) {
  const cfg = getCloudConfig()
  if (!cfg) throw new Error('Base cloud non configurée.')
  const headers = {
    apikey: cfg.anonKey,
    'Content-Type': 'application/json'
  }
  // Clé anon héritée (JWT) : également transmise en Bearer.
  // Nouvelle clé publiable (sb_publishable_...) : apikey uniquement, jamais Bearer.
  if (cfg.anonKey.includes('.')) headers.Authorization = `Bearer ${cfg.anonKey}`
  if (prefer) headers.Prefer = prefer
  let res
  try {
    res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  } catch {
    throw new Error('Connexion impossible au serveur cloud (réseau ou CORS).')
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    if (res.status === 404 && text.includes('a6_')) {
      throw new Error('Tables absentes : exécutez le fichier supabase/schema.sql dans le SQL Editor de Supabase.')
    }
    if (res.status === 401) {
      throw new Error('Clé publique refusée : utilisez la Publishable key (sb_publishable_...), jamais la clé secrète.')
    }
    throw new Error(`Erreur cloud ${res.status} : ${text.slice(0, 220)}`)
  }
  if (res.status === 204) return null
  return res.json()
}

export async function testCloudConnection() {
  await cloudRequest('a6_admin?select=id&limit=1')
  return true
}

export async function sha256(str) {
  const data = new TextEncoder().encode(`A6-MAGASIN::${str}`)
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
  }
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (const b of data) {
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0
    h2 = Math.imul(h2 + b, 0x85ebca6b) >>> 0
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`
}

export function randomCodeString() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const arr = new Uint8Array(8)
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(arr)
  else for (let i = 0; i < 8; i++) arr[i] = Math.floor(Math.random() * 256)
  const chunk = n => [...arr.slice(n, n + 4)].map(b => alphabet[b % alphabet.length]).join('')
  return `A6-${chunk(0)}-${chunk(4)}`
}

// ---- Administration ----
export async function cloudNeedsSetup() {
  const rows = await cloudRequest('a6_admin?select=id&limit=1')
  return !rows?.length
}

export async function cloudSetAdminHash(hash) {
  await cloudRequest('a6_admin', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: { id: 'main', hash, updated_at: new Date().toISOString() }
  })
}

export async function cloudGetAdminHash() {
  const rows = await cloudRequest('a6_admin?select=hash&id=eq.main')
  return rows?.[0]?.hash || null
}

// ---- Codes ----
export async function cloudListCodes() {
  return cloudRequest('a6_access_codes?select=*&order=created_at.desc') || []
}

export async function cloudCreateCode({ label, employeeName, role, daysValid, maxUses }) {
  const code = randomCodeString()
  const now = new Date()
  const entry = {
    id: `C-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    hint: code.slice(-4),
    hash: await sha256(code),
    label: label?.trim() || employeeName?.trim() || 'Accès collaborateur',
    employee_name: employeeName?.trim() || null,
    role,
    active: true,
    created_at: now.toISOString(),
    expires_at: daysValid > 0 ? new Date(now.getTime() + daysValid * 86400000).toISOString() : null,
    max_uses: Number(maxUses) || 0,
    used_count: 0,
    last_used: null
  }
  await cloudRequest('a6_access_codes', { method: 'POST', body: entry })
  return { code, entry }
}

export async function cloudSetCodeActive(id, active) {
  await cloudRequest(`a6_access_codes?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: { active } })
}

export async function cloudDeleteCode(id) {
  await cloudRequest(`a6_access_codes?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function cloudIncrementUse(id, usedCount, lastUsed) {
  await cloudRequest(`a6_access_codes?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH', body: { used_count: usedCount, last_used: lastUsed }
  })
}

// ---- Sessions ----
export async function cloudSaveSession(session) {
  await cloudRequest('a6_sessions', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: {
      token_hash: session.token,
      role: session.role,
      name: session.name,
      label: session.label,
      issued_at: session.issuedAt,
      expires_at: session.expiresAt
    }
  })
}

export async function cloudGetSession(token) {
  const rows = await cloudRequest(`a6_sessions?select=*&token_hash=eq.${encodeURIComponent(token)}`)
  return rows?.[0] || null
}

export async function cloudDeleteSession(token) {
  await cloudRequest(`a6_sessions?token_hash=eq.${encodeURIComponent(token)}`, { method: 'DELETE' })
}

// ---- État applicatif partagé ----
export async function cloudLoadStateMeta() {
  const rows = await cloudRequest('a6_app_state?select=payload,updated_at&id=eq.main')
  return rows?.[0] || null
}

export async function cloudLoadState() {
  const row = await cloudLoadStateMeta()
  return row?.payload || null
}

export async function cloudSaveState(payload) {
  const now = new Date().toISOString()
  const rows = await cloudRequest('a6_app_state', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: { id: 'main', payload, updated_at: now }
  })
  return rows?.[0]?.updated_at || now
}
