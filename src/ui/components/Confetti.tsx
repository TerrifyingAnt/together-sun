import { useMemo } from 'react'
import { motion } from 'framer-motion'

const COLORS = ['#f5b942', '#ef6f6c', '#3cba92', '#7aa2ff', '#f3efe6', '#e36aa2']

export function Confetti({ burstKey }: { burstKey: string }) {
  const reduce =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pieces = useMemo(
    () =>
      Array.from({ length: 46 }, (_, index) => {
        const angle = (index / 46) * Math.PI * 2 + (index % 3) * 0.15
        const distance = 160 + (index % 7) * 36
        return {
          id: index,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance * 0.72 - 40,
          rotate: (index % 2 === 0 ? 1 : -1) * (180 + (index % 5) * 70),
          color: COLORS[index % COLORS.length],
          delay: (index % 8) * 0.02,
          wide: index % 3 !== 0,
        }
      }),
    [],
  )
  if (reduce) return null
  return (
    <div key={burstKey} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
      {pieces.map((piece) => (
        <motion.span
          key={piece.id}
          className="absolute left-1/2 top-[38%] rounded-sm"
          style={{
            background: piece.color,
            width: piece.wide ? 14 : 9,
            height: piece.wide ? 8 : 12,
          }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.3, rotate: 0 }}
          animate={{ x: piece.x, y: piece.y + 260, opacity: 0, scale: 1, rotate: piece.rotate }}
          transition={{ duration: 1.35, delay: piece.delay, ease: [0.12, 0.7, 0.28, 1] }}
        />
      ))}
    </div>
  )
}
