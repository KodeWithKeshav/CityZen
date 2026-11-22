import { useCallback, useEffect, useRef, useState } from 'react'
import { useMotionValue } from 'framer-motion'
import { apiClient, authStorage } from '../../services/api'
import { MAX_RECORDING_SECONDS } from './constants'

/**
 * Records a voice clip, exposes a live input level (0..1 motion value) for
 * the animated mic orb, then uploads it to /api/transcribe/audio with
 * language=auto so the backend (Sarvam, Whisper fallback) detects the
 * spoken language itself.
 *
 * status: 'idle' | 'recording' | 'transcribing'
 */
export default function useVoiceRecorder({ onTranscript, onError }) {
  const [status, setStatus] = useState('idle')
  const [seconds, setSeconds] = useState(0)
  const level = useMotionValue(0)

  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const audioCtxRef = useRef(null)
  const rafRef = useRef(null)
  const timerRef = useRef(null)
  const mountedRef = useRef(true)
  const callbacksRef = useRef({ onTranscript, onError })
  callbacksRef.current = { onTranscript, onError }

  const cleanupAudio = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    if (timerRef.current) clearInterval(timerRef.current)
    rafRef.current = null
    timerRef.current = null
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {})
    }
    audioCtxRef.current = null
    level.set(0)
  }, [level])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.onstop = null
        try { recorderRef.current.stop() } catch { /* ignore */ }
      }
      cleanupAudio()
    }
  }, [cleanupAudio])

  const transcribe = useCallback(async (blob) => {
    setStatus('transcribing')
    try {
      const formData = new FormData()
      formData.append('audio', blob, 'recording.webm')
      formData.append('language', 'auto')
      const token = authStorage.getToken()
      const response = await fetch(apiClient.transcribe.audio, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      })
      const result = await response.json().catch(() => ({}))
      if (!mountedRef.current) return
      if (response.ok && result.success && result.transcript) {
        callbacksRef.current.onTranscript?.(result.transcript, result.language || null)
      } else {
        callbacksRef.current.onError?.(result.code === 'NO_SPEECH' ? 'no_speech' : 'failed')
      }
    } catch {
      if (mountedRef.current) callbacksRef.current.onError?.('upload')
    } finally {
      if (mountedRef.current) setStatus('idle')
    }
  }, [])

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
  }, [])

  const start = useCallback(async () => {
    if (status !== 'idle') return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      callbacksRef.current.onError?.('unsupported')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mountedRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      streamRef.current = stream

      // Live level meter for the orb animation.
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (Ctx) {
        const ctx = new Ctx()
        audioCtxRef.current = ctx
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 512
        ctx.createMediaStreamSource(stream).connect(analyser)
        const buf = new Uint8Array(analyser.fftSize)
        const tick = () => {
          analyser.getByteTimeDomainData(buf)
          let sum = 0
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128
            sum += v * v
          }
          const rms = Math.sqrt(sum / buf.length)
          level.set(Math.min(1, rms * 4.5))
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      }

      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      chunksRef.current = []
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm'
        cleanupAudio()
        if (!mountedRef.current) return
        const blob = new Blob(chunksRef.current, { type: mime })
        if (blob.size === 0) {
          setStatus('idle')
          callbacksRef.current.onError?.('empty')
          return
        }
        transcribe(blob)
      }

      recorder.start()
      setSeconds(0)
      setStatus('recording')
      timerRef.current = setInterval(() => {
        setSeconds(s => {
          if (s + 1 >= MAX_RECORDING_SECONDS) stop()
          return s + 1
        })
      }, 1000)
    } catch {
      cleanupAudio()
      setStatus('idle')
      callbacksRef.current.onError?.('mic')
    }
  }, [status, level, cleanupAudio, transcribe, stop])

  return { status, seconds, level, start, stop }
}
