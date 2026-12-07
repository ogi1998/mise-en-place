'use client'

import { ChevronRight } from 'lucide-react'
import { Field, Input, Textarea } from '@/components/ui/Field'
import Segmented from '@/components/ui/Segmented'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import type { EventKind } from '@/services/manager/events/types'
import { Step, type SectionProps } from './FormParts'

export const KIND_OPTIONS: { value: EventKind; label: string }[] = [
  { value: 'restaurant', label: 'Restaurant event' },
  { value: 'standalone', label: 'Event on its own' },
  { value: 'package', label: 'Package' },
]

const TRANSLATIONS = [
  { language: 'en', name: 'English' },
  { language: 'it', name: 'Italian' },
  { language: 'de', name: 'German' },
] as const

type Props = SectionProps & {
  number: number
  /** Once there are signups the kind stays as it is. */
  kindLocked: boolean
  onKindChange: (kind: EventKind) => void
}

export default function TextsStep({ form, values, number, kindLocked, onKindChange }: Props) {
  const { register, formState: { errors } } = form
  const isPackage = values.kind === 'package'

  return (
    <Step number={number} title="Name and text" done={!!values.name.trim()}>
      <div>
        <p className="mb-1.5 text-label font-medium text-muted">Kind</p>
        {kindLocked
          ? <p className="text-ui text-ink">{KIND_OPTIONS.find(({ value }) => value === values.kind)?.label} <span className="text-quiet">· can’t change once guests have signed up</span></p>
          : <Segmented label="Kind" value={values.kind} options={KIND_OPTIONS} onChange={onKindChange} />}
      </div>
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} {...register('name')} maxLength={200} placeholder={isPackage ? 'e.g. Večerja in nočitev' : 'e.g. Večer belih tartufov'} className="font-semibold text-lg! h-12!" />}
      </Field>
      <Field label="Small line above the name" hint="Guests see it. Change it to what fits, e.g. Kuharska delavnica." error={errors.texts?.sl?.label?.message}>
        {(control) => <Input {...control} {...register('texts.sl.label')} maxLength={60} placeholder={EVENT_TEXTS.sl.label[values.kind]} />}
      </Field>
      <Field label="Text" error={errors.texts?.sl?.text?.message}>
        {(control) => <Textarea {...control} {...register('texts.sl.text')} rows={4} maxLength={10_000} placeholder="What guests can look forward to." />}
      </Field>
      {isPackage && (
        <Field label="What is included" error={errors.texts?.sl?.included?.message}>
          {(control) => <Textarea {...control} {...register('texts.sl.included')} rows={3} maxLength={10_000} placeholder="e.g. 9-hodni meni, vinska spremljava, nočitev z zajtrkom" />}
        </Field>
      )}

      <div>
        {TRANSLATIONS.map(({ language, name }) => {
          const texts = values.texts[language]
          const filled = Object.values(texts).some((value) => value.trim())
          return (
            <details key={language} className="group border-t border-line">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-ui font-medium text-ink focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                <ChevronRight size={16} className="text-muted transition-transform group-open:rotate-90" aria-hidden />
                {name} <span className="font-normal text-quiet">{filled ? '· added' : '· optional, otherwise guests see Slovenian'}</span>
              </summary>
              <div className="grid gap-4 pb-4 sm:grid-cols-2">
                <Field label="Name">{(control) => <Input {...control} {...register(`texts.${language}.name`)} maxLength={200} />}</Field>
                <Field label="Small line above the name">{(control) => <Input {...control} {...register(`texts.${language}.label`)} maxLength={60} />}</Field>
                <Field label="Text" className="sm:col-span-2">{(control) => <Textarea {...control} {...register(`texts.${language}.text`)} rows={3} maxLength={10_000} />}</Field>
                {isPackage && (
                  <Field label="What is included" className="sm:col-span-2">{(control) => <Textarea {...control} {...register(`texts.${language}.included`)} rows={3} maxLength={10_000} />}</Field>
                )}
              </div>
            </details>
          )
        })}
      </div>
    </Step>
  )
}
