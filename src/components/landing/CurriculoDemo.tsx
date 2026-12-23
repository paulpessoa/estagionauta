import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'

// Exemplo desenhado do resultado. Tudo é fictício.
const lines: { text: string; mark?: 'good' | 'fix' }[] = [
  { text: 'Objetivo: trabalhar e crescer na empresa', mark: 'fix' },
  { text: 'Administração, 3º período' },
  { text: 'Extensão: organizei 120 inscrições', mark: 'good' },
  { text: 'Atendimento na loja da família', mark: 'good' },
  { text: 'Excel e Google Planilhas' },
]

const SCORE = 7.5
const RADIUS = 52
const LENGTH = 2 * Math.PI * RADIUS

export default function CurriculoDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.45 })
  const still = useReducedMotion()
  const animate = !still
  const run = seen || still

  return (
    <div ref={ref} className="grid items-center gap-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
      {/* a folha */}
      <div className="rounded-md bg-white p-6 text-[#16163A] shadow-2xl sm:p-9 lg:-rotate-1">
        <p className="font-display text-[1.5rem] font-bold leading-none">Júlia Exemplo</p>
        <p className="mt-2 text-sm text-[#55557A]">Recife, PE</p>
        <ul className="mt-6 space-y-4">
          {lines.map((line, i) => (
            <li key={line.text} className="text-[0.98rem] leading-snug">
              <span className="relative inline-block px-1">
                {line.mark && (
                  <motion.span
                    aria-hidden="true"
                    className={`absolute inset-0 origin-left rounded-sm ${line.mark === 'good' ? 'bg-[#BDEBDF]' : 'bg-[#FFE0A3]'}`}
                    initial={animate ? { scaleX: 0 } : false}
                    animate={run ? { scaleX: 1 } : undefined}
                    transition={{ duration: 0.55, delay: 0.25 + i * 0.3, ease: 'easeOut' }}
                  />
                )}
                <span className="relative">{line.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* o retorno */}
      <div className="rounded-3xl bg-white p-6 text-[#16163A] shadow-2xl sm:p-8">
        <div className="flex items-center gap-5">
          <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" role="img" aria-label="Nota 7,5 de 10">
            <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="#EDEDF5" strokeWidth="10" />
            <motion.circle
              cx="60"
              cy="60"
              r={RADIUS}
              fill="none"
              stroke="#5B4AE4"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={LENGTH}
              transform="rotate(-90 60 60)"
              initial={{ strokeDashoffset: animate ? LENGTH : LENGTH * (1 - SCORE / 10) }}
              animate={run ? { strokeDashoffset: LENGTH * (1 - SCORE / 10) } : undefined}
              transition={{ duration: 1.6, delay: 0.3, ease: 'easeOut' }}
            />
            <text x="60" y="70" textAnchor="middle" className="fill-[#16163A] font-display text-[30px] font-bold">
              7,5
            </text>
          </svg>
          <p className="font-display text-[1.3rem] font-semibold leading-tight">Nota geral do currículo</p>
        </div>
        <dl className="mt-6 space-y-4 text-[0.98rem] leading-snug">
          <div>
            <dt className="font-semibold text-[#0F6B59]">Ponto forte</dt>
            <dd className="mt-1">Projeto de extensão com número.</dd>
          </div>
          <div>
            <dt className="font-semibold text-[#8A5A00]">A melhorar</dt>
            <dd className="mt-1">Objetivo genérico: diga a área do estágio.</dd>
          </div>
          <div>
            <dt className="font-semibold text-[#3B2DB5]">Recomendação</dt>
            <dd className="mt-1">Conte o atendimento na loja como experiência.</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
