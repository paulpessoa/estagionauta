import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import {
  Banknote,
  Building2,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  FileUp,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Target,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import { landings, PACKS, type Landing } from '@/data/landings'
import { ANALYTICS_READY, setTheme, trackEvent } from '@/lib/campaign'
import Cta, { focusRing } from '@/components/landing/Cta'
import CurriculoDemo from '@/components/landing/CurriculoDemo'
import EntrevistaDemo from '@/components/landing/EntrevistaDemo'
import RecessoDemo from '@/components/landing/RecessoDemo'
import AgenciaDemo from '@/components/landing/AgenciaDemo'

const SITE = 'https://www.estagionauta.com.br'
const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap'

const stepIcons: Record<Landing['slug'], [LucideIcon, LucideIcon, LucideIcon]> = {
  curriculo: [UserPlus, FileUp, ClipboardCheck],
  entrevista: [UserPlus, Target, MessageSquare],
  recesso: [CalendarDays, Banknote, CalendarCheck],
  agencias: [MapPin, Building2, Phone],
}

const demos = { curriculo: CurriculoDemo, entrevista: EntrevistaDemo, recesso: RecessoDemo, agencias: AgenciaDemo }

/** Counts the visit once, even when the cookies are only accepted after the page opened. */
function useVisit(slug: string) {
  useEffect(() => {
    setTheme(slug)
    let sent = false
    const send = () => {
      if (sent || (!window.gtag && !window.clarity)) return
      sent = true
      trackEvent(`landing_visita_${slug}`)
    }
    send()
    window.addEventListener(ANALYTICS_READY, send)
    return () => window.removeEventListener(ANALYTICS_READY, send)
  }, [slug])
}

export default function LandingTema() {
  const { pathname } = useLocation()
  const landing = landings.find((l) => l.path === pathname.replace(/\/$/, '')) ?? landings[0]
  useVisit(landing.slug)

  const Demo = demos[landing.slug]
  const photo = `/landing/hero-${landing.slug}.webp`

  return (
    <div className="landing overflow-x-clip bg-white pb-24 text-[#16163A] antialiased lg:pb-0">
      <Helmet>
        <title>{landing.title}</title>
        <meta name="description" content={landing.description} />
        <link rel="canonical" href={SITE + landing.path} />
        <link rel="stylesheet" href={FONTS} />
      </Helmet>
      <style>{`
        .landing { font-family: Inter, system-ui, sans-serif; }
        .landing .font-display { font-family: 'Space Grotesk', system-ui, sans-serif; }
      `}</style>

      {/* herói: foto à direita no desktop, abaixo do título no celular */}
      <section aria-labelledby="titulo" className="relative isolate bg-[#EEEEF4]">
        <div className="absolute inset-0 -z-10 hidden lg:block">
          <img src={photo} alt="" className="h-full w-full object-cover object-right" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#EEEEF4_0%,rgba(238,238,244,0.9)_34%,rgba(238,238,244,0)_62%)]" />
        </div>
        <div className="mx-auto max-w-6xl px-5 pt-5 lg:min-h-[640px] lg:px-8 lg:pb-20">
          <Link to="/" className={`inline-flex items-center gap-2 rounded font-display text-lg font-bold ${focusRing}`}>
            <img src="/logo.png" alt="" className="h-9 w-9 object-contain" />
            Estagionauta
          </Link>
          <div className="max-w-[580px] pt-8 lg:pt-24">
            <h1
              id="titulo"
              className="text-balance font-display text-[2.6rem] font-bold leading-[1] tracking-[-0.035em] sm:text-[3.4rem] lg:text-[4.4rem]"
            >
              {landing.h1}
            </h1>
            <p className="mt-4 max-w-[34ch] text-[1.1rem] leading-snug text-[#44446A] lg:mt-6 lg:text-[1.3rem]">
              {landing.tagline}
            </p>
            <div className="mt-7">
              <Cta landing={landing} className="w-full sm:w-auto" />
              <p className="mt-3 text-[0.95rem] text-[#44446A]">
                {landing.open ? 'Grátis e sem cadastro.' : '5 créditos grátis no cadastro, sem cartão.'}
              </p>
            </div>
          </div>
        </div>
        <img
          src={photo}
          alt={landing.photoAlt}
          className="mt-6 aspect-[5/4] w-full object-cover object-right sm:aspect-[16/10] lg:hidden"
        />
      </section>

      <main>
        <section aria-labelledby="produto" className="bg-[#17163F] px-5 py-16 text-white lg:px-8 lg:py-24">
          <div className="mx-auto max-w-5xl">
            <h2 id="produto" className="font-display text-[2rem] font-bold leading-tight tracking-[-0.03em] lg:text-[3rem]">
              {landing.productTitle}
            </h2>
            <p className="mb-8 mt-2 text-[#C9C8E8] lg:mb-12">Exemplo com dados fictícios.</p>
            <Demo />
          </div>
        </section>

        <section aria-labelledby="passos" className="mx-auto max-w-5xl px-5 py-16 lg:px-8 lg:py-24">
          <h2 id="passos" className="sr-only">
            Como funciona
          </h2>
          <ol className="flex flex-col gap-6 sm:flex-row sm:justify-between">
            {landing.steps.map((label, i) => {
              const Icon = stepIcons[landing.slug][i]
              return (
                <li key={label} className="flex items-center gap-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EEECFF] text-[#3B2DB5]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="font-display text-[1.4rem] font-semibold">{label}</span>
                </li>
              )
            })}
          </ol>
        </section>

        <section aria-labelledby="preco" className="bg-[#5B4AE4] px-5 py-16 text-white lg:px-8 lg:py-24">
          <div className="mx-auto max-w-5xl">
            <h2 id="preco" className="font-display text-[2.8rem] font-bold leading-[0.98] tracking-[-0.04em] lg:text-[5rem]">
              {landing.open ? 'Grátis, sem cadastro' : '5 créditos grátis'}
            </h2>
            <p className="mt-4 max-w-[52ch] text-[1.2rem]">
              {landing.open ? landing.cost : `No cadastro, sem cartão. ${landing.cost}`}
            </p>
            {!landing.open && (
              <p className="mt-2 max-w-[52ch] text-white/90">{PACKS} Créditos comprados valem por 2 meses.</p>
            )}
            <Cta landing={landing} light className="mt-8 w-full sm:w-auto" />
          </div>
        </section>

        <section aria-labelledby="duvidas" className="mx-auto max-w-3xl px-5 py-16 lg:px-8 lg:py-24">
          <h2 id="duvidas" className="font-display text-[2rem] font-bold tracking-[-0.03em]">
            Dúvidas
          </h2>
          <div className="mt-6 divide-y divide-[#DDDCEB] border-y border-[#DDDCEB]">
            {landing.faq.map((item) => (
              <details key={item.q} className="group">
                <summary
                  className={`flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-5 text-[1.08rem] font-semibold [&::-webkit-details-marker]:hidden ${focusRing}`}
                >
                  {item.q}
                  <Plus
                    className="h-5 w-5 shrink-0 text-[#5B4AE4] transition-transform group-open:rotate-45"
                    aria-hidden="true"
                  />
                </summary>
                <p className="pb-5 pr-8 leading-relaxed text-[#44446A]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap justify-center gap-x-6 gap-y-2 border-t border-[#DDDCEB] px-5 py-8 text-sm text-[#44446A]">
        <Link to="/termos-de-uso" className={`rounded ${focusRing}`}>
          Termos
        </Link>
        <Link to="/privacy-policy" className={`rounded ${focusRing}`}>
          Privacidade
        </Link>
        <Link to="/" className={`rounded ${focusRing}`}>
          Conhecer o Estagionauta
        </Link>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <Cta landing={landing} className="w-full" />
      </div>
    </div>
  )
}
