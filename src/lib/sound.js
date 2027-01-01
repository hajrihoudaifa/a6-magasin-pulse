// Signature sonore discrète · DÉPÔT A6 (opt-in, Web Audio API, sans fichier externe)
// Registre « quiet distinction » : transitoires texturées, faible volume, sans jingle.

const KEY = 'a6-sound-v1'
let ctx = null

export function soundEnabled() {
  try { return localStorage.getItem(KEY) === '1' } catch { return false }
}

export function setSoundEnabled(on) {
  try { localStorage.setItem(KEY, on ? '1' : '0') } catch {}
  if (on) play('unlock')
}

function audio() {
  if (!soundEnabled()) return null
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

function tone(c, freq, t0, dur, gainVal, type = 'sine', endFreq = null) {
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gainVal, t0 + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

/** tap | success | error | unlock | print */
export function play(kind = 'tap') {
  const c = audio()
  if (!c) return
  const t = c.currentTime
  if (kind === 'tap') {
    tone(c, 660, t, 0.055, 0.018, 'triangle', 420)
  } else if (kind === 'success') {
    tone(c, 523.25, t, 0.14, 0.026, 'sine')
    tone(c, 783.99, t + 0.09, 0.22, 0.022, 'sine')
  } else if (kind === 'error') {
    tone(c, 220, t, 0.18, 0.028, 'triangle', 165)
  } else if (kind === 'unlock') {
    tone(c, 392, t, 0.26, 0.022, 'sine')
    tone(c, 523.25, t + 0.07, 0.30, 0.020, 'sine')
    tone(c, 659.25, t + 0.14, 0.36, 0.016, 'sine')
  } else if (kind === 'print') {
    tone(c, 320, t, 0.04, 0.020, 'square', 240)
    tone(c, 480, t + 0.07, 0.09, 0.014, 'triangle', 360)
  }
}
