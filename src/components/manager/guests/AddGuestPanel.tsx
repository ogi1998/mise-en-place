'use client'

import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import { FilterChip } from '@/components/ui/Chip'
import { Field, Input, Textarea } from '@/components/ui/Field'
import SidePanel from '@/components/ui/SidePanel'
import { newGuestSchema, type NewGuest } from '@/schemas/manager/guests'
import { STAFF_TAGS } from '@/services/manager/guests/types'
import { TAGS } from './tags'

type Props = { open: boolean; countries: string[]; onAdded: (id: string) => void; onClose: () => void }

const COMMON_COUNTRIES = ['Slovenia', 'Italy', 'Austria', 'Croatia', 'Germany']

export default function AddGuestPanel({ open, onClose, ...props }: Props) {
  return (
    <SidePanel open={open} onClose={onClose} title="Add guest">
      <AddGuestForm onClose={onClose} {...props} />
    </SidePanel>
  )
}

function AddGuestForm({ countries, onAdded, onClose }: Omit<Props, 'open'>) {
  const { control, register, handleSubmit, formState: { errors, isSubmitting } } = useForm<NewGuest>({
    resolver: zodResolver(newGuestSchema),
    defaultValues: { name: '', email: '', phone: '', country: '', allergies: '', notes: '', tags: [] },
  })
  const [error, setError] = useState('')

  async function add(guest: NewGuest) {
    setError('')
    const result = await sendChange<{ id: string }>('/api/manager/guests', 'POST', guest)
    if (result.error !== undefined) return setError(result.error)
    onAdded(result.id)
  }

  return (
    <form noValidate onSubmit={handleSubmit(add)} className="flex flex-col gap-4">
      <Field label="Name" error={errors.name?.message}>
        {(props) => <Input {...props} {...register('name')} autoFocus autoComplete="off" maxLength={150} placeholder="First and last name" />}
      </Field>
      <Field label="Email" error={errors.email?.message}>
        {(props) => <Input {...props} {...register('email')} type="email" autoComplete="off" maxLength={254} />}
      </Field>
      <Field label="Phone (optional)" error={errors.phone?.message}>
        {(props) => <Input {...props} {...register('phone')} type="tel" autoComplete="off" maxLength={26} />}
      </Field>
      <Field label="Country (optional)" error={errors.country?.message}>
        {(props) => (
          <>
            <Input {...props} {...register('country')} autoComplete="off" maxLength={60} list="guest-countries" />
            <datalist id="guest-countries">{[...new Set([...COMMON_COUNTRIES, ...countries])].map((country) => <option key={country} value={country} />)}</datalist>
          </>
        )}
      </Field>
      <Field label="Allergies (optional)" error={errors.allergies?.message}>
        {(props) => <Input {...props} {...register('allergies')} autoComplete="off" maxLength={1000} />}
      </Field>
      <Field label="Notes for the team (optional)" error={errors.notes?.message}>
        {(props) => <Textarea {...props} {...register('notes')} rows={3} maxLength={5000} />}
      </Field>
      <Controller
        control={control}
        name="tags"
        render={({ field: { value, onChange } }) => (
          <div role="group" aria-label="Tags" className="flex flex-wrap gap-1.5">
            <p aria-hidden className="w-full text-label font-medium text-muted">Tags</p>
            {STAFF_TAGS.map((tag) => {
              const isOn = value.includes(tag)
              return (
                <FilterChip key={tag} pressed={isOn} onClick={() => onChange(isOn ? value.filter((other) => other !== tag) : [...value, tag])} className="border-line-strong!">
                  {TAGS[tag].label}
                </FilterChip>
              )
            })}
          </div>
        )}
      />
      {error && <p role="alert" className="text-ui text-risk">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button onClick={onClose} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>{isSubmitting ? 'Adding…' : 'Add guest'}</Button>
      </div>
    </form>
  )
}
