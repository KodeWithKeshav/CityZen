// Script-based language detection for typed text, mirroring the backend's
// EmotionAnalysisService.detectLanguageSync so both agree on the language.
export function detectLanguage(text) {
  if (typeof text !== 'string') return 'en'
  if (/[ऀ-ॿ]/.test(text)) return 'hi'
  if (/[஀-௿]/.test(text)) return 'ta'
  if (/[ఀ-౿]/.test(text)) return 'te'
  if (/[ಀ-೿]/.test(text)) return 'kn'
  if (/[ഀ-ൿ]/.test(text)) return 'ml'
  return 'en'
}

// Uploads an image to Cloudinary with real upload progress (fetch has none).
export function uploadToCloudinary(file, onProgress) {
  const url = import.meta.env.VITE_CLOUDINARY_URL || 'https://api.cloudinary.com/v1_1/dsvc9y4rq/image/upload'
  const preset = import.meta.env.VITE_CLOUDINARY_PRESET || 'damage'

  return new Promise((resolve, reject) => {
    const data = new FormData()
    data.append('file', file)
    data.append('upload_preset', preset)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.timeout = 60000
    xhr.upload.onprogress = e => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total)
    }
    xhr.onload = () => {
      let body = {}
      try { body = JSON.parse(xhr.responseText) } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300 && body.secure_url) resolve(body.secure_url)
      else reject(new Error(body?.error?.message || 'Image upload failed'))
    }
    xhr.onerror = () => reject(new Error('Image upload failed. Check your connection.'))
    xhr.ontimeout = () => reject(new Error('Image upload timed out. Check your connection.'))
    xhr.send(data)
  })
}

// Reverse-geocodes coordinates with OpenStreetMap Nominatim.
// Returns { address, place } where place is a short locality for titles.
export async function reverseGeocode(lat, lng, signal) {
  const fallback = { address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, place: '' }
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=18&addressdetails=1`,
      { signal, headers: { Accept: 'application/json' } }
    )
    if (!r.ok) return fallback
    const d = await r.json()
    const a = d.address || {}
    const place = a.road || a.neighbourhood || a.suburb || a.village || a.town || a.city || ''
    return { address: d.display_name || fallback.address, place }
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    return fallback
  }
}

export const formatSeconds = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
