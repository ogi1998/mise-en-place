import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { startPath } from '@/lib/ui-preferences'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isPublic =
    pathname.startsWith('/login') ||
    pathname.startsWith('/r/') ||
    pathname.startsWith('/s/') ||
    pathname.startsWith('/b/') ||
    pathname.startsWith('/v/') ||
    pathname.startsWith('/widget') ||
    pathname.startsWith('/vouchers') ||
    pathname.startsWith('/api/widget') ||
    pathname.startsWith('/api/jobs/') ||
    pathname.startsWith('/auth/callback')

  if (!user && !isPublic) {
    // A signed-out call to our API gets an answer it can show, not the login page (#97).
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Not saved: you are signed out. Sign in again in another tab, then try again here.' }, { status: 401 })
    }
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (user && pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL(startPath((name) => request.cookies.get(name)?.value), request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
