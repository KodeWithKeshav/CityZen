import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import {
  LuSearch, LuArrowRight, LuCamera, LuMapPinned, LuFileText, LuMessageCircle,
  LuChevronRight, LuClock, LuCircleCheck, LuLayers,
} from 'react-icons/lu'
import { CATEGORIES, categoryMeta } from '../../components/submit/constants'

const BLUE = '#0b57d0'
const TILE = '#d3e3fd'

/**
 * Mobile Home, laid out like Google Pay: blue hero with search + avatar and a
 * promo, a row of four action tiles, summary pill chips, then circle rows
 * ("Recent in your city", "Report by type") with "See all" links.
 */
export default function MobileHome({ stats, statsLoading, recent, initial }) {
  const { t } = useTranslation(['citizen', 'common'])
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const search = (e) => {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/citizen/feed?q=${encodeURIComponent(q)}` : '/citizen/feed')
  }

  const actions = [
    { icon: LuCamera, label: t('citizen:home.actions.report'), to: '/citizen/submit' },
    { icon: LuMapPinned, label: t('citizen:home.actions.nearby'), to: '/citizen/map' },
    { icon: LuFileText, label: t('citizen:home.actions.reports'), to: '/citizen/reports' },
    { icon: LuMessageCircle, label: t('citizen:home.actions.assistant'), to: '/citizen/chatbot' },
  ]
  const chips = [
    { icon: LuClock, color: '#e37400', label: t('citizen:home.pending'), value: stats.pending },
    { icon: LuCircleCheck, color: '#188038', label: t('citizen:home.resolved'), value: stats.resolved },
    { icon: LuLayers, color: '#7c4dff', label: t('citizen:home.total'), value: stats.total },
  ]
  const types = ['pothole', 'garbage_dumping', 'fallen_tree', 'road_waterlogging']

  return (
    <div className="cz-flow bg-white min-h-full">
      {/* ── Hero ── */}
      <section
        className="relative overflow-hidden px-4 pb-7"
        style={{
          paddingTop: 'calc(14px + env(safe-area-inset-top))',
          background: 'linear-gradient(180deg, #7cb8ff 0%, #a9d0ff 38%, #d6e8ff 72%, #eef5ff 100%)',
        }}
      >
        <div className="flex items-center gap-3">
          <form onSubmit={search} className="flex-1 min-w-0">
            <label className="h-[52px] rounded-[9999px] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.12)] flex items-center gap-3 px-4">
              <LuSearch className="w-[22px] h-[22px] text-[#1f1f1f] flex-shrink-0" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={t('citizen:home.search')}
                className="min-w-0 flex-1 bg-transparent outline-none text-[16px] text-[#1f1f1f] placeholder:text-[#5f6368]"
              />
            </label>
          </form>
          <button
            type="button"
            onClick={() => navigate('/citizen/settings')}
            aria-label={t('common:tabs.settings')}
            className="w-11 h-11 rounded-[9999px] bg-gradient-to-br from-[#5e5ce6] to-[#0b57d0] text-white text-[17px] font-semibold flex items-center justify-center ring-2 ring-white/70 flex-shrink-0"
          >
            {initial}
          </button>
        </div>

        <div className="mt-7 flex items-center">
          <div className="flex-1 min-w-0 pr-2">
            <h2 className="text-[23px] leading-[1.22] font-medium tracking-[-0.01em] text-[#1f1f1f]">
              <span className="block whitespace-nowrap">{t('citizen:home.heroTitle')}</span>
              <span className="block">{t('citizen:home.heroLine2')}</span>
            </h2>
            <button type="button" onClick={() => navigate('/citizen/submit')} className="mt-5 inline-flex items-center gap-3 text-[17px] font-medium" style={{ color: BLUE }}>
              {t('citizen:home.heroLink')}
              <motion.span whileTap={{ scale: 0.9 }} className="w-10 h-10 rounded-[9999px] flex items-center justify-center text-white" style={{ background: BLUE }}>
                <LuArrowRight className="w-5 h-5" strokeWidth={2.5} />
              </motion.span>
            </button>
          </div>
          <HeroIllustration />
        </div>
      </section>

      {/* ── Action tiles ── */}
      <section className="px-3 pt-6 grid grid-cols-4 gap-1">
        {actions.map(({ icon: Icon, label, to }) => (
          <motion.button
            key={to}
            type="button"
            onClick={() => navigate(to)}
            whileTap={{ scale: 0.94 }}
            className="flex flex-col items-center text-center"
          >
            <span className="w-[68px] h-[68px] rounded-[22px] flex items-center justify-center" style={{ background: TILE, color: BLUE }}>
              <Icon className="w-[30px] h-[30px]" strokeWidth={1.8} />
            </span>
            <span className="mt-2.5 text-[14px] leading-[1.25] text-[#1f1f1f] px-1">{label}</span>
          </motion.button>
        ))}
      </section>

      {/* ── Pill chips ── */}
      <section className="mt-6 flex gap-2.5 overflow-x-auto no-scrollbar px-4">
        {chips.map(({ icon: Icon, color, label, value }) => (
          <button
            key={label}
            type="button"
            onClick={() => navigate('/citizen/reports')}
            className="flex-shrink-0 h-[64px] rounded-[9999px] border border-[#c4c7c5] pl-2.5 pr-6 flex items-center gap-3 bg-white active:bg-[#f1f3f4]"
          >
            <span className="w-10 h-10 rounded-[9999px] bg-[#f1f3f4] flex items-center justify-center" style={{ color }}>
              <Icon className="w-5 h-5" />
            </span>
            <span className="text-left">
              <span className="block text-[13px] text-[#5f6368] leading-tight">{label}</span>
              <span className="block text-[17px] font-medium text-[#1f1f1f] leading-tight tabular-nums">
                {statsLoading ? <span className="inline-block w-6 h-4 rounded-[6px] bg-black/[0.07] animate-pulse align-middle" /> : value}
              </span>
            </span>
          </button>
        ))}
      </section>

      {/* ── Recent in your city ── */}
      <SectionHeader title={t('citizen:home.recentTitle')} action={t('citizen:home.seeAll')} onAction={() => navigate('/citizen/map')} />
      <section className="px-3 grid grid-cols-4 gap-1">
        {recent.length === 0
          ? <p className="col-span-4 px-1 text-[15px] text-[#5f6368]">{t('citizen:home.noRecent')}</p>
          : recent.slice(0, 4).map((c) => {
            const meta = categoryMeta(c.category)
            const Icon = meta?.Icon
            return (
              <motion.button
                key={c.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => navigate(`/citizen/complaint/${c.id}`)}
                className="flex flex-col items-center text-center"
              >
                <span className="w-[68px] h-[68px] rounded-[9999px] flex items-center justify-center text-white text-[26px] font-medium" style={{ background: meta?.tint || '#5f6368' }}>
                  {Icon ? <Icon className="w-8 h-8" /> : (c.title || '?').charAt(0).toUpperCase()}
                </span>
                <span className="mt-2.5 text-[14px] leading-[1.25] text-[#1f1f1f] line-clamp-2 px-1">{c.title}</span>
              </motion.button>
            )
          })}
      </section>

      {/* ── Report by type ── */}
      <SectionHeader title={t('citizen:home.byType')} action={t('citizen:home.seeAll')} onAction={() => navigate('/citizen/submit')} />
      <section className="px-3 pb-8 grid grid-cols-4 gap-1">
        {types.map((key) => {
          const meta = CATEGORIES.find(c => c.key === key)
          return (
            <motion.button key={key} type="button" whileTap={{ scale: 0.94 }} onClick={() => navigate('/citizen/submit')} className="flex flex-col items-center text-center">
              <span className="w-[68px] h-[68px] rounded-[9999px] flex items-center justify-center" style={{ background: TILE, color: BLUE }}>
                <meta.Icon className="w-[30px] h-[30px]" strokeWidth={1.8} />
              </span>
              <span className="mt-2.5 text-[14px] leading-[1.25] text-[#1f1f1f] px-1">{t(`complaint:flow.cat.${key}`)}</span>
            </motion.button>
          )
        })}
      </section>
    </div>
  )
}

function SectionHeader({ title, action, onAction }) {
  return (
    <div className="mt-9 mb-4 px-5 flex items-center justify-between">
      <h3 className="text-[23px] font-normal text-[#1f1f1f]">{title}</h3>
      <button type="button" onClick={onAction} className="flex items-center gap-1.5 text-[17px] font-medium" style={{ color: BLUE }}>
        {action} <LuChevronRight className="w-5 h-5" />
      </button>
    </div>
  )
}

// City skyline with a location pin and a phone: a civic take on the
// illustration style used in Google Pay's hero.
function HeroIllustration() {
  return (
    <motion.svg
      viewBox="0 0 160 150"
      className="w-[124px] h-[118px] flex-shrink-0 -mr-1"
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 22, delay: 0.1 }}
      aria-hidden
    >
      {/* ground */}
      <ellipse cx="88" cy="138" rx="70" ry="9" fill="#ffffff" opacity="0.55" />
      {/* buildings */}
      <rect x="22" y="78" width="26" height="58" rx="4" fill="#c9defb" />
      <rect x="40" y="58" width="30" height="78" rx="4" fill="#b3d0fa" />
      <rect x="104" y="70" width="34" height="66" rx="4" fill="#c9defb" />
      {[0, 1, 2, 3].map(r => [0, 1].map(c => (
        <rect key={`w${r}${c}`} x={46 + c * 12} y={66 + r * 15} width="7" height="8" rx="1.5" fill="#ffffff" opacity="0.85" />
      )))}
      {[0, 1, 2].map(r => [0, 1, 2].map(c => (
        <rect key={`v${r}${c}`} x={109 + c * 9} y={78 + r * 15} width="5" height="7" rx="1.2" fill="#ffffff" opacity="0.85" />
      )))}
      {/* road with a pothole */}
      <path d="M60 136 L120 136 L112 122 L68 122 Z" fill="#8ab4f8" opacity="0.6" />
      <ellipse cx="90" cy="129" rx="9" ry="3" fill="#5f6368" opacity="0.55" />
      {/* phone */}
      <g transform="rotate(-10 120 60)">
        <rect x="104" y="20" width="34" height="58" rx="7" fill="#1f1f1f" />
        <rect x="107" y="24" width="28" height="50" rx="5" fill="#ffffff" />
        <circle cx="121" cy="42" r="7" fill="#d3e3fd" />
        <path d="M121 36.5 a5 5 0 0 1 5 5 c0 3.8 -5 8.5 -5 8.5 s-5 -4.7 -5 -8.5 a5 5 0 0 1 5 -5 z" fill="#0b57d0" />
        <rect x="111" y="56" width="20" height="3" rx="1.5" fill="#d3e3fd" />
        <rect x="114" y="62" width="14" height="3" rx="1.5" fill="#d3e3fd" />
      </g>
      {/* big location pin */}
      <motion.g animate={{ y: [0, -5, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
        <path d="M76 18 a20 20 0 0 1 20 20 c0 15 -20 34 -20 34 s-20 -19 -20 -34 a20 20 0 0 1 20 -20 z" fill="#ea4335" />
        <circle cx="76" cy="38" r="8" fill="#ffffff" />
      </motion.g>
      {/* sparkles */}
      <path d="M140 14 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" fill="#ffffff" />
      <path d="M30 40 l1.4 3.4 l3.4 1.4 l-3.4 1.4 l-1.4 3.4 l-1.4 -3.4 l-3.4 -1.4 l3.4 -1.4 z" fill="#ffffff" opacity="0.9" />
    </motion.svg>
  )
}
