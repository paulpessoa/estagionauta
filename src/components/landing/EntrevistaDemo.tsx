import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { Mic } from 'lucide-react'

// Exemplo desenhado da conversa e do feedback. Tudo é fictício.
const wave = [10, 22, 34, 18, 40, 26, 14, 30, 44, 22, 12, 28, 36, 16, 24, 10]

export default function EntrevistaDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.4 })
  const still = useReducedMotion()
  const run = seen && !still

  // Only position moves: the text is readable before and without the animation
  const rise = (delay: number) => ({
    initial: still ? false : ({ y: 36, scale: 0.96 } as const),
    animate: seen || still ? { y: 0, scale: 1 } : undefined,
    transition: { type: 'spring', stiffness: 140, damping: 16, delay } as const,
  })

  return (
    <div ref={ref} className="grid items-start gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
      <div className="space-y-4 text-[1rem] leading-snug">
        <motion.p {...rise(0.1)} className="mr-8 rounded-3xl rounded-bl-md bg-white p-5 text-[#16163A] shadow-xl">
          Conte de um trabalho em grupo que deu errado. O que você fez?
        </motion.p>
        <motion.div {...rise(0.8)} className="ml-8 rounded-3xl rounded-br-md bg-[#5B4AE4] p-5 text-white shadow-xl">
          <p>Na feira da faculdade o material atrasou. Dividi as tarefas de novo e avisei o professor.</p>
          <div className="mt-4 flex h-11 items-center gap-1" aria-hidden="true">
            <Mic className="mr-2 h-5 w-5" />
            {wave.map((height, i) => (
              <motion.span
                key={i}
                className="w-1 rounded-full bg-white/80"
                style={{ height }}
                animate={run ? { scaleY: [0.3, 1, 0.55, 1] } : undefined}
                transition={{ duration: 1.4, delay: 0.9 + i * 0.05 }}
              />
            ))}
          </div>
        </motion.div>
      </div>

      <motion.div {...rise(1.9)} className="rounded-3xl bg-white p-6 text-[#16163A] shadow-2xl sm:p-8">
        <p className="font-display text-[1.3rem] font-semibold leading-tight">Feedback final: Estágio em Marketing</p>
        <p className="mt-4 font-display text-[3.2rem] font-bold leading-none">
          72<span className="text-[1.5rem] text-[#55557A]">/100</span>
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EDEDF5]" aria-hidden="true">
          <motion.div
            className="h-full w-[72%] origin-left rounded-full bg-[#5B4AE4]"
            initial={still ? false : { scaleX: 0 }}
            animate={seen || still ? { scaleX: 1 } : undefined}
            transition={{ duration: 1.2, delay: 2.2, ease: 'easeOut' }}
          />
        </div>
        <dl className="mt-6 space-y-4 text-[0.98rem] leading-snug">
          <div>
            <dt className="font-semibold text-[#0F6B59]">Ponto forte</dt>
            <dd className="mt-1">Exemplo concreto, com o que você fez.</dd>
          </div>
          <div>
            <dt className="font-semibold text-[#8A5A00]">A melhorar</dt>
            <dd className="mt-1">Termine contando o resultado.</dd>
          </div>
        </dl>
      </motion.div>
    </div>
  )
}
