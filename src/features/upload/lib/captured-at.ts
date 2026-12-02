import { offsetFromDate } from '@/entities/post/date-range'

/**
 * 며칠 전 사진까지 찍은 날로 올릴 수 있나 — 오늘이 0, 7이면 일주일 전 같은 요일까지.
 * 서버(nyom `20261202000000_past_photo_upload`)도 한국 날짜로 같은 범위를 검사한다.
 */
export const BACKFILL_DAYS = 7

/** 찍은 날로 올릴 수 있는 시각인가 — 미래가 아니고 BACKFILL_DAYS일 안. */
export function isWithinBackfill(date: Date, now: Date): boolean {
  if (date.getTime() > now.getTime()) return false
  return offsetFromDate(date, now) <= BACKFILL_DAYS
}

/**
 * 먹은 시각 = 사진을 찍은 시각. 업로드 때는 묻지 않고, 틀렸으면 기록 편집에서 고친다.
 *
 * 카메라로 찍었으면 찍은 순간(호출부가 `now`를 넘긴다). 갤러리에서 고른 사진은 EXIF의
 * 촬영 시각을 쓴다 — 최근 7일 안이면 그날 기록으로 올라간다(2026-12-02, 그 전에는 오늘만).
 * 더 오래됐거나 EXIF가 없는 사진(스크린샷·메신저로 받은 사진)은 지금 시각으로 둔다.
 */
export function capturedAtFromExif(
  exif: Record<string, unknown> | null | undefined,
  now: Date,
): Date {
  const raw = exif?.DateTimeOriginal ?? exif?.DateTimeDigitized ?? exif?.DateTime
  if (typeof raw !== 'string') return now

  // EXIF 형식: 'YYYY:MM:DD HH:MM:SS' (기기 로컬 시각, 시간대 없음)
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(raw)
  if (!m) return now
  const [, y, mo, d, h, mi, s] = m.map(Number)
  const shot = new Date(y, mo - 1, d, h, mi, s)
  if (Number.isNaN(shot.getTime())) return now

  return isWithinBackfill(shot, now) ? shot : now
}
