'use client'

import { Minus, Plus } from 'lucide-react'
import { NextButton, RoundButton } from '@/components/guest/Steps'
import { cn } from '@/components/ui/cn'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { formatMoney, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { mostPackages, packageWords, type GuestPackage } from '@/lib/packages'

/** What the guest chose; 'none' = just a table. The package itself, so the summary and the request have its price. */
export type PackageChoice = { package: GuestPackage; count: number } | 'none'

type Props = { packages: GuestPackage[]; party: number; language: Language; choice: PackageChoice | null; disabled: boolean; onChoice: (choice: PackageChoice) => void; onNext: () => void }

const CARD = 'w-full cursor-pointer rounded-[18px] border-2 p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default md:px-5'

/** Just a table, or one kind of package, as many as fit the party. */
export default function PackageStep({ packages, party, language, choice, disabled, onChoice, onNext }: Props) {
  const t = TABLE_TEXTS[language]
  const chosen = choice && choice !== 'none' ? choice : null
  const look = (isChosen: boolean) => cn(CARD, isChosen ? 'border-ink bg-selected' : 'border-line-strong bg-surface enabled:hover:bg-hover disabled:opacity-50')

  return (
    <div>
      <div role="group" aria-label={t.package.title} className="flex flex-col gap-2.5">
        <button type="button" aria-pressed={choice === 'none'} disabled={disabled} onClick={() => { onChoice('none'); onNext() }} className={look(choice === 'none')}>
          <span className="block text-[17px] font-semibold">{t.just_table}</span>
          <span className="text-title text-muted">{t.just_table_hint}</span>
        </button>
        {packages.map((offer) => {
          const { name, label, text, included } = packageWords(offer, language)
          const most = mostPackages(offer, party)
          const isChosen = chosen?.package.id === offer.id
          return (
            <button key={offer.id} type="button" aria-pressed={isChosen} disabled={disabled || most < 1} onClick={() => { if (!isChosen) onChoice({ package: offer, count: most }) }} className={look(isChosen)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- already small, from Supabase storage */}
              {offer.picture && <img src={offer.picture} alt="" loading="lazy" className="mb-3 aspect-[16/9] w-full rounded-control object-cover" />}
              {label && <span className="block text-title font-medium text-muted">{label}</span>}
              <span className="block font-display text-[22px] leading-[1.15] font-semibold break-words">{name}</span>
              {text && <span className="mt-1.5 block text-title break-words whitespace-pre-wrap text-muted">{text}</span>}
              {included && <span className="mt-1.5 block text-title break-words whitespace-pre-wrap"><span className="font-semibold">{t.included}: </span>{included}</span>}
              <span className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-title tabular-nums">
                <span><strong className="font-semibold">{formatMoney(offer.priceCents / 100, language)}</strong> <span className="text-muted">{EVENT_TEXTS[language].forPeople(offer.people)}</span></span>
                {most < 1 && <span className="rounded-chip bg-wait-bg px-2.5 py-1 font-semibold text-wait">{t.sold_out}</span>}
              </span>
            </button>
          )
        })}
      </div>

      {chosen && (
        <div className="mt-5">
          {mostPackages(chosen.package, party) > 1 && (
            <div className="mb-4 grid max-w-[360px] grid-cols-[1fr_auto_1fr] items-center gap-3">
              <RoundButton aria-label={t.package_fewer} disabled={disabled || chosen.count <= 1} onClick={() => onChoice({ ...chosen, count: chosen.count - 1 })}><Minus size={20} /></RoundButton>
              <p aria-live="polite" className="min-w-21 text-center">
                <span className="block font-display text-[44px] leading-none font-semibold tabular-nums">{chosen.count}</span>
                <span className="text-title text-muted">{t.packages(chosen.count)}</span>
              </p>
              <RoundButton aria-label={t.package_more} disabled={disabled || chosen.count >= mostPackages(chosen.package, party)} onClick={() => onChoice({ ...chosen, count: chosen.count + 1 })}><Plus size={20} /></RoundButton>
            </div>
          )}
          {chosen.count * chosen.package.people < party && <p className="mb-2 text-title text-muted">{t.covers(chosen.count * chosen.package.people, party)}</p>}
          <p className="text-[17px] font-semibold tabular-nums">{t.package_total}: {formatMoney((chosen.count * chosen.package.priceCents) / 100, language)}</p>
          <p className="mt-2 max-w-[480px] text-title text-muted">{t.package_pay}</p>
          <NextButton disabled={disabled} onClick={onNext}>{t.next}</NextButton>
        </div>
      )}
    </div>
  )
}
