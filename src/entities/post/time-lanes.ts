/**
 * 방 화면 시간 띠의 배치 계산(2026-10-27 설계 ②).
 * - 사진이 있는 구간은 30분 = 사진 한 변.
 * - 사진 한 장은 그 시각부터 30분을 차지하고, 모든 띠의 자리를 합친 구간 사이가
 *   1시간 넘게 비면 접힌 줄 하나로 바꾼다.
 * - 같은 띠에서 겹치면 아래로 민다. 순서는 정확, 간격은 대략(각인 시각은 늘 정확).
 */
export const LANE_GAP = 4
export const FOLD_HEIGHT = 24
const SLOT_MIN = 30
const FOLD_AFTER_MIN = 60

export type LanePost = { id: string; at: string }
export type LaneItem = { postId: string; lane: number; y: number }
export type LaneMark =
  | { kind: 'tick'; y: number; label: string }
  | { kind: 'fold'; y: number; from: string; to: string }
export type LanesLayout = { height: number; items: LaneItem[]; marks: LaneMark[]; nowY: number | null }

const minuteOf = (d: Date) => d.getHours() * 60 + d.getMinutes()
const hhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

type Entry = { id: string; lane: number; min: number }
type Window = { start: number; end: number; entries: Entry[] }

export function timeLanesLayout(input: {
  lanes: LanePost[][]
  photo: number
  now: Date | null
}): LanesLayout {
  const { photo } = input
  const scale = photo / SLOT_MIN
  const entries: Entry[] = input.lanes
    .flatMap((posts, lane) => posts.map((p) => ({ id: p.id, lane, min: minuteOf(new Date(p.at)) })))
    .sort((a, b) => a.min - b.min)
  if (entries.length === 0) return { height: 0, items: [], marks: [], nowY: null }

  const windows: Window[] = []
  for (const e of entries) {
    const last = windows[windows.length - 1]
    if (last && e.min - last.end <= FOLD_AFTER_MIN) {
      last.entries.push(e)
      last.end = Math.max(last.end, e.min + SLOT_MIN)
    } else {
      windows.push({ start: e.min, end: e.min + SLOT_MIN, entries: [e] })
    }
  }

  const items: LaneItem[] = []
  const marks: LaneMark[] = []
  const laneBottom = new Map<number, number>()
  const tops: number[] = []
  let top = 0
  let bottom = 0

  windows.forEach((w, wi) => {
    if (wi > 0) {
      const foldY = bottom + LANE_GAP
      marks.push({ kind: 'fold', y: foldY, from: hhmm(windows[wi - 1].end), to: hhmm(w.start) })
      top = foldY + FOLD_HEIGHT + LANE_GAP
    }
    tops.push(top)
    let windowBottom = top + (w.end - w.start) * scale
    for (const e of w.entries) {
      const base = top + (e.min - w.start) * scale
      const prev = laneBottom.get(e.lane)
      const y = prev === undefined ? base : Math.max(base, prev + LANE_GAP)
      items.push({ postId: e.id, lane: e.lane, y })
      laneBottom.set(e.lane, y + photo)
      windowBottom = Math.max(windowBottom, y + photo)
    }
    // 정시 눈금. 하루는 자정에서 끝난다 — 23:40 사진의 30분 자리가 24:10까지여도 24:00은 없다.
    for (let h = Math.floor(w.start / 60) + 1; h * 60 <= w.end && h < 24; h++) {
      marks.push({ kind: 'tick', y: top + (h * 60 - w.start) * scale, label: hhmm(h * 60) })
    }
    bottom = windowBottom
  })

  let nowY: number | null = null
  if (input.now) {
    const n = minuteOf(input.now)
    const last = windows[windows.length - 1]
    const inside = windows.findIndex((w) => n >= w.start && n <= w.end)
    if (inside >= 0) {
      nowY = tops[inside] + (n - windows[inside].start) * scale
    } else if (n > last.end) {
      if (n - last.end > FOLD_AFTER_MIN) {
        const foldY = bottom + LANE_GAP
        marks.push({ kind: 'fold', y: foldY, from: hhmm(last.end), to: hhmm(n) })
        nowY = foldY + FOLD_HEIGHT + LANE_GAP
      } else {
        nowY = tops[tops.length - 1] + (n - last.start) * scale
      }
    } else if (n < windows[0].start) {
      nowY = 0
    } else {
      const fold = marks.find(
        (m): m is Extract<LaneMark, { kind: 'fold' }> => m.kind === 'fold' && hhmm(n) >= m.from && hhmm(n) <= m.to,
      )
      nowY = fold ? fold.y + FOLD_HEIGHT / 2 : null
    }
  }

  return { height: Math.max(bottom, (nowY ?? 0) + 2), items, marks, nowY }
}

/** 띠 순서 — 나를 맨 앞으로, 나머지는 받은 순서(멤버 조회가 이미 들어온 순). */
export function laneMembers<M extends { user_id: string }>(members: M[], me: string): M[] {
  return [...members.filter((m) => m.user_id === me), ...members.filter((m) => m.user_id !== me)]
}

/** 그 사람의 그날 기록, 시각순 — 띠와 상세 캐러셀이 같이 쓴다. */
export function postsByMember<P extends { user_id: string; recorded_at: string }>(posts: P[], userId: string): P[] {
  return posts.filter((p) => p.user_id === userId).sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
}

/**
 * 한 번에 올린 장 — 같은 사람이 앞 장을 올리고 60초 안에 또 올린 기록끼리 한 묶음(2026-11-19).
 * 시간 띠는 묶음을 한 칸(겹친 카드 + 장 수)으로 보여 준다. 올리기 간격은 서버가 게시 알림을 한 번만
 * 보내는 기준(웹 20261118000000_post_push_burst)과 같다 — 방 화면이 그룹별이라 같은 방 조건은
 * 호출부가 이미 맞춘다. 한 사람의 기록만 넘긴다.
 *
 * 함께 올렸어도 먹은 시각이 앞 장과 30분(사진 한 칸) 넘게 떨어지면 따로 놓는다(2026-12-09).
 * 앨범에서 하루치를 몰아 올리면 점심과 저녁이 점심 자리 한 칸에 겹쳐 저녁이 안 보였다.
 */
export const BURST_GAP_MS = 60_000
export const BURST_EAT_GAP_MS = SLOT_MIN * 60_000

/** 묶음마다 먹은 시각순. 띠의 자리·각인 시각은 묶음의 첫 장(가장 이른 시각). 묶음끼리도 첫 장 시각순. */
export function uploadBursts<P extends { created_at: string; recorded_at: string }>(posts: P[]): P[][] {
  const byUpload = [...posts].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
  const uploads: P[][] = []
  let lastAt = Number.NEGATIVE_INFINITY
  for (const p of byUpload) {
    const t = Date.parse(p.created_at)
    if (uploads.length > 0 && t - lastAt <= BURST_GAP_MS) uploads[uploads.length - 1].push(p)
    else uploads.push([p])
    lastAt = t
  }
  const byTime = (a: P, b: P) => a.recorded_at.localeCompare(b.recorded_at)
  const bursts: P[][] = []
  for (const upload of uploads) {
    let eatenAt = Number.NEGATIVE_INFINITY
    for (const p of upload.sort(byTime)) {
      const t = Date.parse(p.recorded_at)
      if (t - eatenAt <= BURST_EAT_GAP_MS) bursts[bursts.length - 1].push(p)
      else bursts.push([p])
      eatenAt = t
    }
  }
  return bursts.sort((a, b) => byTime(a[0], b[0]))
}
