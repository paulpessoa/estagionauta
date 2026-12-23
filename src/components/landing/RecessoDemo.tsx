import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'

// Exemplo desenhado do cálculo: 6 meses de estágio com bolsa de R$ 1.000.
const fields = [
  ['Início do estágio', '01/03/2026'],
  ['Data final', '31/08/2026'],
  ['Bolsa-auxílio mensal', 'R$ 1.000,00'],
]

export default function RecessoDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.45 })
  const still = useReducedMotion()

  return (
    <div ref={ref} className="grid items-center gap-6 lg:grid-cols-[1fr_1.1fr] lg:gap-10">
      <dl className="space-y-3 rounded-3xl bg-white p-6 text-[#16163A] shadow-2xl sm:p-8">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-[#55557A]">{label}</dt>
            <dd className="mt-1 rounded-xl border border-[#DDDCEB] px-4 py-3 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="rounded-3xl bg-white p-6 text-[#16163A] shadow-2xl sm:p-8">
        <p className="font-display text-[4.5rem] font-bold leading-none">15 dias</p>
        <p className="mt-2 text-[#55557A]">de recesso, em estimativa</p>
        {/* 30 dias de um ano de estágio; metade para seis meses */}
        <div className="mt-6 grid grid-cols-10 gap-1.5" aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => (
            <span key={i} className="relative aspect-square overflow-hidden rounded-md bg-[#EDEDF5]">
              {i < 15 && (
                <motion.span
                  className="absolute inset-0 bg-[#5B4AE4]"
                  initial={still ? false : { scale: 0 }}
                  animate={seen || still ? { scale: 1 } : undefined}
                  transition={{ delay: 0.3 + i * 0.07, type: 'spring', stiffness: 220, damping: 16 }}
                />
              )}
            </span>
          ))}
        </div>
        <p className="mt-6 text-[1.05rem] leading-snug">
          Remunerado: cerca de <strong>R$ 500,00</strong> de bolsa nesses dias.
        </p>
      </div>
    </div>
  )
}
