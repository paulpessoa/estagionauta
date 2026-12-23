import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { Globe, Instagram, Mail, MapPin, MessageSquare, Search } from 'lucide-react'

// Agência inventada: nenhum dado de agência real aparece aqui.
const contacts = [
  { icon: MessageSquare, label: 'WhatsApp' },
  { icon: Mail, label: 'E-mail' },
  { icon: Globe, label: 'Site' },
  { icon: Instagram, label: 'Instagram' },
]

export default function AgenciaDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.45 })
  const still = useReducedMotion()
  const show = seen || still

  return (
    <div ref={ref} className="mx-auto max-w-2xl space-y-4">
      <p className="flex items-center gap-3 rounded-full bg-white/10 px-5 py-4 text-white">
        <Search className="h-5 w-5" aria-hidden="true" />
        Recife, PE
      </p>
      <motion.div
        className="rounded-3xl bg-white p-6 text-[#16163A] shadow-2xl sm:p-8"
        initial={still ? false : { y: 56, rotate: -2 }}
        animate={show ? { y: 0, rotate: 0 } : undefined}
        transition={{ type: 'spring', stiffness: 130, damping: 14, delay: 0.2 }}
      >
        <p className="font-display text-[1.7rem] font-bold leading-tight">Agência Exemplo</p>
        <p className="mt-3 flex items-start gap-2 text-[#55557A]">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#5B4AE4]" aria-hidden="true" />
          Rua do Exemplo, 100, Recife - PE
        </p>
        <ul className="mt-6 flex flex-wrap gap-3">
          {contacts.map(({ icon: Icon, label }, i) => (
            <motion.li
              key={label}
              className="flex items-center gap-2 rounded-full bg-[#EEECFF] px-4 py-2.5 font-semibold text-[#3B2DB5]"
              initial={still ? false : { scale: 0.6 }}
              animate={show ? { scale: 1 } : undefined}
              transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.7 + i * 0.18 }}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </motion.li>
          ))}
        </ul>
      </motion.div>
    </div>
  )
}
