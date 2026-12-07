import { sendChange } from '@/components/manager/send'

/** Every answer of the event routes that matters to the screens. */
type EventAnswer = {
  id?: string
  updated_at: string
  pictures: string[]
  pictures_lost?: number
  /** Did the guest's email go out? */
  emailed?: boolean
  /** After cancelling an event: how many emails are on their way, and the names of guests without an address. */
  emails?: number
  unreachable?: string[]
}

export type Answer = (EventAnswer & { error?: undefined }) | { error: string }

/** A change of an event: send('/<id>', 'PUT', {...}). */
export const send = (path: string, method: string, body?: object): Promise<Answer> => sendChange<EventAnswer>(`/api/manager/events${path}`, method, body)
