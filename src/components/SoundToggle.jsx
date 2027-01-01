import React, { useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { soundEnabled, setSoundEnabled } from '../lib/sound'

export default function SoundToggle({ className = '' }) {
  const [on, setOn] = useState(() => soundEnabled())
  return (
    <button className={`sound-toggle ${on ? 'on' : ''} ${className}`}
      title={on ? 'Désactiver la signature sonore' : 'Activer la signature sonore'}
      onClick={() => { const next = !on; setSoundEnabled(next); setOn(next) }}>
      {on ? <Volume2 size={16} /> : <VolumeX size={16} />}
    </button>
  )
}
