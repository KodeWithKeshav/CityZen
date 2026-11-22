import { useEffect, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LuLocateFixed, LuLoaderCircle, LuMapPin, LuImage, LuPencil } from 'react-icons/lu'
import { categoryMeta, spring } from './constants'
import { StepHeading, Toggle } from './ui'

const DEFAULT_CENTER = [
  Number(import.meta.env.VITE_MAP_DEFAULT_LAT) || 20.5937,
  Number(import.meta.env.VITE_MAP_DEFAULT_LNG) || 78.9629,
]

const pinIcon = L.divIcon({
  className: 'cz-pin',
  html: '<div class="cz-pin__head"><div class="cz-pin__dot"></div></div><div class="cz-pin__shadow"></div>',
  iconSize: [36, 48],
  iconAnchor: [18, 44],
})

function FlyTo({ position }) {
  const map = useMap()
  const last = useRef(null)
  useEffect(() => {
    if (!position) return
    const key = position.join(',')
    if (last.current === key) return
    const first = last.current === null
    last.current = key
    if (first) map.setView(position, 17)
    else map.flyTo(position, Math.max(map.getZoom(), 16), { duration: 0.6 })
  }, [position, map])
  return null
}

function ClickToMove({ onMove }) {
  useMapEvents({ click: e => onMove(e.latlng.lat, e.latlng.lng) })
  return null
}

/**
 * Step 3: confirm location on a map (draggable pin), privacy switch and a
 * compact summary, then send.
 */
export default function ConfirmStep({ form, location, onMovePin, onLocate, onHideExactChange, goToStep }) {
  const { t } = useTranslation('complaint')
  const position = location.lat != null && location.lng != null ? [location.lat, location.lng] : null
  const meta = categoryMeta(form.category)
  const eventHandlers = useMemo(() => ({
    dragend: e => {
      const { lat, lng } = e.target.getLatLng()
      onMovePin(lat, lng)
    },
  }), [onMovePin])

  return (
    <div>
      <StepHeading title={t('flow.confirm.heading')} hint={t('flow.confirm.hint')} />

      {/* Map */}
      <div className="relative rounded-[28px] overflow-hidden ring-1 ring-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.06)] h-[280px] sm:h-[320px] bg-[#f5f5f7]">
        <MapContainer
          center={position || DEFAULT_CENTER}
          zoom={position ? 17 : 5}
          zoomControl={false}
          attributionControl
          className="h-full w-full cz-map"
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            subdomains="abcd"
            maxZoom={20}
          />
          <FlyTo position={position} />
          <ClickToMove onMove={onMovePin} />
          {position && <Marker position={position} icon={pinIcon} draggable eventHandlers={eventHandlers} />}
        </MapContainer>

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
          {position && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute z-[500] bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-[9999px] bg-black/60 backdrop-blur-md text-white text-[12px] whitespace-nowrap pointer-events-none"
            >
              {t('flow.confirm.dragHint')}
            </motion.div>
          )}
        </AnimatePresence>

        {!position && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center pointer-events-none">
            <div className="px-4 py-2 rounded-[9999px] bg-white/90 backdrop-blur text-[14px] text-[#1d1d1f] shadow flex items-center gap-2">
              {location.status === 'locating' && <LuLoaderCircle className="w-4 h-4 animate-spin" />}
              {location.status === 'denied' ? t('flow.confirm.locationDenied') : t('flow.confirm.locating')}
            </div>
          </div>
        )}
      </div>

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
