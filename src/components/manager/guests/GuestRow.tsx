import { useDisplay } from '@/components/manager/layout/Preferences'
import { initials } from '@/services/manager/guests/list'
import type { Guest } from '@/services/manager/guests/types'
import { TagChips } from './tags'

export default function GuestRow({ guest, onOpen }: { guest: Guest; onOpen: () => void }) {
  const display = useDisplay()
  return (
    // The name is the button for keyboards and screen readers; the whole row works for the mouse.
    <tr onClick={onOpen} className="cursor-pointer border-b border-line hover:bg-hover">
      <td className="w-full max-w-0 px-2 py-2.5 lg:w-[34%]">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-control text-label font-semibold text-muted">{initials(guest.name)}</span>
          <div className="min-w-0">
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); onOpen() }}
              className="block max-w-full cursor-pointer truncate rounded-chip text-left font-medium text-ink focus-visible:outline-2 focus-visible:outline-accent"
            >
              {guest.name}
            </button>
            <p className="truncate text-label text-quiet">{guest.email ?? guest.phone ?? 'No contact details'}</p>
            {guest.tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1 lg:hidden"><TagChips tags={guest.tags} /></div>}
          </div>
        </div>
      </td>
      <td className="hidden px-2 whitespace-nowrap text-muted tabular-nums md:table-cell">{guest.phone ?? '–'}</td>
      <td className="hidden px-2 text-muted xl:table-cell">{guest.country ?? '–'}</td>
      <td className="px-2 text-ink tabular-nums">{guest.visits}</td>
      <td className="hidden px-2 whitespace-nowrap text-muted tabular-nums sm:table-cell">{guest.nextVisit ? `${display.date(guest.nextVisit)}, ${display.time(guest.nextVisit)}` : '–'}</td>
      <td className="hidden px-2 lg:table-cell"><div className="flex flex-wrap gap-1"><TagChips tags={guest.tags} /></div></td>
    </tr>
  )
}
