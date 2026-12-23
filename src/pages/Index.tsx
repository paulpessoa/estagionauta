import { useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Bot, Calculator, ChevronRight, KanbanSquare, MapPin, type LucideIcon } from 'lucide-react'
import { AuthRequiredModal } from '@/components/AuthRequiredModal'
import { Button } from '@/components/ui/button'
import CurriculoDemo from '@/components/landing/CurriculoDemo'
import EntrevistaDemo from '@/components/landing/EntrevistaDemo'
import { useAuth } from '@/hooks/useAuth'
import { PACKS } from '@/data/landings'

const tools: { icon: LucideIcon; name: string; line: string; to: string; gated?: boolean; rover?: boolean }[] = [
  { icon: MapPin, name: 'Agências de estágio', line: 'Procure por cidade e fale direto.', to: '/agencias' },
  { icon: Calculator, name: 'Calculadora de recesso', line: 'Estime seus dias e o valor.', to: '/calculadora' },
  { icon: KanbanSquare, name: 'Minhas candidaturas', line: 'Acompanhe cada vaga num quadro.', to: '/candidaturas', gated: true },
  { icon: Bot, name: 'Rover, o assistente', line: 'Tire dúvidas sobre a Lei do Estágio.', to: '#', gated: true, rover: true },
]

const heading = 'font-display text-[2rem] font-bold leading-tight tracking-[-0.03em] lg:text-[3rem]'

export default function HomePage() {
  const { user } = useAuth()
  const [showAuthModal, setShowAuthModal] = useState(false)

  // Visitors go through signup and come back to the tool
  const toolPath = (path: string) => (user ? path : `/cadastro?redirect=${encodeURIComponent(path)}`)

  const handleToolClick = (tool: (typeof tools)[number]) => (event: MouseEvent) => {
    if (tool.gated && !user) {
      event.preventDefault()
      setShowAuthModal(true)
    } else if (tool.rover) {
      event.preventDefault()
      window.dispatchEvent(new CustomEvent('open-rover'))
    }
  }

  return (
    <div className="flex flex-col overflow-x-clip">
      <Helmet>
        <title>Estagionauta | Conquiste Seu Estágio Ideal com IA</title>
        <meta
          name="description"
          content="Analise seu currículo com inteligência artificial, treine a entrevista, procure agências de estágio e calcule seu recesso."
        />
        <link rel="canonical" href="https://www.estagionauta.com.br/" />
      </Helmet>

      <section aria-labelledby="titulo" className="relative isolate bg-[#EEEEF4]">
        <div className="absolute inset-0 -z-10 hidden lg:block">
          <img src="/landing/hero-curriculo.webp" alt="" className="h-full w-full object-cover object-right" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#EEEEF4_0%,rgba(238,238,244,0.9)_36%,rgba(238,238,244,0)_64%)]" />
        </div>
        <div className="mx-auto max-w-6xl px-5 pt-10 lg:min-h-[600px] lg:px-8 lg:py-28">
          <div className="max-w-[580px]">
            <h1
              id="titulo"
              className="text-balance font-display text-[2.6rem] font-bold leading-[1] tracking-[-0.035em] sm:text-[3.4rem] lg:text-[4.4rem]"
            >
              Sua missão rumo ao estágio ideal
            </h1>
            <p className="mt-5 max-w-[34ch] text-[1.15rem] leading-snug text-muted-foreground lg:text-[1.3rem]">
              Revise o currículo, treine a entrevista e saiba onde procurar.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" className="h-14" asChild>
                <Link to={toolPath('/analises/new')}>Analisar meu currículo</Link>
              </Button>
              <Button size="lg" variant="outline" className="h-14" asChild>
                <Link to="/analise/exemplo">Ver um exemplo</Link>
              </Button>
            </div>
            {!user && (
              <p className="mt-3 text-[0.95rem] text-muted-foreground">5 créditos grátis no cadastro, sem cartão.</p>
            )}
          </div>
        </div>
        <img
          src="/landing/hero-curriculo.webp"
          alt="Mesa de estudante com folhas, marca-texto e uma caneca índigo"
          className="mt-8 aspect-[5/4] w-full object-cover object-right sm:aspect-[16/10] lg:hidden"
        />
      </section>

      <section aria-labelledby="curriculo" className="bg-brand-950 px-5 py-16 text-white lg:px-8 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <h2 id="curriculo" className={heading}>
            Nota e o que ajustar no currículo
          </h2>
          <p className="mb-8 mt-2 text-brand-200 lg:mb-12">Exemplo com dados fictícios.</p>
          <CurriculoDemo />
          <Button size="lg" variant="outline" className="mt-10 border-0 text-brand-800" asChild>
            <Link to={toolPath('/analises/new')}>Analisar meu currículo</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="entrevista" className="bg-[#F7F7FC] px-5 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <h2 id="entrevista" className={heading}>
            Treine a entrevista antes do dia
          </h2>
          <p className="mb-8 mt-2 text-muted-foreground lg:mb-12">Por texto ou voz. Exemplo com dados fictícios.</p>
          <EntrevistaDemo />
          <Button size="lg" className="mt-10" asChild>
            <Link to={toolPath('/simulador-entrevistas')}>Treinar entrevista</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="ferramentas" className="mx-auto w-full max-w-3xl px-5 py-16 lg:py-24">
        <h2 id="ferramentas" className={heading}>
          E o resto da missão
        </h2>
        <ul className="mt-8 divide-y border-y">
          {tools.map((tool) => (
            <li key={tool.name}>
              <Link
                to={tool.to}
                onClick={handleToolClick(tool)}
                className="group flex items-center gap-4 rounded-lg py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-brand-800">
                  <tool.icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[1.3rem] font-semibold leading-tight">{tool.name}</span>
                  <span className="block text-muted-foreground">{tool.line}</span>
                </span>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="preco" className="bg-primary px-5 py-16 text-white lg:px-8 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <h2 id="preco" className="font-display text-[2.8rem] font-bold leading-[0.98] tracking-[-0.04em] lg:text-[5rem]">
            5 créditos grátis
          </h2>
          <p className="mt-4 max-w-[52ch] text-[1.2rem]">
            No cadastro, sem cartão. Uma análise usa 3 créditos e uma simulação usa 1.
          </p>
          <p className="mt-2 max-w-[52ch] text-white/90">{PACKS} Créditos comprados valem por 2 meses.</p>
          <Button size="lg" variant="outline" className="mt-8 h-14 border-0 text-brand-800" asChild>
            <Link to={user ? '/precos' : '/cadastro'}>{user ? 'Ver preços' : 'Criar conta grátis'}</Link>
          </Button>
        </div>
      </section>

      <AuthRequiredModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  )
}
