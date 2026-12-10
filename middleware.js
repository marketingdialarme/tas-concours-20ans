import { NextResponse } from 'next/server';

// Protection par mot de passe (HTTP Basic Auth).
// Si ACCESS_PASSWORD n'est pas défini, l'app reste ouverte (pratique en dev).
export function middleware(req) {
  const pass = process.env.ACCESS_PASSWORD;
  if (!pass) return NextResponse.next();

  const auth = req.headers.get('authorization');
  if (auth && auth.startsWith('Basic ')) {
    try {
      const decoded = atob(auth.slice(6));
      const provided = decoded.slice(decoded.indexOf(':') + 1);
      if (provided === pass) return NextResponse.next();
    } catch (_) {
      /* en-tête malformé → on redemande */
    }
  }

  return new NextResponse('Authentification requise', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Tirage Dialarme", charset="UTF-8"' },
  });
}

// On protège tout sauf les assets internes de Next.
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
