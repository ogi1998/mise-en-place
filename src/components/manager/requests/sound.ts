let context: AudioContext | null = null

/** Browsers play sound only after a click or key press on the page, so the sound is made ready at the first one. */
export function prepareSound() {
  const start = () => {
    try {
      context ??= new AudioContext()
      context.resume()
    } catch { /* no sound on this device */ }
  }
  window.addEventListener('pointerdown', start)
  window.addEventListener('keydown', start)
  return () => {
    window.removeEventListener('pointerdown', start)
    window.removeEventListener('keydown', start)
  }
}

/** Two short, soft notes. Silent when the browser doesn't allow sound yet. */
export function playSound() {
  if (!context || context.state !== 'running') return
  for (const [index, frequency] of [660, 880].entries()) {
    const start = context.currentTime + index * 0.18
    const note = context.createOscillator()
    const volume = context.createGain()
    note.frequency.value = frequency
    volume.gain.setValueAtTime(0.0001, start)
    volume.gain.exponentialRampToValueAtTime(0.25, start + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.35)
    note.connect(volume).connect(context.destination)
    note.start(start)
    note.stop(start + 0.4)
  }
}
