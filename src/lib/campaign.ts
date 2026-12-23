import { useEffect } from 'react'
import { toast } from 'sonner'
import { apiClient } from '@/lib/apiClient'
import { takePendingAuth } from '@/lib/redirect'

// Campaign links like https://estagionauta.com.br/?cupom=UFPE30&utm_source=ufpe
// keep the coupon until the visitor logs in, then redeem it automatically.
const STORAGE_KEY = 'estagionauta_campaign'

interface Campaign {
  coupon?: string
  source?: string
  /** landing page the person came from */
  theme?: string
}

function readCampaign(): Campaign {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

function writeCampaign(campaign: Campaign) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign))
  } catch {
    // Storage unavailable (private mode): campaign tracking is best-effort
  }
}

/** Fired by CookieConsent once the trackers the person accepted are initialized. */
export const ANALYTICS_READY = 'estagionauta:analytics-ready'

/** Funnel event in Clarity and GA (no-op until the user accepts analytics cookies). */
export function trackEvent(name: string) {
  window.clarity?.('event', name)
  window.gtag?.('event', name)
}

export function setTheme(theme: string) {
  writeCampaign({ ...readCampaign(), theme })
}

export function trackSignup() {
  trackEvent('cadastro_concluido')
  const { theme } = readCampaign()
  if (theme) trackEvent(`landing_cadastro_${theme}`)
}

/** After OAuth or e-mail confirmation: returns where to go and counts new social accounts. */
export function finishPendingAuth(createdAt: string | undefined): string | null {
  const pending = takePendingAuth()
  if (!pending) return null
  const isNew = !!createdAt && Date.now() - new Date(createdAt).getTime() < 10 * 60 * 1000
  if (pending.oauth && isNew) trackSignup()
  return pending.redirect
}

/** Reads ?cupom= / ?utm_source= from the URL once per page load. */
export function captureCampaign() {
  const params = new URLSearchParams(window.location.search)
  const coupon = params.get('cupom')?.trim().toUpperCase()
  const source = params.get('utm_source')?.trim().toLowerCase() || coupon?.toLowerCase()
  if (!coupon && !source) return

  writeCampaign({ ...readCampaign(), ...(coupon && { coupon }), ...(source && { source }) })
}

/** Tags the Clarity session with the channel and redeems a pending coupon after login. */
export function useCampaign(userId: string | undefined) {
  useEffect(() => {
    const { coupon, source, theme } = readCampaign()
    if (source) window.clarity?.('set', 'canal', source)
    if (!userId || !coupon) return

    writeCampaign({ source, theme })
    apiClient
      .post<{ success: boolean; message?: string }>('/api/credits/redeem', { code: coupon })
      .then((result) => {
        trackEvent('cupom_resgatado')
        toast.success(result.message || `Cupom ${coupon} resgatado!`)
      })
      .catch(() => {
        // Already redeemed, expired or invalid: nothing for the user to do
      })
  }, [userId])
}
