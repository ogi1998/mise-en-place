'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock, Search as SearchIcon, Sparkles, Ticket, User, UserCheck, X, type LucideIcon } from 'lucide-react'
import { Chip, type ChipTone } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import IconButton from '@/components/ui/IconButton'
import { useModalDialog } from '@/components/ui/useModalDialog'
import { supabase } from '@/lib/supabase'
import { searchRestaurant } from '@/services/manager/search/queries'
import { MIN_QUERY, resultPath, type SearchKind, type SearchResult } from '@/services/manager/search/types'
import { useDisplay } from './Preferences'
import { railItemClass } from './rail-item-class'

const GROUPS: { kind: SearchKind; label: string; icon: LucideIcon }[] = [
  { kind: 'guest', label: 'Guests', icon: User },
  { kind: 'booking', label: 'Bookings', icon: CalendarClock },
  { kind: 'event', label: 'Events', icon: Sparkles },
  { kind: 'signup', label: 'Event signups', icon: UserCheck },
  { kind: 'voucher', label: 'Vouchers', icon: Ticket },
]

const STATUS: Record<string, { label: string; tone: ChipTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  held: { label: 'Awaiting payment', tone: 'wait' },
  waiting: { label: 'Waiting list', tone: 'wait' },
  pending: { label: 'Pending', tone: 'wait' },
  confirmed: { label: 'Confirmed', tone: 'ok' },
  active: { label: 'Active', tone: 'ok' },
  seated: { label: 'Seated', tone: 'seat' },
  completed: { label: 'Completed', tone: 'neutral' },
  redeemed: { label: 'Redeemed', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  no_show: { label: 'No show', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'risk' },
}

const WAIT_MS = 200

type State = { status: 'idle' | 'loading' | 'done' | 'error'; results: SearchResult[] }
const IDLE: State = { status: 'idle', results: [] }

type Props = {
  expanded: boolean
  labelClass: string
  /** Leaves out kinds whose module is off. */
  kinds: SearchKind[]
}

/** The Search button in the menu and its window; Ctrl+K or ⌘K opens it from anywhere. */
export default function Search({ expanded, labelClass, kinds }: Props) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const dialog = useModalDialog(open, () => setOpen(false))

  return (
    <>
      <button
        type="button"
        aria-label="Search"
        title="Search (Ctrl+K)"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(railItemClass(expanded), 'md:mb-3.5')}
      >
        <SearchIcon size={20} className="shrink-0" aria-hidden />
        <span className={labelClass}>Search</span>
        <kbd className={cn('ml-auto hidden font-sans text-label font-normal text-quiet', expanded && 'md:inline')}>Ctrl K</kbd>
      </button>
      <dialog
        {...dialog}
        aria-label="Search"
        className="m-0 h-dvh max-h-none w-full max-w-none border-line-strong bg-panel text-ink shadow-2xl backdrop:bg-black/40 sm:mx-auto sm:mt-[12vh] sm:h-auto sm:max-h-[70vh] sm:w-[640px] sm:rounded-card sm:border"
      >
        {open && <SearchWindow kinds={kinds} onClose={() => setOpen(false)} />}
      </dialog>
    </>
  )
}

function SearchWindow({ kinds, onClose }: { kinds: SearchKind[]; onClose: () => void }) {
  const router = useRouter()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [{ status, results }, setState] = useState<State>(IDLE)
  const [active, setActive] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = useRef(0)

  useEffect(() => () => clearTimeout(timer.current), [])

  function change(value: string) {
    setQuery(value)
    clearTimeout(timer.current)
    // An answer to an older query must not replace a newer one.
    const request = ++latest.current
    if (value.trim().length < MIN_QUERY) return setState(IDLE)

    setState((current) => ({ ...current, status: 'loading' }))
    timer.current = setTimeout(async () => {
      const found = await searchRestaurant(supabase, value)
      if (request !== latest.current) return
      setActive(0)
      setState(found ? { status: 'done', results: GROUPS.flatMap(({ kind }) => (kinds.includes(kind) ? found.filter((r) => r.kind === kind) : [])) } : { status: 'error', results: [] })
    }, WAIT_MS)
  }

  function choose(result: SearchResult) {
    onClose()
    // The vouchers page scrolls to the voucher itself; Next.js would go back to the top after that.
    router.push(resultPath(result, Date.now()), { scroll: result.kind !== 'voucher' })
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.length) {
      event.preventDefault()
      const next = (active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    }
    // Not while loading: the list on screen still belongs to the previous words.
    if (event.key === 'Enter' && status === 'done' && results[active]) {
      event.preventDefault()
      choose(results[active])
    }
  }

  const message = {
    idle: 'Search by name, email, phone or number.',
    loading: results.length ? '' : 'Searching…',
    done: results.length ? '' : `Nothing found for “${query.trim()}”. Bookings older than 30 days are not searched.`,
    error: 'Search is not working right now. Please try again.',
  }[status]

  return (
    <div className="flex h-full max-h-[inherit] flex-col">
      <div className="flex items-center gap-3 border-b border-line py-2 pr-2 pl-5">
        <SearchIcon size={20} className="shrink-0 text-quiet" aria-hidden />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label="Search guests, bookings, events and vouchers"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          placeholder="Search"
          value={query}
          onChange={(event) => change(event.target.value)}
          onKeyDown={onKeyDown}
          className="h-11 min-w-0 flex-1 bg-transparent text-lg text-ink outline-none placeholder:text-quiet"
        />
        <IconButton label="Close" onClick={onClose}><X size={18} /></IconButton>
      </div>

      <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 transition-opacity', status === 'loading' && results.length > 0 && 'opacity-60')}>
        <p role="status" className={cn('px-3 py-6 text-center text-ui', status === 'error' ? 'text-risk' : 'text-muted', !message && 'hidden')}>{message}</p>
        <div id={listId} role="listbox" aria-label="Results">
          {GROUPS.map(({ kind, label, icon }) => {
            const rows = results.map((result, index) => ({ result, index })).filter(({ result }) => result.kind === kind)
            if (!rows.length) return null
            return (
              <div key={kind} role="group" aria-label={label}>
                <p aria-hidden className="px-3 pt-3 pb-1 text-label font-medium text-quiet">{label}</p>
                {rows.map(({ result, index }) => (
                  <ResultRow
                    key={index}
                    id={`${listId}-${index}`}
                    result={result}
                    icon={icon}
                    active={index === active}
                    onHover={() => setActive(index)}
                    onChoose={() => choose(result)}
                  />
                ))}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

type RowProps = { id: string; result: SearchResult; icon: LucideIcon; active: boolean; onHover: () => void; onChoose: () => void }

function ResultRow({ id, result, icon: Icon, active, onHover, onChoose }: RowProps) {
  const display = useDisplay()
  const status = result.status ? STATUS[result.status] : undefined
  const contact = [result.email, result.phone].filter(Boolean).join(' · ')

  const { title, detail } = {
    guest: { title: result.title, detail: contact },
    booking: {
      title: result.title || 'Walk-in',
      detail: [
        result.on_date && display.date(result.on_date, { weekday: 'short' }),
        result.starts_at && display.time(result.starts_at),
        `${result.party_size} ${result.party_size === 1 ? 'guest' : 'guests'}`,
        `#${result.number}`,
      ].filter(Boolean).join(' · '),
    },
    event: { title: result.title, detail: result.on_date ? display.date(result.on_date, { weekday: 'short' }) : '' },
    signup: {
      title: result.title,
      detail: [
        result.detail,
        result.on_date && display.date(result.on_date, { weekday: 'short' }),
        `${result.party_size} ${result.party_size === 1 ? 'place' : 'places'}`,
        result.number,
      ].filter(Boolean).join(' · '),
    },
    voucher: { title: `${result.number} · ${result.title}`, detail: [result.detail && `For ${result.detail}`, contact].filter(Boolean).join(' · ') },
  }[result.kind]

  return (
    // Focus stays in the field; arrows and Enter work from there.
    <div
      id={id}
      role="option"
      aria-selected={active}
      onMouseMove={active ? undefined : onHover}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      className={cn('flex min-h-[52px] cursor-pointer items-center gap-3 rounded-control px-3 py-2', active && 'bg-selected')}
    >
      <Icon size={18} className="shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-ui font-medium text-ink">{title}</p>
        {detail && <p className="truncate text-label text-muted">{detail}</p>}
      </div>
      {status && <Chip tone={status.tone}>{status.label}</Chip>}
    </div>
  )
}
