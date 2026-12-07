'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, Plus, Search } from 'lucide-react'
import Button from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { FilterChip } from '@/components/ui/Chip'
import { Input, Select } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import { today } from '@/lib/dates'
import { plural } from '@/lib/plural'
import { guestsCsv } from '@/services/manager/guests/csv'
import { filterGuests, isInTab, sortGuests, type GuestFilter, type GuestSort, type GuestTab } from '@/services/manager/guests/list'
import type { Guest, GuestTag } from '@/services/manager/guests/types'
import AddGuestPanel from './AddGuestPanel'
import GuestPanel from './GuestPanel'
import GuestRow from './GuestRow'
import { TAGS } from './tags'

type Props = {
  guests: Guest[]
  /** Opens in the panel: links from search. Any record of the person will do. */
  openId: string | null
  showLoyalty: boolean
}

const TABS: { value: GuestTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'today', label: 'Today' },
  { value: 'returning', label: 'Returning' },
  { value: 'first', label: 'First visit' },
]

// Smaller screens leave some out, like the cells in GuestRow.
const COLUMNS: { label: string; by?: GuestSort['by']; className?: string }[] = [
  { label: 'Guest', by: 'name' },
  { label: 'Phone', className: 'hidden md:table-cell' },
  { label: 'Country', by: 'country', className: 'hidden xl:table-cell' },
  { label: 'Visits', by: 'visits' },
  { label: 'Next visit', by: 'next', className: 'hidden sm:table-cell' },
  { label: 'Tags', className: 'hidden lg:table-cell' },
]

const NO_FILTER: GuestFilter = { query: '', tag: '', country: '', hasNextVisit: false }
const PER_PAGE = 50

export default function GuestsShell({ guests, openId: initialOpenId, showLoyalty }: Props) {
  const router = useRouter()
  const [openId, setOpenId] = useState(initialOpenId)
  const [isAdding, setIsAdding] = useState(false)
  const [tab, setTab] = useState<GuestTab>('all')
  const [filter, setFilter] = useState(NO_FILTER)
  const [sort, setSort] = useState<GuestSort>({ by: 'name', descending: false })
  const [wantedPage, setPage] = useState(0)

  const found = sortGuests(filterGuests(guests, tab, filter), sort)
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE))
  const page = Math.min(wantedPage, pages - 1)
  const shown = found.slice(page * PER_PAGE, (page + 1) * PER_PAGE)
  const countries = [...new Set(guests.flatMap((guest) => guest.country ?? []))].sort((a, b) => a.localeCompare(b, 'en'))
  const isFiltered = !!(filter.query || filter.tag || filter.country || filter.hasNextVisit)

  function changeFilter(change: Partial<GuestFilter>) {
    setFilter({ ...filter, ...change })
    setPage(0)
  }

  function changeSort(by: GuestSort['by']) {
    setSort({ by, descending: sort.by === by && !sort.descending })
    setPage(0)
  }

  /** Everyone the tab, search and filters show, on all pages. */
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([guestsCsv(found, (tag) => TAGS[tag].label)], { type: 'text/csv;charset=utf-8' }))
    link.download = `guests-${today()}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink">Guest book</h1>
          <p className="mt-1 text-ui text-muted">Everyone who booked, ordered a voucher or signed up, and guests you add.</p>
        </div>
        <Button variant="primary" onClick={() => setIsAdding(true)}><Plus size={16} aria-hidden /> Add guest</Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Groups" className="flex flex-wrap gap-1.5">
          {TABS.map(({ value, label }) => (
            <FilterChip key={value} pressed={tab === value} onClick={() => { setTab(value); setPage(0) }}>
              {label}
              <span className="text-label text-quiet tabular-nums">{guests.filter((guest) => isInTab(guest, value)).length}</span>
            </FilterChip>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet" />
          <Input type="search" aria-label="Search guests" placeholder="Name, email or phone" value={filter.query} onChange={(event) => changeFilter({ query: event.target.value })} className="pl-9!" />
        </div>
      </div>

      <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
        <Select aria-label="Tag" value={filter.tag} onChange={(event) => changeFilter({ tag: event.target.value as GuestTag | '' })} className="w-auto!">
          <option value="">Any tag</option>
          {Object.entries(TAGS).map(([tag, { label }]) => <option key={tag} value={tag}>{label}</option>)}
        </Select>
        {countries.length > 0 && (
          <Select aria-label="Country" value={filter.country} onChange={(event) => changeFilter({ country: event.target.value })} className="w-auto!">
            <option value="">All countries</option>
            {countries.map((country) => <option key={country}>{country}</option>)}
          </Select>
        )}
        <FilterChip pressed={filter.hasNextVisit} onClick={() => changeFilter({ hasNextVisit: !filter.hasNextVisit })} className="border-line-strong!">Has a coming visit</FilterChip>
        {isFiltered && <Button onClick={() => changeFilter(NO_FILTER)}>Clear filters</Button>}
        <Button className="sm:ml-auto" disabled={found.length === 0} title={`${plural(found.length, 'guest')}, as a file for Excel`} onClick={download}><Download size={16} aria-hidden /> Download data</Button>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-card border border-dashed border-line-strong p-8 text-center text-ui text-muted">
          {guests.length === 0 ? 'No guests yet. Add one, or they appear here when they book.' : isFiltered ? 'No guests match.' : 'No guests here.'}
        </p>
      ) : (
        <table className="w-full text-left text-ui">
          <thead>
            <tr className="border-b border-line text-label text-muted">
              {COLUMNS.map(({ label, by, className }) => (
                <th key={label} scope="col" aria-sort={by && sort.by === by ? (sort.descending ? 'descending' : 'ascending') : undefined} className={cn('px-2 py-1 font-medium', className)}>
                  {by ? (
                    <button
                      type="button"
                      onClick={() => changeSort(by)}
                      className={cn('inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-chip whitespace-nowrap hover:text-ink focus-visible:outline-2 focus-visible:outline-accent', sort.by === by && 'text-ink')}
                    >
                      {label}
                      {sort.by === by && (sort.descending ? <ChevronDown size={14} aria-hidden /> : <ChevronUp size={14} aria-hidden />)}
                    </button>
                  ) : label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((guest) => <GuestRow key={guest.id} guest={guest} onOpen={() => setOpenId(guest.id)} />)}
          </tbody>
        </table>
      )}

      {found.length > 0 && (
        <footer className="flex items-center justify-between gap-3 text-ui text-muted tabular-nums">
          <p role="status">{pages > 1 ? `${page * PER_PAGE + 1}–${page * PER_PAGE + shown.length} of ${plural(found.length, 'guest')}` : plural(found.length, 'guest')}</p>
          {pages > 1 && (
            <div className="flex gap-1">
              <IconButton label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={18} /></IconButton>
              <IconButton label="Next page" disabled={page === pages - 1} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></IconButton>
            </div>
          )}
        </footer>
      )}

      <GuestPanel guest={guests.find((guest) => openId && guest.ids.includes(openId)) ?? null} showLoyalty={showLoyalty} onClose={() => setOpenId(null)} />
      <AddGuestPanel
        open={isAdding}
        countries={countries}
        onClose={() => setIsAdding(false)}
        // The new guest opens as soon as the refreshed list has them.
        onAdded={(id) => { setIsAdding(false); setOpenId(id); router.refresh() }}
      />
    </div>
  )
}
