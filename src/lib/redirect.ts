/** Accepts only in-app paths, to avoid open redirects through ?redirect= */
export function safeRedirect(target: string | null): string {
  if (!target || !target.startsWith('/') || target.startsWith('/login')) return '/'
  try {
    const url = new URL(target, window.location.origin)
    if (url.origin !== window.location.origin || url.pathname.startsWith('//')) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}

// OAuth and the e-mail confirmation link come back to "/", so the destination is kept here.
// This does not depend on the redirect URL allow list configured in Supabase.
const PENDING_KEY = 'estagionauta_after_auth'
const PENDING_TTL_MS = 24 * 60 * 60 * 1000

export function savePendingAuth(redirect: string, oauth = false) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ redirect, oauth, at: Date.now() }))
  } catch {
    // Storage unavailable: the user lands on the home page, as before
  }
}

/** Reads the saved destination once and removes it. */
export function takePendingAuth(): { redirect: string; oauth: boolean } | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    if (!raw) return null
    localStorage.removeItem(PENDING_KEY)
    const { redirect, oauth, at } = JSON.parse(raw)
    if (Date.now() - at > PENDING_TTL_MS) return null
    return { redirect: safeRedirect(redirect), oauth: !!oauth }
  } catch {
    return null
  }
}
