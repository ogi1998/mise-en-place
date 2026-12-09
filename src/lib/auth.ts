import { supabase } from './supabase'
import { botCheck, isBotCheckError } from './turnstile'

/** Staff sign-in. Supabase asks for the bot check on every password sign-in once it is switched on (#95). */
export async function signIn(email: string, password: string) {
  const captchaToken = await botCheck('en').catch(() => undefined)
  if (captchaToken === undefined) return { data: null, error: { message: BOT_CHECK_FAILED } }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password, options: captchaToken ? { captchaToken } : undefined })
  return { data, error: isBotCheckError(error) ? { message: BOT_CHECK_FAILED } : error }
}

const BOT_CHECK_FAILED = 'The security check didn’t work. Reload the page and try again.'

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  return { error }
}

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession()
  return session
}