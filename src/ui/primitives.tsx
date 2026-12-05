import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { useState } from 'react'
import { ru } from '@/i18n/ru'

export function Screen({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={`mx-auto w-full px-4 pb-28 pt-6 ${wide ? 'max-w-6xl' : 'max-w-lg'}`}>{children}</div>
  )
}

export function Button({
  children,
  tone = 'sun',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'sun' | 'ghost' | 'ink' }) {
  const tones = {
    sun: 'bg-sun text-sunink',
    ghost: 'bg-card text-ink ring-1 ring-line',
    ink: 'bg-ink text-paper',
  }
  return (
    <button
      {...props}
      className={`rounded-full px-4 py-3 text-sm font-semibold disabled:opacity-50 ${tones[tone]} ${props.className ?? ''}`}
    >
      {children}
    </button>
  )
}

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <input
        {...props}
        className="w-full rounded-2xl border border-line bg-card px-4 py-3 outline-none ring-sun focus:ring-2"
      />
    </label>
  )
}

export function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <span className="flex rounded-2xl border border-line bg-card ring-sun focus-within:ring-2">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          className="w-full bg-transparent px-4 py-3 outline-none"
        />
        <button
          type="button"
          className="px-3 text-xs font-semibold text-muted"
          aria-label={visible ? ru.auth.hidePassword : ru.auth.showPassword}
          onClick={() => setVisible((state) => !state)}
        >
          {visible ? ru.auth.hidePassword : ru.auth.showPassword}
        </button>
      </span>
    </label>
  )
}

export function Spinner() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <p className="text-muted">{ru.loading}</p>
    </div>
  )
}
