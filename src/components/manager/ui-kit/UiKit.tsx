'use client'

import { useState, type ReactNode } from 'react'
import { Settings } from 'lucide-react'
import BankTransferBlock from '@/components/payments/BankTransferBlock'
import HeaderActions from '@/components/manager/layout/HeaderActions'
import Button from '@/components/ui/Button'
import { Chip, FilterChip } from '@/components/ui/Chip'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import SidePanel from '@/components/ui/SidePanel'
import { useToast } from '@/components/ui/Toast'
import Segmented from '@/components/ui/Segmented'
import Toggle from '@/components/ui/Toggle'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line p-5">
      <h2 className="mb-4 text-title font-semibold">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </section>
  )
}

export default function UiKit() {
  const toast = useToast()
  const [on, setOn] = useState(true)
  const [filter, setFilter] = useState('All')
  const [panelOpen, setPanelOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [cancelled, setCancelled] = useState(false)

  function cancelBooking() {
    setConfirmOpen(false)
    setCancelled(true)
    toast({ message: 'Booking cancelled', onUndo: () => setCancelled(false) })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <HeaderActions>
        <IconButton label="Module settings"><Settings size={18} /></IconButton>
      </HeaderActions>
      <h1 className="text-page font-semibold tracking-tight">UI kit · č š ž Č Š Ž</h1>

      <Section title="Buttons">
        <Button variant="primary">Primary</Button>
        <Button>Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button disabled>Disabled</Button>
        <Button variant="primary" size="lg">Large</Button>
      </Section>

      <Section title="Chips and toggle">
        <Chip>Neutral</Chip>
        <Chip tone="ok">Confirmed</Chip>
        <Chip tone="wait">Requested</Chip>
        <Chip tone="seat">Seated</Chip>
        <Chip tone="info">Info</Chip>
        <Chip tone="risk">Cancelled</Chip>
        {['All', 'Today', 'Returning'].map((name) => (
          <FilterChip key={name} pressed={filter === name} onClick={() => setFilter(name)}>{name}</FilterChip>
        ))}
        <Toggle label="Example switch" checked={on} onChange={setOn} />
        <Segmented label="Example choice" value={filter} options={['All', 'Today', 'Returning'].map((value) => ({ value, label: value }))} onChange={setFilter} />
      </Section>

      <Section title="Fields">
        <Field label="Name" hint="As on the invoice" className="w-full sm:w-64">
          {(control) => <Input {...control} placeholder="Nina Kovač" />}
        </Field>
        <Field label="Email" error="Enter a valid email" className="w-full sm:w-64">
          {(control) => <Input {...control} defaultValue="nina@" />}
        </Field>
        <Field label="Area" className="w-full sm:w-64">
          {(control) => <Select {...control}><option>Inside</option><option>Terrace</option></Select>}
        </Field>
        <Field label="Note" className="w-full">{(control) => <Textarea {...control} />}</Field>
      </Section>

      <Section title="Side panel, confirm, undo">
        <Button onClick={() => setPanelOpen(true)}>Open side panel</Button>
        <Button variant="danger" disabled={cancelled} onClick={() => setConfirmOpen(true)}>Cancel booking</Button>
        <Chip tone={cancelled ? 'risk' : 'ok'}>{cancelled ? 'Cancelled' : 'Confirmed'}</Chip>
      </Section>

      <Section title="Bank transfer (layout only: the example account no longer exists, so banking apps refuse it)">
        <div className="w-full max-w-sm">
          <BankTransferBlock
            payee={{
              name: 'Novo podjetje d.o.o.', street: 'Lepa cesta 15', postalCity: '3698 Loški Potok',
              iban: 'SI56051008010486080', bankName: null, purposeCode: 'OTHR',
            }}
            amountCents={100}
            purpose="PRIMER - ne plačaj"
            reference="SI0099-2026"
            dueDate="2026-12-31"
            language="en"
          />
        </div>
      </Section>

      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title="New booking"
        footer={<Button variant="primary" onClick={() => setPanelOpen(false)}>Save</Button>}
      >
        <Field label="Guest">{(control) => <Input {...control} />}</Field>
      </SidePanel>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={cancelBooking}
        title="Cancel this booking?"
        confirmLabel="Cancel booking"
        cancelLabel="Keep it"
        danger
      >
        The table becomes free again.
      </ConfirmDialog>
    </div>
  )
}
