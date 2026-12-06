import type { ReactNode } from 'react'

export function SettingsPanel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="max-w-3xl space-y-8 py-2 md:px-8">
      <header>
        <h1 className="text-[26px] font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-1 text-ui text-muted">{description}</p>
      </header>
      {children}
    </div>
  )
}

/** Name and explanation on the left, the control on the right. */
export function SettingRow({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
      <div className="min-w-0">
        <p className="text-title font-medium text-ink">{label}</p>
        {hint && <p className="mt-0.5 text-label text-quiet">{hint}</p>}
      </div>
      {children}
    </div>
  )
}
