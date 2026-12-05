import { useEffect, useState } from 'react'
import { registerToast } from '@/platform/notifier'

interface Toast {
  id: number
  text: string
}

export function Toasts() {
  const [items, setItems] = useState<Toast[]>([])
  useEffect(() => {
    registerToast((text) => {
      const id = Date.now() + Math.random()
      setItems((list) => [...list.slice(-3), { id, text }])
      window.setTimeout(() => {
        setItems((list) => list.filter((item) => item.id !== id))
      }, 4200)
    })
  }, [])
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-4">
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className="pointer-events-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-sm text-paper shadow-card"
        >
          {item.text}
        </div>
      ))}
    </div>
  )
}
