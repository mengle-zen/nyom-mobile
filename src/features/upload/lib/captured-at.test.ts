import { describe, expect, it } from 'vitest'
import { capturedAtFromExif, isWithinBackfill } from './captured-at'

const NOW = new Date(2026, 11, 2, 20, 0)
const exif = (s: string) => ({ DateTimeOriginal: s })

describe('capturedAtFromExif', () => {
  it('오늘 찍은 사진은 찍은 시각', () => {
    expect(capturedAtFromExif(exif('2026:12:02 12:30:00'), NOW)).toEqual(new Date(2026, 11, 2, 12, 30))
  })
  it('일주일 안의 지난 사진도 찍은 시각 — 그날 기록이 된다', () => {
    expect(capturedAtFromExif(exif('2026:12:01 19:10:00'), NOW)).toEqual(new Date(2026, 11, 1, 19, 10))
    expect(capturedAtFromExif(exif('2026:11:25 08:00:00'), NOW)).toEqual(new Date(2026, 10, 25, 8, 0))
  })
  it('8일 전보다 오래됐거나 미래면 지금', () => {
    expect(capturedAtFromExif(exif('2026:11:24 23:59:00'), NOW)).toBe(NOW)
    expect(capturedAtFromExif(exif('2026:12:02 21:00:00'), NOW)).toBe(NOW)
  })
  it('DateTimeOriginal이 없으면 DateTime을 쓴다', () => {
    expect(capturedAtFromExif({ DateTime: '2026:12:02 11:00:00' }, NOW)).toEqual(new Date(2026, 11, 2, 11, 0))
  })
  it('EXIF가 없거나 형식이 틀리면 지금', () => {
    expect(capturedAtFromExif(null, NOW)).toBe(NOW)
    expect(capturedAtFromExif({ DateTimeOriginal: 'yesterday' }, NOW)).toBe(NOW)
  })
})

describe('isWithinBackfill', () => {
  it('7일 전 0시까지 된다', () => {
    expect(isWithinBackfill(new Date(2026, 10, 25, 0, 0), NOW)).toBe(true)
    expect(isWithinBackfill(new Date(2026, 10, 24, 23, 59), NOW)).toBe(false)
  })
})
