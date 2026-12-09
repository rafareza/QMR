import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export type ApiPermission = 'sop:baca' | 'sop:unduh';

export interface ApiClient {
  apiKeyId: number;
  apiKeyPrefix: string;
  appId: number;
  appName: string;
  permissions: string[];
  allDivisions: boolean;
  divisionIds: number[];
  readLimitPerMinute: number;
  ipAllowed: string | null;
}

interface ApiAuthFailure {
  ok: false;
  status: number;
  code: string;
  message: string;
  appId?: number;
  apiKeyId?: number;
  retryAfter?: number;
}

type ApiAuthResult = { ok: true; client: ApiClient } | ApiAuthFailure;

interface ApiKeyRow {
  api_key_id: number;
  api_key_prefix: string;
  dicabut_pada: Date | null;
  kedaluwarsa: boolean;
  app_id: number;
  nama_aplikasi: string;
  izin: string;
  semua_divisi: boolean;
  batas_baca_per_menit: number;
  ip_diizinkan: string | null;
  status_aplikasi: string;
}

/**
 * IP pemanggil. Di belakang reverse proxy, header `x-forwarded-for` diisi
 * proxy. Jangan percaya header ini bila aplikasi diakses langsung tanpa proxy.
 */
export function getRequestIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 45);
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim().slice(0, 45);

  return '127.0.0.1';
}

/** Mendukung `Authorization: Bearer <key>` dan `X-API-Key: <key>`. */
function getRawApiKey(request: NextRequest): string {
  const authorization = request.headers.get('authorization');
  if (authorization) {
    const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
    if (match) return match[1].trim();
  }

  return request.headers.get('x-api-key')?.trim() ?? '';
}

function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

function splitList(value: string | null): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * CORS untuk API publik. Atur origin yang diizinkan lewat
 * `API_ALLOWED_ORIGINS` (pisahkan dengan koma). Default `*`.
 */
export function getCorsHeaders(
  request: NextRequest
): Record<string, string> {
  const configured = splitList(process.env.API_ALLOWED_ORIGINS ?? null);
  const allowAll = configured.length === 0 || configured.includes('*');
  const origin = request.headers.get('origin');

  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Expose-Headers':
      'X-Checksum-SHA256, Content-Disposition, Retry-After',
  };

  if (allowAll) {
    headers['Access-Control-Allow-Origin'] = '*';
  } else if (origin && configured.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

export function apiOptions(request: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...getCorsHeaders(request),
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers':
        'Authorization, X-API-Key, Content-Type, If-None-Match',
      'Access-Control-Max-Age': '86400',
      Allow: 'GET, HEAD, OPTIONS',
      'Cache-Control': 'no-store',
    },
  });
}

export function apiJson(
  request: NextRequest,
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      ...getCorsHeaders(request),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export function apiError(
  request: NextRequest,
  status: number,
  code: string,
  message: string,
  extraHeaders?: Record<string, string>
): NextResponse {
  return apiJson(
    request,
    { success: false, error: { code, message } },
    status,
    {
      ...(status === 401 ? { 'WWW-Authenticate': 'Bearer realm="qmr-api"' } : {}),
      ...extraHeaders,
    }
  );
}

export async function authenticateApiKey(
  request: NextRequest
): Promise<ApiAuthResult> {
  const rawKey = getRawApiKey(request);

  if (!rawKey) {
    return {
      ok: false,
      status: 401,
      code: 'missing_api_key',
      message: 'API key tidak ditemukan. Kirim header Authorization: Bearer <key>.',
    };
  }

  if (rawKey.length > 255) {
    return {
      ok: false,
      status: 401,
      code: 'invalid_api_key',
      message: 'API key tidak valid.',
    };
  }

  const res = await query<ApiKeyRow>(
    `SELECT
       k.id AS api_key_id,
       k.prefix AS api_key_prefix,
       k.dicabut_pada,
       (k.kedaluwarsa_pada IS NOT NULL AND k.kedaluwarsa_pada < CURRENT_DATE) AS kedaluwarsa,
       a.id AS app_id,
       a.nama_aplikasi,
       a.izin,
       a.semua_divisi,
       a.batas_baca_per_menit,
       a.ip_diizinkan,
       a.status AS status_aplikasi
     FROM api_key k
     JOIN aplikasi_klien a ON a.id = k.id_aplikasi
     WHERE k.key_hash = $1
     LIMIT 1`,
    [hashApiKey(rawKey)]
  );

  if (res.rows.length === 0) {
    return {
      ok: false,
      status: 401,
      code: 'invalid_api_key',
      message: 'API key tidak valid.',
    };
  }

  const row = res.rows[0];

  if (row.dicabut_pada) {
    return {
      ok: false,
      status: 401,
      code: 'api_key_revoked',
      message: 'API key sudah dicabut.',
      appId: row.app_id,
      apiKeyId: row.api_key_id,
    };
  }

  if (row.kedaluwarsa) {
    return {
      ok: false,
      status: 401,
      code: 'api_key_expired',
      message: 'API key sudah kedaluwarsa.',
      appId: row.app_id,
      apiKeyId: row.api_key_id,
    };
  }

  if (row.status_aplikasi !== 'aktif') {
    return {
      ok: false,
      status: 403,
      code: 'app_inactive',
      message: 'Aplikasi klien sedang nonaktif.',
      appId: row.app_id,
      apiKeyId: row.api_key_id,
    };
  }

  const allowedIps = splitList(row.ip_diizinkan);
  if (allowedIps.length > 0 && !allowedIps.includes('*')) {
    const clientIp = getRequestIp(request);
    if (!allowedIps.includes(clientIp)) {
      return {
        ok: false,
        status: 403,
        code: 'ip_not_allowed',
        message: 'Alamat IP pemanggil tidak diizinkan untuk API key ini.',
        appId: row.app_id,
        apiKeyId: row.api_key_id,
      };
    }
  }

  let divisionIds: number[] = [];
  if (!row.semua_divisi) {
    const divisionRes = await query<{ id_divisi: number }>(
      `SELECT id_divisi
       FROM aplikasi_divisi
       WHERE id_aplikasi = $1
       ORDER BY id_divisi`,
      [row.app_id]
    );
    divisionIds = divisionRes.rows.map((division) => division.id_divisi);

    if (divisionIds.length === 0) {
      return {
        ok: false,
        status: 403,
        code: 'division_not_assigned',
        message: 'Aplikasi belum diberi akses ke divisi mana pun.',
        appId: row.app_id,
        apiKeyId: row.api_key_id,
      };
    }
  }

  // Catat pemakaian terakhir tanpa menggagalkan permintaan bila update gagal.
  await query(
    `UPDATE api_key SET terakhir_dipakai = CURRENT_TIMESTAMP WHERE id = $1`,
    [row.api_key_id]
  ).catch(() => {});

  return {
    ok: true,
    client: {
      apiKeyId: row.api_key_id,
      apiKeyPrefix: row.api_key_prefix,
      appId: row.app_id,
      appName: row.nama_aplikasi,
      permissions: splitList(row.izin),
      allDivisions: row.semua_divisi,
      divisionIds,
      readLimitPerMinute: row.batas_baca_per_menit,
      ipAllowed: row.ip_diizinkan,
    },
  };
}

async function isRateLimited(client: ApiClient): Promise<boolean> {
  const limit = client.readLimitPerMinute;
  if (!Number.isFinite(limit) || limit <= 0) return false;

  const res = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM log_akses_api
     WHERE id_aplikasi = $1
       AND metode IN ('GET', 'HEAD')
       AND waktu > CURRENT_TIMESTAMP - INTERVAL '1 minute'`,
    [client.appId]
  );

  return (res.rows[0]?.total ?? 0) >= limit;
}

export async function logApiAccess(entry: {
  appId: number | null;
  apiKeyId: number | null;
  method: string;
  endpoint: string;
  status: number;
  ip: string;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO log_akses_api
         (id_aplikasi, id_api_key, metode, endpoint, kode_status, ip)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        entry.appId,
        entry.apiKeyId,
        entry.method.slice(0, 7),
        entry.endpoint.slice(0, 255),
        entry.status,
        entry.ip.slice(0, 45),
      ]
    );
  } catch (error) {
    console.error('Gagal mencatat log akses API:', error);
  }
}

function withCors(
  request: NextRequest,
  response: Response
): Response {
  for (const [name, value] of Object.entries(getCorsHeaders(request))) {
    response.headers.set(name, value);
  }
  return response;
}

/**
 * Membungkus Route Handler API publik: autentikasi API key, izin, rate limit,
 * log akses, CORS, dan penanganan error.
 */
export async function withApiAuth(
  request: NextRequest,
  options: { permission: ApiPermission },
  handler: (client: ApiClient) => Promise<Response>
): Promise<Response> {
  const ip = getRequestIp(request);
  const endpoint = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  const method = request.method;

  const auth = await authenticateApiKey(request);

  if (!auth.ok) {
    await logApiAccess({
      appId: auth.appId ?? null,
      apiKeyId: auth.apiKeyId ?? null,
      method,
      endpoint,
      status: auth.status,
      ip,
    });

    return apiError(
      request,
      auth.status,
      auth.code,
      auth.message,
      auth.retryAfter ? { 'Retry-After': String(auth.retryAfter) } : undefined
    );
  }

  const client = auth.client;

  if (!client.permissions.includes(options.permission)) {
    await logApiAccess({
      appId: client.appId,
      apiKeyId: client.apiKeyId,
      method,
      endpoint,
      status: 403,
      ip,
    });

    return apiError(
      request,
      403,
      'forbidden',
      `API key tidak memiliki izin ${options.permission}.`
    );
  }

  if (await isRateLimited(client)) {
    await logApiAccess({
      appId: client.appId,
      apiKeyId: client.apiKeyId,
      method,
      endpoint,
      status: 429,
      ip,
    });

    return apiError(
      request,
      429,
      'rate_limited',
      'Batas permintaan per menit terlampaui. Coba lagi sebentar.',
      { 'Retry-After': '60' }
    );
  }

  try {
    const response = await handler(client);

    await logApiAccess({
      appId: client.appId,
      apiKeyId: client.apiKeyId,
      method,
      endpoint,
      status: response.status,
      ip,
    });

    return withCors(request, response);
  } catch (error) {
    console.error('Error pada API publik:', error);

    await logApiAccess({
      appId: client.appId,
      apiKeyId: client.apiKeyId,
      method,
      endpoint,
      status: 500,
      ip,
    });

    return apiError(
      request,
      500,
      'internal_error',
      'Terjadi kesalahan pada server.'
    );
  }
}
