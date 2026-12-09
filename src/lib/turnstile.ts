'use client'

/**
 * The bot check before Supabase sends a sign-in code or takes a password (#95): Cloudflare Turnstile, checked by Supabase
 * itself (Authentication › Bot and abuse protection, where the secret lives). Without a site key the check is off, e.g.
 * locally; switch it on in Supabase only once the code with the key is live, or sign-in stops working.
 */

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
/** A person who has to tick the box gets this long. */
const WAIT = 120_000

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string
  remove: (id: string) => void
}
declare global {
  interface Window { turnstile?: Turnstile }
}

let loading: Promise<Turnstile> | null = null

function loadScript(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile')))
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('turnstile'))
    }
    document.head.appendChild(script)
  })
  return loading
}

/** Where the check shows when it needs a click: at the bottom, above everything. It is invisible otherwise. */
function host(): HTMLElement {
  const found = document.getElementById('bot-check')
  if (found) return found
  const element = document.createElement('div')
  element.id = 'bot-check'
  element.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:1000'
  document.body.appendChild(element)
  return element
}

/** A one-time answer for the next sign-in request; null when the check is off. Rejects when the check fails. */
export async function botCheck(language: string): Promise<string | null> {
  if (!SITE_KEY) return null
  const turnstile = await loadScript()
  return new Promise<string>((resolve, reject) => {
    let id = ''
    const done = (finish: () => void) => {
      clearTimeout(timer)
      try { turnstile.remove(id) } catch { /* already gone */ }
      finish()
    }
    const timer = setTimeout(() => done(() => reject(new Error('timeout'))), WAIT)
    id = turnstile.render(host(), {
      sitekey: SITE_KEY,
      language,
      appearance: 'interaction-only',
      callback: (token: string) => done(() => resolve(token)),
      'error-callback': () => done(() => reject(new Error('turnstile'))),
      'expired-callback': () => done(() => reject(new Error('expired'))),
    })
  })
}

/** Supabase refused the request because the check was missing or wrong. */
export const isBotCheckError = (error: { message?: string } | null) => !!error?.message?.toLowerCase().includes('captcha')
