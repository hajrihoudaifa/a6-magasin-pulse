import React, { useState } from 'react'
import { ArrowLeft, ArrowUpRight, ArrowUpLeft, CalendarDays, Plus, Download, Radar, Radio, BarChart3, MoreVertical, Sparkles, AlertTriangle, TrendingUp, Clock3 } from 'lucide-react'
import { AreaChart, BarList, Donut, MiniSpark, RoundedBars } from '../components/Charts'
import { Card, SectionTitle, Badge, t, Empty } from '../lib/ui'
import { fmtHours, DAYS_FR, fmtMin } from '../lib/engine'

export default function Overview({ ds, lang, go, setSelected, settings, setDelta, now }) {
  const L = lang
  const [barMode, setBarMode] = useState('day')
  const [recentOnly, setRecentOnly] = useState(true)
  const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']}
