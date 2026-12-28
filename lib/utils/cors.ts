import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';

function getAllowedOrigins(): string[] {
  const configured = process.env.STOREFRONT_ORIGIN?.trim();
  const base = configured
    ? configured
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    : ['http://localhost:3001', 'http://127.0.0.1:3001'];

  if (
    base.includes('http://localhost:3001') &&
    !base.includes('http://127.0.0.1:3001')
  ) {
    base.push('http://127.0.0.1:3001');
  }
  return base;
}

export function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin')?.replace(/\/+$/, '');
  const allowed = getAllowedOrigins();
  const allowOrigin =
    origin && allowed.includes(origin) ? origin : allowed[0] ?? '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function corsJson<T>(request: Request, data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      ...buildCorsHeaders(request),
      'Cache-Control': 'no-store',
    },
  });
}

export function corsPreflight(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}

