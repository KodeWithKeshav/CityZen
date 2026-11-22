import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MapContainer, TileLayer, Popup, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet.heat'
import { makeApiCall, apiClient } from '../../services/api'
import toast from 'react-hot-toast'
import 'leaflet/dist/leaflet.css'
import { HiX, HiArrowRight, HiSparkles } from 'react-icons/hi'
import { getPriorityTier } from '../../utils/priorityUtils'
import { useTranslatedList } from '../../context/TranslationContext'
import ExplainAiModal from '../../components/ExplainAiModal'

// Fix default marker icons
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

const MAP_LAYERS = {
  google: {
    url: `https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&key=${GOOGLE_MAPS_API_KEY}`,
    attribution: '&copy; <a href="https://maps.google.com">Google Maps</a>'
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }
}

const ACTIVE_MAP_LAYER = GOOGLE_MAPS_API_KEY ? MAP_LAYERS.google : MAP_LAYERS.osm

const DEFAULT_MAP_LAT = Number(import.meta.env.VITE_MAP_DEFAULT_LAT) || 20.5937
const DEFAULT_MAP_LNG = Number(import.meta.env.VITE_MAP_DEFAULT_LNG) || 78.9629
const DEFAULT_MAP_ZOOM = Number(import.meta.env.VITE_MAP_DEFAULT_ZOOM) || 5

const STATUS_COLORS = {
  pending: '#B45309', // amber-700
  resolved: '#047857', // emerald-700
  in_progress: '#1D4ED8', // blue-700
  'in-progress': '#1D4ED8',
  rejected: '#BE123C', // rose-700
  active: '#1D4ED8'
}

function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
  const R = 6371
  const dLat = (lat2 - lat1) * (Math.PI / 180)
  const dLon = (lon2 - lon1) * (Math.PI / 180)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

if (typeof window !== 'undefined' && !window.L) {
  window.L = L
}

function HeatmapLayer({ points, maxZoom = 17, radius = 25, blur = 15, max = 5 }) {
  const map = useMap()
  useEffect(() => {
    if (!map || !points || points.length === 0) return
    const heatData = points
      .map(p => [
        Number(p.lat ?? p.latitude),
        Number(p.lng ?? p.longitude),
        Number(p.weight || 1)
      ])
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0))

    if (heatData.length === 0) return

    if (typeof L.heatLayer === 'function') {
      const heat = L.heatLayer(heatData, { radius, blur, maxZoom, max }).addTo(map)
      return () => {
        try {
          map.removeLayer(heat)
        } catch {
          // ignore cleanup error
        }
      }
    } else {
      console.warn('L.heatLayer not available, falling back to pins')
    }
  }, [map, points, radius, blur, maxZoom, max])
  return null
}

function MapAutoCenter({ points }) {
  const map = useMap()
  useEffect(() => {
    if (!points || points.length === 0) return
    const validCoords = points
      .map(p => [Number(p.lat || p.latitude), Number(p.lng || p.longitude)])
      .filter(([lat, lng]) => !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0)

    if (validCoords.length === 0) return

    if (validCoords.length === 1) {
      map.setView(validCoords[0], 14, { animate: true })
    } else {
      const bounds = L.latLngBounds(validCoords)
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14, animate: true })
      }
    }
  }, [map, points])
  return null
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng)
    }
  })
  return null
}

export default function ComplaintMap() {
  const { t } = useTranslation(['citizen', 'admin', 'common'])
  const [data, setData] = useState({ points: [], statistics: null })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [timeRange, setTimeRange] = useState('all') // 'all', '30', '90', '365'
  const [viewMode, setViewMode] = useState('heatmap') // 'heatmap' or 'pins'
  const [selectedZonePoints, setSelectedZonePoints] = useState(null)
  const [explainModalState, setExplainModalState] = useState({ isOpen: false, imageUrl: null, title: '', category: undefined })
  const navigate = useNavigate()

  useEffect(() => {
    const fetchHeatMap = async () => {
      setLoading(true)
      try {
        const url = timeRange === 'all'
          ? apiClient.heatMap.data
          : `${apiClient.heatMap.data}?days=${timeRange}`
        const res = await makeApiCall(url)
        if (res.success && res.data) {
          setData(res.data)
        } else {
          toast.error(res.message || t('citizen:complaintMap.loadFailed'))
        }
      } catch {
        toast.error(t('citizen:complaintMap.loadFailed'))
      } finally {
        setLoading(false)
      }
    }
    fetchHeatMap()
  }, [timeRange])

  const mapped = useMemo(() => {
    return (data.points || []).filter(c => {
      const lat = Number(c.lat ?? c.latitude)
      const lng = Number(c.lng ?? c.longitude)
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return false
      if (filter === 'all') return true
      const normalizedStatus = (c.status || '').toLowerCase().replace(/-/g, '_')
      return normalizedStatus === filter || c.markerType === filter
    })
  }, [data.points, filter])

  const zonePointsList = useMemo(() => selectedZonePoints || [], [selectedZonePoints])
  const translatedMapped = useTranslatedList(mapped, ['title', 'location', 'tooltip'])
  const translatedZonePoints = useTranslatedList(zonePointsList, ['title', 'location', 'tooltip'])

  const handleMapClick = (latlng) => {
    const radiusKm = 2.0
    const nearby = mapped.filter(p => {
      const lat = Number(p.lat ?? p.latitude)
      const lng = Number(p.lng ?? p.longitude)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false
      const dist = getDistanceFromLatLonInKm(latlng.lat, latlng.lng, lat, lng)
      return dist <= radiusKm
    })
    setSelectedZonePoints(nearby)
  }

  const center = mapped.length > 0
    ? [Number(mapped[0].lat ?? mapped[0].latitude), Number(mapped[0].lng ?? mapped[0].longitude)]
    : [DEFAULT_MAP_LAT, DEFAULT_MAP_LNG]

  return (
    <div className="p-3 sm:p-4 lg:p-6 min-h-[calc(100dvh-56px)] lg:h-[calc(100dvh-56px)] flex flex-col">
      <div className="flex-1 flex flex-col border border-neutral-300 bg-white min-h-[540px]">
        {/* Top Header & Telemetry Banner */}
        <div className="p-3 sm:p-4 border-b border-neutral-300 bg-white z-10">
          <div className="flex items-start justify-between flex-wrap gap-3 sm:gap-4 mb-3 sm:mb-4">
            <div>
              <div className="font-mono text-xs text-neutral-500 uppercase tracking-widest mb-0.5">
                {t('citizen:complaintMap.telemetryLabel')}
              </div>
              <h1 className="font-serif text-xl sm:text-2xl font-bold text-neutral-900 uppercase">
                {t('citizen:complaintMap.title')}
              </h1>
              <p className="text-xs text-neutral-600 font-sans mt-0.5">
                {t('citizen:complaintMap.trackingDesc', { count: mapped.length })}
              </p>
            </div>

            <div className="flex w-full sm:w-auto border border-neutral-300" data-tour="map-modes">
              <button
                onClick={() => { setViewMode('heatmap'); setSelectedZonePoints(null); }}
                className={`flex-1 sm:flex-initial px-3 sm:px-4 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors ${viewMode === 'heatmap'
                  ? 'bg-neutral-900 text-white font-bold'
                  : 'bg-white text-neutral-700 hover:bg-neutral-100'
                  }`}
              >
                {t('citizen:complaintMap.heatmapMode')}
              </button>
              <button
                onClick={() => { setViewMode('pins'); setSelectedZonePoints(null); }}
                className={`flex-1 sm:flex-initial px-3 sm:px-4 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors border-l border-neutral-300 ${viewMode === 'pins'
                  ? 'bg-neutral-900 text-white font-bold'
                  : 'bg-white text-neutral-700 hover:bg-neutral-100'
                  }`}
              >
                {t('citizen:complaintMap.pinsMode')}
              </button>
            </div>
          </div>

          {/* Global Statistics Grid */}
          {data.statistics && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 mb-3 sm:mb-4 font-mono text-xs">
              <div className="border border-neutral-200 p-2.5 sm:p-3 bg-neutral-50 flex sm:block items-center justify-between">
                <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">
                  {t('citizen:complaintMap.totalTelemetry')}
                </span>
                <span className="text-lg sm:text-xl font-bold text-neutral-900">
                  {data.statistics.total ?? 0}
                </span>
              </div>
              <div className="border border-neutral-200 p-2.5 sm:p-3 bg-neutral-50 flex sm:block items-center justify-between">
                <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">
                  {t('citizen:complaintMap.resolvedIncidents')}
                </span>
                <span className="text-lg sm:text-xl font-bold text-neutral-900">
                  {data.statistics.resolved ?? 0}
                </span>
              </div>
              <div className="border border-neutral-200 p-2.5 sm:p-3 bg-neutral-50 flex sm:block items-center justify-between">
                <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">
                  {t('citizen:complaintMap.resolutionEfficiency')}
                </span>
                <span className="text-lg sm:text-xl font-bold text-neutral-900">
                  {data.statistics.resolutionRate ?? 0}%
                </span>
              </div>
            </div>
          )}

          {/* Filters & Status Legend */}
          <div className="flex items-center justify-between flex-wrap gap-3 font-mono text-xs pt-1" data-tour="map-filters">
            <div className="flex gap-1.5 flex-wrap items-center">
              <span className="text-[10px] text-neutral-400 uppercase font-mono mr-1">{t('citizen:complaintMap.statusLabel')}</span>
              {['all', 'pending', 'in_progress', 'resolved'].map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-2.5 sm:px-3 py-1 border uppercase tracking-wider transition-colors ${filter === f
                    ? 'bg-neutral-900 text-white border-black font-bold'
                    : 'border-neutral-300 text-neutral-700 hover:border-black bg-white'
                    }`}
                >
                  {t(`common:statusFilters.${f}`, f.replace(/_/g, ' '))}
                </button>
              ))}

              <span className="text-[10px] text-neutral-400 uppercase font-mono sm:ml-2 mr-1">{t('citizen:complaintMap.timeLabel')}</span>
              {[
                { id: 'all', label: t('citizen:complaintMap.timeAll') },
                { id: '30', label: t('citizen:complaintMap.time30') },
                { id: '90', label: t('citizen:complaintMap.time90') },
                { id: '365', label: t('citizen:complaintMap.time365') }
              ].map(tr => (
                <button
                  key={tr.id}
                  onClick={() => setTimeRange(tr.id)}
                  className={`px-2.5 py-1 border uppercase tracking-wider text-[11px] transition-colors ${timeRange === tr.id
                    ? 'bg-neutral-900 text-white border-black font-bold'
                    : 'border-neutral-300 text-neutral-700 hover:border-black bg-white'
                    }`}
                >
                  {tr.label}
                </button>
              ))}
            </div>

            <div className="flex gap-3 sm:gap-4 flex-wrap items-center">
              {Object.entries(STATUS_COLORS)
                .filter(([k]) => !k.includes('-') && k !== 'active')
                .map(([status, color]) => (
                  <div key={status} className="flex items-center gap-1.5 text-[11px] text-neutral-600 uppercase">
                    <div className="w-2.5 h-2.5" style={{ backgroundColor: color }} />
                    <span>{t(`common:statusFilters.${status}`, status.replace(/_/g, ' '))}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Map Body & Zone Drawer */}
        <div className="flex-1 relative z-0 flex overflow-hidden min-h-[360px]">
          {loading ? (
            <div className="flex items-center justify-center w-full h-full font-mono text-xs text-neutral-500">
              {t('citizen:complaintMap.initializing')}
            </div>
          ) : (
            <>
              <div className="flex-1 relative h-full" data-tour="map-area">
                <MapContainer
                  center={center}
                  zoom={mapped.length > 0 ? 13 : DEFAULT_MAP_ZOOM}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution={ACTIVE_MAP_LAYER.attribution}
                    url={ACTIVE_MAP_LAYER.url}
                  />

                  <MapClickHandler onMapClick={handleMapClick} />
                  <MapAutoCenter points={mapped} />

                  {viewMode === 'heatmap' && <HeatmapLayer points={mapped} />}

                {viewMode === 'pins' &&
                  translatedMapped.map(c => {
                    const lat = Number(c.lat ?? c.latitude)
                    const lng = Number(c.lng ?? c.longitude)
                    const statusSlug = (c.status || 'pending').toLowerCase().replace(/-/g, '_')
                    const color = STATUS_COLORS[statusSlug] || STATUS_COLORS[(c.status || '').toLowerCase()] || STATUS_COLORS.pending
                    return (
                      <CircleMarker
                        key={c.id}
                        center={[lat, lng]}
                        radius={7}
                        fillColor={color}
                        color="#000000"
                        weight={1.5}
                        opacity={1}
                        fillOpacity={0.9}
                      >
                        <Popup>
                          <div className="font-mono text-xs p-1 max-w-[240px]">
                            {(() => {
                              const pTier = getPriorityTier(c, t)
                              if (pTier.score === null) return null
                              return (
                                <div className={`text-[10px] font-bold tracking-wider uppercase mb-1 px-1.5 py-0.5 border ${pTier.badgeClass}`}>
                                  {t('citizen:complaintMap.scoreBadge', { label: pTier.label, score: pTier.displayScore })}
                                </div>
                              )
                            })()}
                            <h4 className="font-serif font-bold text-neutral-900 text-sm mb-1">
                              {c.title || c.tooltip?.split('\n')[0]}
                            </h4>
                            <p className="text-neutral-500 font-sans text-xs mb-2 line-clamp-2">
                              {(typeof c.location === 'string' ? c.location : c.location?.address) || t('citizen:complaintMap.localCoordinate')}
                            </p>
                            {c.imageUrl && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setExplainModalState({
                                    isOpen: true,
                                    imageUrl: c.imageUrl,
                                    title: c.title || c.tooltip?.split('\n')[0] || t('citizen:complaintDetail.defaultTitle'),
                                    category: c.complaintType || c.category,
                                  })
                                }}
                                className="mb-2 w-full py-1 bg-neutral-900 text-white hover:bg-neutral-800 border border-black font-mono text-[10px] uppercase font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                              >
                                <HiSparkles className="w-3 h-3 text-neutral-300" />
                                {t('citizen:complaintMap.explainAi')}
                              </button>
                            )}
                            <div className="flex items-center justify-between border-t border-neutral-200 pt-2">
                              <span className="uppercase text-[10px] font-bold text-neutral-700">
                                {t(`common:statusFilters.${statusSlug}`, c.status?.replace(/_/g, ' '))}
                              </span>
                              <button
                                data-tour="map-details"
                                onClick={() => navigate(`/citizen/complaint/${c.id}`)}
                                className="text-neutral-900 font-bold hover:underline text-[11px] flex items-center gap-1"
                              >
                                {t('citizen:complaintMap.dossierArrow')}
                              </button>
                            </div>
                          </div>
                        </Popup>
                      </CircleMarker>
                    )
                  })}
                </MapContainer>
              </div>

              {/* Side Panel for Clicked Coordinate Zone */}
              {selectedZonePoints && (
                <div className="absolute inset-0 md:static w-full md:w-80 lg:w-96 md:border-l border-neutral-300 bg-white flex flex-col h-full z-[1000] shadow-xl">
                  <div className="p-4 border-b border-neutral-200 flex justify-between items-center bg-neutral-50 font-mono text-xs">
                    <div>
                      <h3 className="font-bold uppercase tracking-wider text-neutral-900">
                        {t('citizen:complaintMap.auditPerimeter')}
                      </h3>
                      <p className="text-[11px] text-neutral-500">
                        {t('citizen:complaintMap.zoneCount', { count: selectedZonePoints.length })}
                      </p>
                    </div>
                    <button
                      onClick={() => setSelectedZonePoints(null)}
                      className="p-1.5 border border-neutral-300 hover:border-black transition-colors"
                    >
                      <HiX className="w-4 h-4 text-neutral-700" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {translatedZonePoints.length === 0 ? (
                      <div className="text-center py-12 font-mono text-xs text-neutral-500">
                        {t('citizen:complaintMap.noZoneIncidents')}
                      </div>
                    ) : (
                      translatedZonePoints.map(p => {
                        const statusSlug = (p.status || 'pending').toLowerCase().replace(/-/g, '_')
                        const color = STATUS_COLORS[statusSlug] || STATUS_COLORS[(p.status || '').toLowerCase()] || STATUS_COLORS.pending
                        return (
                          <div
                            key={p.id}
                            data-tour="map-details"
                            onClick={() => navigate(`/citizen/complaint/${p.id}`)}
                            className="p-3 border border-neutral-200 hover:border-black cursor-pointer transition-colors bg-white font-mono text-xs"
                          >
                            <div className="flex justify-between items-start mb-1 gap-2">
                              <h4 className="font-serif font-bold text-neutral-900 line-clamp-1 flex-1 text-sm">
                                {p.title || p.tooltip?.split('\n')[0]}
                              </h4>
                              <span
                                className="text-[10px] font-bold px-1.5 py-0.5 uppercase border"
                                style={{ borderColor: color, color: color }}
                              >
                                {t(`common:statusFilters.${statusSlug}`, p.status?.replace(/_/g, ' '))}
                              </span>
                            </div>
                            <p className="text-neutral-500 font-sans text-xs line-clamp-2 mt-1">
                              {(typeof p.location === 'string' ? p.location : p.location?.address) || t('citizen:complaintMap.coordinateRegistered')}
                            </p>
                            <div className="mt-2 pt-1 border-t border-neutral-100 flex justify-end">
                              <span className="text-neutral-900 text-[11px] font-bold flex items-center gap-1 hover:underline">
                                {t('citizen:complaintMap.viewDetails')} <HiArrowRight className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Explain AI Modal (SAM-3 Vision Diagnostics) */}
        <ExplainAiModal
          isOpen={explainModalState.isOpen}
          onClose={() => setExplainModalState(prev => ({ ...prev, isOpen: false }))}
          imageUrl={explainModalState.imageUrl}
          title={explainModalState.title}
          category={explainModalState.category}
        />
      </div>
    </div>
  )
}
