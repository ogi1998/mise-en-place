'use client'

import { useState } from 'react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { sendChange } from '@/components/manager/send'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { isPastValidity, type VoucherAction } from '@/lib/vouchers'
import type { Voucher } from '@/services/manager/vouchers/types'

export type VoucherTask = VoucherAction | 'delete'

type Props = {
  voucher: Voucher
  /** null = closed. Give the component `key={task}`, so every question starts empty. */
  task: VoucherTask | null
  today: string
  onClose: () => void
  onDone: (message: string) => void
}

/** None of these can be undone, so all of them ask; deleting asks twice. */
export default function VoucherQuestion({ voucher, task, today, onClose, onDone }: Props) {
  const display = useDisplay()
  const [paidOn, setPaidOn] = useState(today)
  const [text, setText] = useState('')
  const [isSure, setIsSure] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const { code, status, delivery_address: address } = voucher

  const words = {
    mark_paid: { title: `Has the payment for ${code} arrived?`, confirm: 'Mark as paid' },
    redeem: { title: `Redeem ${code}?`, confirm: 'Redeem' },
    void: { title: `Cancel ${code}?`, confirm: status === 'awaiting_payment' ? 'Cancel order' : 'Cancel voucher' },
    delete: isSure ? { title: 'Are you sure?', confirm: 'Yes, delete for good' } : { title: `Delete ${code}?`, confirm: 'Delete' },
  }

  async function confirm() {
    if (!task) return
    if (task === 'delete' && !isSure) return setIsSure(true)
    setIsSaving(true)
    setProblem('')
    const url = `/api/manager/vouchers/${voucher.id}`
    const note = text.trim()
    const result = task === 'delete'
      ? await sendChange<{ id: string; code?: string }>(url, 'DELETE')
      : await sendChange<Voucher>(`${url}/status`, 'POST', { action: task, ...(task === 'mark_paid' && { paid_on: paidOn, ...(note && { note }) }), ...(task === 'void' && note && { reason: note }) })
    setIsSaving(false)
    if (result.error !== undefined) return setProblem(result.error)
    onDone({ mark_paid: `Paid. The voucher number is ${result.code}.`, redeem: 'Redeemed.', void: 'Cancelled.', delete: '' }[task])
  }

  return (
    <ConfirmDialog
      open={!!task}
      onClose={onClose}
      onConfirm={confirm}
      title={task ? words[task].title : ''}
      confirmLabel={task ? words[task].confirm : ''}
      cancelLabel="Back"
      danger={task === 'void' || task === 'delete'}
      busy={isSaving}
      confirmDisabled={task === 'mark_paid' && !paidOn}
    >
      <div className="flex flex-col gap-3">
        {task === 'mark_paid' && (
          <>
            <p>It gets its voucher number and is valid for six months from the payment. The buyer gets an email. This can’t be undone.</p>
            {voucher.delivery_type === 'physical' && <p>Print it and post it to: {[address?.street, [address?.postal_code, address?.city].filter(Boolean).join(' '), address?.country].filter(Boolean).join(', ') || 'no address given'}</p>}
            <Field label="Paid on">{(control) => <Input {...control} type="date" max={today} value={paidOn} onChange={(event) => setPaidOn(event.target.value)} />}</Field>
            <Field label="Note (optional, only for you)">{(control) => <Input {...control} maxLength={300} value={text} onChange={(event) => setText(event.target.value)} />}</Field>
          </>
        )}
        {task === 'redeem' && (
          <>
            {isPastValidity(voucher) && <p>It was valid until {display.date(voucher.expires_at!)}. You can still accept it.</p>}
            <p>It is used up completely, also when the bill is smaller. This can’t be undone.</p>
          </>
        )}
        {task === 'void' && (
          <>
            <p>This can’t be undone, and the buyer gets no email.</p>
            {status === 'paid' && <p>It is already paid: refund it by bank transfer, the app doesn’t.</p>}
            <Field label="Reason (optional, only for you)">{(control) => <Textarea {...control} maxLength={500} value={text} onChange={(event) => setText(event.target.value)} />}</Field>
          </>
        )}
        {task === 'delete' && (isSure
          ? <p>{code} can’t be brought back.</p>
          : <p>The voucher, its papers, the list of its emails and the buyer’s link are gone. The number is not used again.</p>)}
        {problem && <p role="alert" className="text-risk">{problem}</p>}
      </div>
    </ConfirmDialog>
  )
}
