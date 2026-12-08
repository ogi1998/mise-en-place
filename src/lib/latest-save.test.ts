import { describe, expect, it, vi } from 'vitest'
import { latestSaves } from './latest-save'

function setup(results: (string | null | Error)[]) {
  const sent: number[] = []
  const onError = vi.fn()
  const save = latestSaves<number>()
  const send = async (value: number) => {
    sent.push(value)
    const result = results.shift() ?? null
    if (result instanceof Error) throw result
    return result
  }
  return { sent, onError, change: (previous: number, value: number, key = 'a') => save({ key, value, previous, send, onError }) }
}

describe('latestSaves', () => {
  it('sends only the last of several quick changes', async () => {
    const { sent, change } = setup([])
    change(60, 61)
    change(61, 62)
    await change(62, 63)
    expect(sent).toEqual([63])
  })
  it('keeps changes of different things apart', async () => {
    const { sent, change } = setup([])
    change(60, 61, 'a')
    await change(60, 70, 'b')
    expect(sent).toEqual([61, 70])
  })
  it('goes back to the last saved value, not to one that was only on screen', async () => {
    const { onError, change } = setup(['No'])
    change(60, 61)
    await change(61, 62)
    expect(onError.mock.calls).toEqual([[60, 'No']])
  })
  it('a failure says nothing when a newer change is saved after it', async () => {
    const { sent, onError, change } = setup(['No', null])
    change(60, 61)
    await Promise.resolve() // 61 is on its way
    await change(61, 62)
    expect(sent).toEqual([61, 62])
    expect(onError).not.toHaveBeenCalled()
  })
  it('goes back to a change that was saved in between', async () => {
    const { onError, change } = setup([null, 'No'])
    change(60, 61)
    await Promise.resolve()
    await change(61, 62)
    expect(onError.mock.calls).toEqual([[61, 'No']])
  })
  it('still saves after the connection was lost', async () => {
    const { sent, onError, change } = setup([new Error('offline')])
    await change(60, 61)
    expect(onError).toHaveBeenCalledWith(60, expect.any(String))
    await change(60, 65)
    expect(sent).toEqual([61, 65])
  })
})
