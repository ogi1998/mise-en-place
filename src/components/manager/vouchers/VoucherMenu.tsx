'use client'

import { useId, useRef } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import IconButton from '@/components/ui/IconButton'
import { canDeleteVoucher, canEditVoucher, voucherActions, type VoucherAction } from '@/lib/vouchers'
import type { Voucher } from '@/services/manager/vouchers/types'

export type VoucherTask = VoucherAction | 'edit' | 'delete'

const WIDTH = 192

/** What staff can do with a voucher, until the details panel (#73). The browser closes it on Escape and a click elsewhere. */
export default function VoucherMenu({ voucher, onPick }: { voucher: Voucher; onPick: (task: VoucherTask) => void }) {
  const id = useId()
  const menu = useRef<HTMLDivElement>(null)
  const allowed = voucherActions(voucher.status)
  const tasks: { task: VoucherTask; label: string; isRisky?: boolean }[] = [
    { task: 'mark_paid' as const, label: 'Mark as paid' },
    { task: 'redeem' as const, label: 'Redeem' },
    { task: 'edit' as const, label: 'Edit' },
    { task: 'void' as const, label: voucher.status === 'awaiting_payment' ? 'Cancel order' : 'Cancel voucher', isRisky: true },
    { task: 'delete' as const, label: 'Delete', isRisky: true },
  ].filter(({ task }) => (task === 'edit' ? canEditVoucher(voucher.status) : task === 'delete' ? canDeleteVoucher(voucher) : allowed.includes(task)))
  if (tasks.length === 0) return <span className="size-10 shrink-0" />

  /** Under the button, or above it at the bottom of the screen. */
  function place(button: HTMLElement) {
    const { right, top, bottom } = button.getBoundingClientRect()
    const height = tasks.length * 40 + 10
    menu.current!.style.left = `${Math.max(8, right - WIDTH)}px`
    menu.current!.style.top = `${bottom + height > window.innerHeight ? top - height : bottom}px`
  }

  return (
    <>
      <IconButton label={`Actions for ${voucher.code}`} popoverTarget={id} onClick={(event) => place(event.currentTarget)}><MoreHorizontal size={18} /></IconButton>
      <div ref={menu} id={id} popover="auto" style={{ width: WIDTH }} className="fixed inset-auto m-0 rounded-control border border-line-strong bg-raised p-1 text-ink shadow-xl">
        {tasks.map(({ task, label, isRisky }) => (
          <button
            key={task}
            type="button"
            onClick={() => { menu.current?.hidePopover(); onPick(task) }}
            className={cn('flex h-10 w-full cursor-pointer items-center rounded-chip px-3 text-left text-ui hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent', isRisky && 'text-risk')}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )
}
