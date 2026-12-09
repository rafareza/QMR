/** Konfigurasi sesi web yang aman dipakai baik di server maupun di proxy. */
export const SESSION_COOKIE_NAME = 'qmr_session';

/** Batas idle default: 30 menit (FR-03). */
const DEFAULT_IDLE_TIMEOUT_MINUTES = 30;
const MAX_IDLE_TIMEOUT_MINUTES = 8 * 60;

/**
 * Lama tidak aktif sebelum sesi dinyatakan habis, dalam menit.
 * Bisa diatur lewat environment variable SESSION_IDLE_MINUTES.
 */
export function getIdleTimeoutMinutes(): number {
  const raw = process.env.SESSION_IDLE_MINUTES;
  const parsed = Number.parseInt(raw ?? '', 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_IDLE_TIMEOUT_MINUTES;
  }

  return Math.min(parsed, MAX_IDLE_TIMEOUT_MINUTES);
}

/** Nilai Max-Age cookie yang mengikuti batas idle sesi. */
export function getIdleTimeoutSeconds(): number {
  return getIdleTimeoutMinutes() * 60;
}
