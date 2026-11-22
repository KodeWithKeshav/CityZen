import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import {
  LuCamera, LuImagePlus, LuSparkles, LuCheck, LuRotateCcw, LuTriangleAlert, LuChevronRight,
} from 'react-icons/lu'
import { makeApiCall, apiClient } from '../../services/api'
import { CATEGORIES, CATEGORY_KEYS, categoryMeta, MAX_IMAGE_BYTES, spring } from './constants'
import { uploadToCloudinary } from './helpers'
import { Button, StepHeading } from './ui'

/**
 * Step 1: photo first. SAM3 looks at the photo (no category sent), the
 * citizen confirms the suggested category or picks another one.
 *
 * form fields used: category, categoryConfirmed, noPhoto,
 * photo { previewUrl, imageUrl, detections, primaryClass, confidence }
 */
export default function PhotoStep({ form, update }) {
  const { t } = useTranslation('complaint')
  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const [phase, setPhase] = useState(form.photo.imageUrl ? 'result' : 'idle') // idle|uploading|analyzing|result|error
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const [picking, setPicking] = useState(form.noPhoto && !form.categoryConfirmed)
  const [mismatch, setMismatch] = useState(null) // category key the photo doesn't show
  const [dragOver, setDragOver] = useState(false)

  const catLabel = key => t(`flow.cat.${key}`)
  const { photo } = form
  const detectedKeys = (photo.detections || []).map(d => d.class)

  const reset = () => {
    if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl)
    update({
      category: '', categoryConfirmed: false, noPhoto: false,
      photo: { previewUrl: null, imageUrl: null, detections: [], primaryClass: null, confidence: null },
    })
    setPhase('idle'); setError(null); setPicking(false); setMismatch(null); setProgress(0)
  }

  const handleFile = async (file) => {
    if (!file) return
    if (!file.type?.startsWith('image/')) { setError(t('flow.photo.notImage')); setPhase('error'); return }
    if (file.size > MAX_IMAGE_BYTES) { setError(t('flow.photo.tooLarge')); setPhase('error'); return }

    if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl)
    const previewUrl = URL.createObjectURL(file)
    update({
      category: '', categoryConfirmed: false, noPhoto: false,
      photo: { previewUrl, imageUrl: null, detections: [], primaryClass: null, confidence: null },
    })
    setError(null); setMismatch(null); setPicking(false); setProgress(0)
    setPhase('uploading')

    try {
      const imageUrl = await uploadToCloudinary(file, setProgress)
      setPhase('analyzing')
      const result = await makeApiCall(apiClient.imageAnalysis.validate, {
        method: 'POST',
        body: JSON.stringify({ imageUrl }),
        timeoutMs: 60000,
      })
      if (result.success === false) throw new Error(result.message || 'validation failed')

      const detections = Array.isArray(result.detections) ? result.detections : []
      const primary = CATEGORY_KEYS.includes(result.primaryClass) ? result.primaryClass : null
      update({
        category: primary || '',
        categoryConfirmed: false,
        photo: { previewUrl, imageUrl, detections, primaryClass: primary, confidence: primary ? result.confidence : null },
      })
      setPhase('result')
    } catch {
      setError(t('flow.photo.failed'))
      setPhase('error')
    }
  }

  const onInput = e => { handleFile(e.target.files?.[0]); e.target.value = '' }

  const choose = (key) => {
    if (form.noPhoto) {
      update({ category: key, categoryConfirmed: true })
      return
    }
    const det = (photo.detections || []).find(d => d.class === key)
    if (det) {
      update({ category: key, categoryConfirmed: true, photo: { ...photo, confidence: det.confidence ?? photo.confidence } })
      setMismatch(null); setPicking(false)
    } else {
      setMismatch(key)
    }
  }

  const continueWithoutPhoto = (key = mismatch) => {
    if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl)
    update({
      noPhoto: true,
      category: key || '',
      categoryConfirmed: !!key,
      photo: { previewUrl: null, imageUrl: null, detections: [], primaryClass: null, confidence: null },
    })
    setPhase('idle'); setMismatch(null); setError(null); setPicking(!key)
  }

  const busy = phase === 'uploading' || phase === 'analyzing'
  const hasPreview = !!photo.previewUrl
  const suggestion = photo.primaryClass

  return (
    <div>
      <StepHeading title={t('flow.photo.heading')} hint={t('flow.photo.hint')} />

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onInput} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={onInput} />

      <AnimatePresence mode="wait" initial={false}>
        {!hasPreview && !form.noPhoto && (
          <motion.div
            key="drop"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={spring}
          >
            <div
              data-tour="submit-photo"
              onDragOver={e => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]) }}
              className={`relative rounded-[28px] border-2 border-dashed transition-all duration-300 px-6 py-12 sm:py-16
                flex flex-col items-center text-center ${dragOver ? 'border-[#0071e3] bg-[#0071e3]/[0.04] scale-[1.01]' : 'border-black/10 bg-white'}`}
            >
              <motion.div
                className="w-20 h-20 rounded-[24px] bg-gradient-to-br from-[#f5f5f7] to-[#e8e8ed] flex items-center justify-center mb-6"
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              >
                <LuCamera className="w-9 h-9 text-[#1d1d1f]" strokeWidth={1.6} />
              </motion.div>
              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <Button icon={LuCamera} onClick={() => cameraRef.current?.click()}>{t('flow.photo.take')}</Button>
                <Button variant="secondary" icon={LuImagePlus} onClick={() => galleryRef.current?.click()}>{t('flow.photo.choose')}</Button>
              </div>
              <p className="mt-4 text-[13px] text-[#86868b] hidden sm:block">{t('flow.photo.dropHint')}</p>
            </div>
            <div className="mt-5 text-center">
              <button type="button" onClick={() => continueWithoutPhoto(null)} className="text-[15px] text-[#0066cc] hover:underline">
                {t('flow.photo.noPhoto')}
              </button>
            </div>
          </motion.div>
        )}

        {hasPreview && (
          <motion.div
            key="preview"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={spring}
          >
            <div className="relative rounded-[28px] overflow-hidden bg-black/5 aspect-[4/3] shadow-[0_8px_30px_rgba(0,0,0,0.08)]">
              <img src={photo.previewUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />

              {/* Scanning overlay while uploading / analyzing */}
              <AnimatePresence>
                {busy && (
                  <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <div className="absolute inset-0 bg-black/25" />
                    {phase === 'analyzing' && (
                      <motion.div
                        className="absolute inset-x-0 h-28 bg-gradient-to-b from-transparent via-white/45 to-transparent"
                        animate={{ top: ['-20%', '100%'] }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                      />
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <div className="flex items-center gap-2 text-white text-[15px] font-medium drop-shadow">
                        <LuSparkles className="w-4 h-4" />
                        {phase === 'uploading' ? t('flow.photo.uploading') : t('flow.photo.analyzing')}
                      </div>
                      {phase === 'uploading' && (
                        <div className="mt-3 h-1 rounded-[9999px] bg-white/30 overflow-hidden">
                          <motion.div className="h-full bg-white rounded-[9999px]" animate={{ width: `${Math.round(progress * 100)}%` }} transition={{ ease: 'easeOut' }} />
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {!busy && (
                <motion.div className="absolute top-4 right-4" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                  <Button variant="light" icon={LuRotateCcw} className="h-10 px-4 text-[14px]" onClick={reset}>{t('flow.photo.retake')}</Button>
                </motion.div>
              )}
            </div>

            {/* Result card */}
            <AnimatePresence mode="wait">
              {phase === 'result' && suggestion && !picking && !mismatch && (
                <SuggestionCard
                  key="suggest"
                  label={catLabel(form.category || suggestion)}
                  categoryKey={form.category || suggestion}
                  confidence={photo.confidence}
                  confirmed={form.categoryConfirmed}
                  onYes={() => update({ categoryConfirmed: true })}
                  onChange={() => { setPicking(true); update({ categoryConfirmed: false }) }}
                  t={t}
                />
              )}
              {(phase === 'error' || (phase === 'result' && !suggestion)) && !picking && (
                <Notice
                  key="noissue"
                  tone="warn"
                  text={phase === 'error' ? error : t('flow.photo.noIssue')}
                  actions={[
                    { label: t('flow.photo.retake'), onClick: reset, variant: 'primary', icon: LuRotateCcw },
                    { label: t('flow.photo.continueWithout'), onClick: () => continueWithoutPhoto(null), variant: 'secondary' },
                  ]}
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {!hasPreview && form.noPhoto && phase === 'error' && (
          <Notice key="err" tone="warn" text={error} actions={[{ label: t('flow.photo.retake'), onClick: reset, variant: 'primary' }]} />
        )}
      </AnimatePresence>

      {/* Category picker */}
      <AnimatePresence>
        {(picking || form.noPhoto) && (
          <motion.div
            key="picker"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={spring}
            className="mt-6"
          >
            <p className="text-[17px] font-semibold text-[#1d1d1f] mb-3">{t('flow.photo.pickTitle')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {CATEGORIES.map(({ key, Icon, tint }, i) => {
                const selected = form.category === key && form.categoryConfirmed
                const inPhoto = !form.noPhoto && detectedKeys.includes(key)
                return (
                  <motion.button
                    key={key}
                    type="button"
                    onClick={() => choose(key)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...spring, delay: i * 0.03 }}
                    whileTap={{ scale: 0.96 }}
                    className={`relative text-left rounded-[20px] p-4 bg-white transition-shadow duration-200 focus:outline-none
                      focus-visible:ring-4 focus-visible:ring-[#0071e3]/30 ${selected
                        ? 'ring-2 ring-[#0071e3] shadow-[0_4px_16px_rgba(0,113,227,0.15)]'
                        : 'ring-1 ring-black/[0.06] hover:shadow-[0_4px_16px_rgba(0,0,0,0.06)]'}`}
                  >
                    <span className="w-10 h-10 rounded-[12px] flex items-center justify-center mb-3" style={{ background: `${tint}22`, color: tint }}>
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="block text-[15px] font-medium text-[#1d1d1f] leading-tight">{catLabel(key)}</span>
                    {inPhoto && <span className="absolute top-3 right-3 w-2 h-2 rounded-[9999px] bg-[#34c759]" aria-hidden />}
                    {selected && (
                      <motion.span layoutId="cat-check" className="absolute top-3 right-3 w-6 h-6 rounded-[9999px] bg-[#0071e3] text-white flex items-center justify-center">
                        <LuCheck className="w-3.5 h-3.5" strokeWidth={3} />
                      </motion.span>
                    )}
                  </motion.button>
                )
              })}
            </div>

            <AnimatePresence>
              {mismatch && (
                <Notice
                  key="mismatch"
                  tone="warn"
                  text={t('flow.photo.notInPhoto', { category: catLabel(mismatch) })}
                  actions={[
                    { label: t('flow.photo.retake'), onClick: reset, variant: 'primary', icon: LuRotateCcw },
                    { label: t('flow.photo.continueWithout'), onClick: () => continueWithoutPhoto(mismatch), variant: 'secondary' },
                  ]}
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SuggestionCard({ label, categoryKey, confidence, confirmed, onYes, onChange, t }) {
  const meta = categoryMeta(categoryKey)
  const Icon = meta?.Icon
  return (
    <motion.div
      data-tour="submit-suggestion"
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8 }}
      transition={spring}
      className="mt-5 rounded-[24px] bg-white p-5 ring-1 ring-black/[0.05] shadow-[0_4px_24px_rgba(0,0,0,0.05)]"
    >
      <div className="flex items-center gap-4">
        {Icon && (
          <span className="w-12 h-12 rounded-[14px] flex items-center justify-center flex-shrink-0" style={{ background: `${meta.tint}22`, color: meta.tint }}>
            <Icon className="w-6 h-6" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-[#0066cc] flex items-center gap-1">
            <LuSparkles className="w-3.5 h-3.5" />
            {typeof confidence === 'number' && t('flow.photo.confidence', { value: Math.round(confidence * 100) })}
          </p>
          <p className="text-[19px] font-semibold tracking-[-0.01em] text-[#1d1d1f] truncate">{t('flow.photo.detected', { category: label })}</p>
        </div>
        <AnimatePresence>
          {confirmed && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              className="w-8 h-8 rounded-[9999px] bg-[#34c759] text-white flex items-center justify-center flex-shrink-0"
            >
              <LuCheck className="w-4 h-4" strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      {!confirmed && (
        <div className="mt-4">
          <p className="text-[15px] text-[#6e6e73] mb-3">{t('flow.photo.confirmQ')}</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="blue" icon={LuCheck} onClick={onYes} className="sm:flex-1">{t('flow.photo.yes')}</Button>
            <Button variant="secondary" onClick={onChange} className="sm:flex-1">
              {t('flow.photo.change')} <LuChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
      {confirmed && (
        <button type="button" onClick={onChange} className="mt-3 text-[14px] text-[#0066cc] hover:underline">
          {t('flow.photo.change')}
        </button>
      )}
    </motion.div>
  )
}

export function Notice({ tone = 'warn', text, actions = [] }) {
  const toneCls = tone === 'warn' ? 'bg-[#fff8eb] ring-[#ff9f0a]/25' : 'bg-[#f5f5f7] ring-black/5'
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={spring}
      className={`mt-5 rounded-[22px] p-5 ring-1 ${toneCls}`}
    >
      <div className="flex gap-3">
        <LuTriangleAlert className="w-5 h-5 text-[#ff9f0a] flex-shrink-0 mt-0.5" />
        <p className="text-[15px] text-[#1d1d1f] leading-snug">{text}</p>
      </div>
      {actions.length > 0 && (
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          {actions.map(a => (
            <Button key={a.label} variant={a.variant || 'secondary'} icon={a.icon} onClick={a.onClick} className="h-11 text-[14px] sm:flex-1">
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </motion.div>
  )
}
