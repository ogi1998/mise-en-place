import type { VoucherDraft } from '@/schemas/manager/voucher-draft'

export type SaveState = 'new' | 'saving' | 'saved' | 'failed'

/**
 * Saves a draft a moment after the last change, one request after the other, so an older one never wins.
 * `stop()` before issuing: waits for the running request, and nothing is saved after it.
 */
export function draftSaver(id: string, onState: (state: SaveState) => void) {
  let wanted: VoucherDraft | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let running = Promise.resolve()
  let isStopped = false

  /** Saves now what is waiting; ends when everything is saved. Says whether there was something to save. */
  async function flush(): Promise<boolean> {
    clearTimeout(timer)
    const draft = wanted
    if (!draft || isStopped) {
      await running
      return false
    }
    wanted = null
    onState('saving')
    running = running.then(async () => {
      // keepalive: also when the page is being closed.
      const response = await fetch(`/api/manager/voucher-drafts/${id}`, { method: 'PUT', body: JSON.stringify(draft), headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => null)
      const isSaved = !!response?.ok && !response.redirected
      // Not lost: it goes with the next change, or the next try.
      if (!isSaved && !wanted && !isStopped) {
        wanted = draft
        timer = setTimeout(flush, 5000)
      }
      onState(isSaved ? 'saved' : 'failed')
    })
    await running
    return true
  }

  return {
    flush,
    change(draft: VoucherDraft) {
      isStopped = false
      wanted = draft
      clearTimeout(timer)
      timer = setTimeout(flush, 700)
    },
    async stop() {
      isStopped = true
      wanted = null
      clearTimeout(timer)
      await running
    },
  }
}
