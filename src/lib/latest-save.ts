type Save<V> = {
  /** What is changed, e.g. a date. */
  key: string
  value: V
  /** The value on screen before this change. */
  previous: V
  /** Returns a message when it wasn't saved. */
  send: (value: V) => Promise<string | null>
  /** Saving failed: show the last saved value again. */
  onError: (saved: V, message: string) => void
}

/**
 * For values that save at once and change with quick clicks. Saves run one after the other; a value that was
 * already replaced by a newer one is skipped, so the last click always wins.
 */
export function latestSaves<V>() {
  const waiting = new Map<string, { turn: number; saved: V }>()
  let queue = Promise.resolve()

  return function save({ key, value, previous, send, onError }: Save<V>): Promise<void> {
    const entry = waiting.get(key) ?? { turn: 0, saved: previous }
    const turn = ++entry.turn
    waiting.set(key, entry)

    queue = queue.then(async () => {
      if (turn !== entry.turn) return
      const error = await send(value).catch(() => 'Not saved. Please try again.')
      if (!error) entry.saved = value
      if (turn !== entry.turn) return
      waiting.delete(key)
      if (error) onError(entry.saved, error)
    })
    return queue
  }
}
