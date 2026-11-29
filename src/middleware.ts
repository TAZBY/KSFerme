import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// IMPORTANT : ce fichier doit rester dans src/ (le projet utilise src/app).
// Placé à la racine du projet, Next.js l'ignore et aucune page n'est protégée.

function redirectToLogin(request: NextRequest, extra?: Record<string, string>) {
  const url = request.nextUrl.clone()
  url.pathname = '/login'
  url.search = ''
  const from = request.nextUrl.pathname + request.nextUrl.search
  if (from && from !== '/' && from !== '/login') url.searchParams.set('next', from)
  if (extra) Object.entries(extra).forEach(([k, v]) => url.searchParams.set(k, v))
  return NextResponse.redirect(url)
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) {
    if (path === '/login') return NextResponse.next()
    return redirectToLogin(request, { setup: 'required' })
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(
        cookies: {
          name: string
          value: string
          options?: Parameters<typeof response.cookies.set>[2]
        }[]
      ) {
        cookies.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Non connecté → page de connexion (avec la page demandée pour y revenir ensuite)
  if (!user && path !== '/login') {
    return redirectToLogin(request)
  }

  // Déjà connecté → pas besoin de la page de connexion
  if (user && path === '/login') {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
