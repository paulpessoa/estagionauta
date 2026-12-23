import { Link, useLocation } from 'react-router-dom'
import type { Landing } from '@/data/landings'
import { trackEvent } from '@/lib/campaign'

export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B4AE4] focus-visible:ring-offset-2'

/** Keeps ?cupom= and utm_*. Open tools link straight to them; the others go through signup. */
export default function Cta({
  landing,
  light = false,
  className = '',
}: {
  landing: Landing
  light?: boolean
  className?: string
}) {
  const current = new URLSearchParams(useLocation().search)
  const params = new URLSearchParams(landing.open ? {} : { redirect: landing.tool })
  current.forEach((value, key) => {
    if (key === 'cupom' || key.startsWith('utm_')) params.set(key, value)
  })

  return (
    <Link
      to={`${landing.open ? landing.tool : '/cadastro'}${params.toString() && `?${params}`}`}
      onClick={() => trackEvent(`landing_cta_${landing.slug}`)}
      className={`inline-flex min-h-[56px] items-center justify-center rounded-full px-8 text-[1.05rem] font-semibold transition-colors ${focusRing} ${
        light ? 'bg-white text-[#3B2DB5] hover:bg-[#EEECFF]' : 'bg-[#5B4AE4] text-white hover:bg-[#463AB5]'
      } ${className}`}
    >
      {landing.cta}
    </Link>
  )
}
