import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { LuLocateFixed, LuLoaderCircle, LuMapPin, LuImage, LuPencil, LuShieldCheck, LuTriangleAlert } from 'react-icons/lu'
import { categoryMeta, spring } from './constants'
import { Button, StepHeading, Toggle } from './ui'
import LocationMap from './LocationMap'

// GPS fixes worse than this are usually Wi-Fi/IP estimates (e.g. desktops).
const APPROXIMATE_ACCURACY_M = 150

/**
 * Step 3: the location comes only from the device's GPS (the pin cannot be
 * moved, so reports can't be placed somewhere the citizen isn't), plus the
 * privacy switch and a compact summary, then send.
 */
export default function ConfirmStep({ form, location, onLocate, onHideExactChange, goToStep }) {
  const { t } = useTranslation('complaint')
  const hasFix = location.lat != null && location.lng != null
  const meta = categoryMeta(form.category)
  const approximate = hasFix && typeof location.accuracy === 'number' && location.accuracy > APPROXIMATE_ACCURACY_M

  return (
    <div>
      <StepHeading title={t('flow.confirm.heading')} hint={t('flow.confirm.hint')} />

      {/* Map (read-only, pinned to the GPS fix) */}
      <div data-tour="submit-map" className="relative rounded-[28px] overflow-hidden ring-1 ring-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.06)] h-[280px] sm:h-[320px] bg-[#f5f5f7]">
        <LocationMap lat={location.lat} lng={location.lng} accuracy={location.accuracy} />

        <button
          type="button"
          onClick={onLocate}
          aria-label={t('flow.confirm.locate')}
          className="absolute z-[500] top-3 right-3 h-10 pl-3 pr-4 rounded-[9999px] bg-white/90 backdrop-blur-md shadow-[0_2px_10px_rgba(0,0,0,0.15)]
            flex items-center gap-2 text-[14px] font-medium text-[#0066cc] hover:bg-white active:scale-95 transition"
        >
          {location.status === 'locating' ? <LuLoaderCircle className="w-4 h-4 animate-spin" /> : <LuLocateFixed className="w-4 h-4" />}
          <span className="hidden sm:inline">{t('flow.confirm.locate')}</span>
        </button>

        <AnimatePresence>
          {hasFix && typeof location.accuracy === 'number' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute z-[500] bottom-3 left-3 px-3 py-1.5 rounded-[9999px] bg-black/60 backdrop-blur-md text-white text-[12px] whitespace-nowrap pointer-events-none flex items-center gap-1.5"
            >
              <LuShieldCheck className="w-3.5 h-3.5" />
              {t('flow.confirm.accuracy', { meters: Math.round(location.accuracy) })}
            </motion.div>
          )}
        </AnimatePresence>

        {!hasFix && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center p-6 bg-white/40 backdrop-blur-[2px]">
            {location.status === 'denied' ? (
              <div className="max-w-sm text-center rounded-[22px] bg-white/95 px-5 py-5 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
                <LuMapPin className="w-7 h-7 mx-auto text-[#ff3b30]" />
                <p className="mt-2 text-[15px] text-[#1d1d1f] leading-snug">{t('flow.confirm.locationDenied')}</p>
                <Button variant="blue" icon={LuLocateFixed} className="mt-4 h-10 text-[14px]" onClick={onLocate}>
                  {t('flow.confirm.retry')}
                </Button>
              </div>
            ) : (
              <div className="px-4 py-2 rounded-[9999px] bg-white/90 backdrop-blur text-[14px] text-[#1d1d1f] shadow flex items-center gap-2">
                <LuLoaderCircle className="w-4 h-4 animate-spin" />
                {t('flow.confirm.locating')}
              </div>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>
        {approximate && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={spring}
            className="overflow-hidden"
          >
            <div className="mt-4 flex gap-3 rounded-[18px] bg-[#fff8eb] ring-1 ring-[#ff9f0a]/25 px-4 py-3">
              <LuTriangleAlert className="w-5 h-5 text-[#ff9f0a] flex-shrink-0 mt-0.5" />
              <p className="text-[14px] text-[#1d1d1f] leading-snug">{t('flow.confirm.approximate')}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Address */}
      <div className="mt-4 flex items-start gap-3 px-1">
        <LuMapPin className="w-5 h-5 text-[#ff3b30] flex-shrink-0 mt-0.5" />
        <p className="text-[15px] text-[#1d1d1f] leading-snug min-h-[22px]">
          {location.geocoding ? <span className="text-[#86868b]">{t('flow.confirm.locating')}</span>
            : location.address || <span className="text-[#86868b]">{t('flow.confirm.needLocation')}</span>}
        </p>
      </div>

      {/* Privacy + summary */}
      <div className="mt-5 rounded-[24px] bg-white ring-1 ring-black/[0.05] divide-y divide-black/[0.06]">
        <div className="px-5 py-4">
          <Toggle
            checked={form.hideExact}
            onChange={onHideExactChange}
            label={t('flow.confirm.hideExact')}
            description={t('flow.confirm.hideExactDesc')}
          />
        </div>

        <SummaryRow label={t('flow.confirm.issue')} onEdit={() => goToStep(0)} editLabel={t('flow.confirm.edit')}>
          <div className="flex items-center gap-3">
            {form.photo.previewUrl ? (
              <img src={form.photo.previewUrl} alt="" className="w-12 h-12 rounded-[12px] object-cover" />
            ) : (
              <span className="w-12 h-12 rounded-[12px] bg-[#f5f5f7] flex items-center justify-center text-[#aeaeb2]" title={t('flow.confirm.noPhoto')}>
                <LuImage className="w-5 h-5" />
              </span>
            )}
            <span className="flex items-center gap-2 text-[15px] font-medium text-[#1d1d1f]">
              {meta && <meta.Icon className="w-4 h-4" style={{ color: meta.tint }} />}
              {t(`flow.cat.${form.category}`)}
            </span>
          </div>
        </SummaryRow>

        <SummaryRow label={t('flow.confirm.description')} onEdit={() => goToStep(1)} editLabel={t('flow.confirm.edit')}>
          <p className="text-[15px] text-[#1d1d1f] leading-snug line-clamp-3 whitespace-pre-line">{form.description}</p>
        </SummaryRow>
      </div>
    </div>
  )
}

function SummaryRow({ label, onEdit, editLabel, children }) {
  return (
    <motion.div layout transition={spring} className="px-5 py-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[13px] font-medium text-[#86868b]">{label}</span>
        <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 text-[14px] text-[#0066cc] hover:underline">
          <LuPencil className="w-3.5 h-3.5" /> {editLabel}
        </button>
      </div>
      {children}
    </motion.div>
  )
}
