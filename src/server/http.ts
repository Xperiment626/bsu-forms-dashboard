import 'server-only';

import { NextResponse } from 'next/server';

export interface ApiError {
  error: string;
  detail?: string;
}

export function json<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

export function apiError(status: number, error: string, detail?: string): NextResponse {
  return NextResponse.json<ApiError>({ error, detail }, { status });
}

/**
 * Wraps a handler so an unexpected throw becomes a 500 with a usable message rather
 * than an opaque framework error. Every route goes through this.
 */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[api]', message, error);
    return apiError(500, 'Something went wrong handling this request.', message);
  }
}

export function intParam(
  value: string | null,
  fallback: number,
  { min = 0, max = Number.MAX_SAFE_INTEGER }: { min?: number; max?: number } = {},
): number {
  if (value === null) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}
