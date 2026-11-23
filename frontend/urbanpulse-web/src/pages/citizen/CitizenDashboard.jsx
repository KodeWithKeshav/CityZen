import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, MotionConfig } from 'framer-motion'
import { LuPlus, LuMapPinned, LuNewspaper, LuFileText, LuMessageCircle, LuChevronRight, LuClock, LuCircleCheck, LuLayers } from 'react-icons/lu'
import { useAuth } from '../../context/AuthContext'
import { makeApiCall, apiClient } from '../../services/api'
import { useTranslatedText } from '../../context/TranslationContext'
import '../../components/submit/submitFlow.css'
import MobileHome from './MobileHome'

const spring = { type: 'spring', stiffness: 300, damping: 28 }

/**
 * Citizen Home: one clear call to action, a glance at your reports, and a
 * short list of places to go. Everything else lives under "More".
 */
export default function CitizenDashboard() {
  const { t } = useTranslation(['citizen', 'common'])
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats] = useState({ pending: 0, resolved: 0, total: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [recent, setRecent] = useState([])

  useEffect(() => {
    let isMounted = true
    makeApiCall(apiClient.complaints.personalReports)
      .then(res => {
        if (isMounted && res.success && res.data?.stats) {
          setStats({
            pending: res.data.stats.pending || 0,
            resolved: res.data.stats.resolved || 0,
            total: res.data.stats.totalComplaints || 0,
          })
        }
      })
      .catch(err => console.error('Failed to fetch stats', err))
      .finally(() => { if (isMounted) setStatsLoading(false) })
    // Latest reports in the city for the mobile "Recent" row.
    makeApiCall(apiClient.complaints.all)
      .then(res => {
        if (!isMounted) return
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.complaints) ? res.complaints : []
        const sorted = [...list].sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0))
        setRecent(sorted.slice(0, 4).map(c => ({
          id: c.id,
          title: c.title || c.complaintTitle || '',
          category: (c.category || c.issueType || '').toLowerCase(),
        })))
      })
      .catch(() => {})
    return () => { isMounted = false }
  }, [])

  const firstName = (user?.fullName || user?.full_name || '').trim().split(/\s+/)[0]
  const translatedFirstName = useTranslatedText(firstName)
  const name = translatedFirstName || firstName || t('citizen:dashboard.defaultName')
  const hour = new Date().getHours()
  const greetingKey = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'

  const statTiles = [
    { label: t('citizen:home.pending'), value: stats.pending, icon: LuClock, tint: '#ff9f0a' },
    { label: t('citizen:home.resolved'), value: stats.resolved, icon: LuCircleCheck, tint: '#34c759' },
    { label: t('citizen:home.total'), value: stats.total, icon: LuLayers, tint: '#5e5ce6' },
  ]
  const explore = [
    { to: '/citizen/map', icon: LuMapPinned, tint: '#34c759', title: t('citizen:home.nearby.title'), sub: t('citizen:home.nearby.sub') },
    { to: '/citizen/feed', icon: LuNewspaper, tint: '#0071e3', title: t('citizen:home.feed.title'), sub: t('citizen:home.feed.sub') },
    { to: '/citizen/reports', icon: LuFileText, tint: '#5e5ce6', title: t('citizen:home.reports.title'), sub: t('citizen:home.reports.sub') },
    { to: '/citizen/chatbot', icon: LuMessageCircle, tint: '#ff9f0a', title: t('citizen:home.assistant.title'), sub: t('citizen:home.assistant.sub') },
  ]

  const initial = (name || 'C').trim().charAt(0).toUpperCase()

  return (
    <MotionConfig reducedMotion="user">
      <div className="md:hidden">
        <MobileHome stats={stats} statsLoading={statsLoading} recent={recent} initial={initial} />
      </div>
      <div className="cz-flow hidden md:block max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-10">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
          <p className="text-[15px] font-medium text-[#86868b]">{t(`citizen:home.greeting.${greetingKey}`)}</p>
          <h1 className="text-[34px] sm:text-[40px] leading-tight font-semibold tracking-[-0.03em] text-[#1d1d1f]">{name}</h1>
        </motion.div>

        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...spring, delay: 0.05 }}
          className="relative mt-6 overflow-hidden rounded-[28px] p-6 sm:p-8 text-white bg-gradient-to-br from-[#2997ff] via-[#0071e3] to-[#0050a0] shadow-[0_18px_44px_rgba(0,113,227,0.32)]"
        >
          <div className="absolute -right-10 -top-10 w-48 h-48 rounded-[9999px] bg-white/10" aria-hidden />
          <div className="absolute -right-4 bottom-[-60px] w-40 h-40 rounded-[9999px] bg-white/10" aria-hidden />
          <div className="relative">
            <h2 className="text-[26px] sm:text-[30px] font-semibold tracking-[-0.02em] leading-tight">{t('citizen:home.heroTitle')}</h2>
            <p className="mt-1.5 text-[16px] text-white/85">{t('citizen:home.heroBody')}</p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => navigate('/citizen/submit')}
              className="mt-6 h-12 px-5 rounded-[9999px] bg-white text-[#0071e3] text-[16px] font-semibold inline-flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.12)]"
            >
              <LuPlus className="w-5 h-5" strokeWidth={2.6} /> {t('common:tabs.report')}
            </motion.button>
          </div>
        </motion.div>

        {/* Your reports */}
        <h3 className="mt-9 mb-3 text-[20px] font-semibold tracking-[-0.01em] text-[#1d1d1f]">{t('citizen:home.yourReports')}</h3>
        <div className="grid grid-cols-3 gap-3">
          {statTiles.map((s, i) => (
            <motion.button
              key={s.label}
              type="button"
              onClick={() => navigate('/citizen/reports')}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.1 + i * 0.05 }}
              whileTap={{ scale: 0.97 }}
              className="text-left rounded-[22px] bg-white ring-1 ring-black/[0.04] shadow-[0_4px_18px_rgba(0,0,0,0.04)] p-4"
            >
              <s.icon className="w-5 h-5" style={{ color: s.tint }} />
              <p className="mt-3 text-[28px] font-semibold tracking-[-0.02em] text-[#1d1d1f] tabular-nums leading-none">
                {statsLoading ? <span className="inline-block w-8 h-7 rounded-[8px] bg-black/[0.06] animate-pulse" /> : s.value}
              </p>
              <p className="mt-1.5 text-[13px] text-[#86868b] truncate">{s.label}</p>
            </motion.button>
          ))}
        </div>

        {/* Explore */}
        <h3 className="mt-9 mb-3 text-[20px] font-semibold tracking-[-0.01em] text-[#1d1d1f]">{t('citizen:home.explore')}</h3>
        <div className="rounded-[22px] bg-white ring-1 ring-black/[0.04] shadow-[0_4px_18px_rgba(0,0,0,0.04)] overflow-hidden divide-y divide-black/[0.06]">
          {explore.map(({ to, icon: Icon, tint, title, sub }, i) => (
            <motion.button
              key={to}
              type="button"
              onClick={() => navigate(to)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.15 + i * 0.04 }}
              className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left hover:bg-black/[0.02] active:bg-black/[0.04] transition-colors"
            >
              <span className="w-10 h-10 rounded-[12px] flex items-center justify-center flex-shrink-0" style={{ background: `${tint}1a`, color: tint }}>
                <Icon className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-medium text-[#1d1d1f]">{title}</span>
                <span className="block text-[13px] text-[#86868b] truncate">{sub}</span>
              </span>
              <LuChevronRight className="w-4 h-4 text-[#c7c7cc] flex-shrink-0" />
            </motion.button>
          ))}
        </div>
      </div>
    </MotionConfig>
  )
}
