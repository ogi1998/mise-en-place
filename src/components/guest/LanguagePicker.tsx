'use client'

import { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import { LANGUAGE_NAMES, type Language } from '@/lib/i18n/languages'

// Image files, because Windows has no flag emoji.
function Flag({ language }: { language: Language }) {
  return (
    <Image src={`/icons/flags/${language}.svg`} alt="" width={20} height={15} className="h-[15px] w-5 rounded-[3px] object-cover ring-1 ring-line" />
  )
}

type Props = {
  language: Language
  languages: Language[]
  onChange: (language: Language) => void
}

export default function LanguagePicker({ language, languages, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (languages.length < 2) return null

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-label={LANGUAGE_NAMES[language]}
        aria-expanded={open}
        className="flex h-11 cursor-pointer items-center gap-2 rounded-control bg-control px-3 text-ui text-ink transition-colors hover:bg-selected"
      >
        <Flag language={language} />
        <span className="font-medium uppercase text-xs tracking-wide">{language}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" className={`transition-transform ${open ? 'rotate-180' : ''}`} fill="none">
          <path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-44 rounded-control border border-line bg-panel shadow-xl z-50 overflow-hidden">
          {languages.map(code => {
            return (
              <button
                key={code}
                lang={code}
                type="button"
                onClick={() => { onChange(code); setOpen(false) }}
                className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3 text-title transition-colors ${
                  code === language
                    ? 'bg-selected font-medium text-ink'
                    : 'text-muted hover:bg-hover'
                }`}
              >
                <Flag language={code} />
                <span>{LANGUAGE_NAMES[code]}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
