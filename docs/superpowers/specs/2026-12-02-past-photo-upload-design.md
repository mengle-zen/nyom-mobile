# 지난 사진 올리기 (최근 7일)

2026-12-02. 「과거 사진도 올릴 수 있었으면」 요청. 세 안(기간 제한 없음 · 최근 7일 · 오늘 방에 「n일에 찍음」 표시) 중
**최근 7일을 찍은 날로**를 골랐다. 지금까지의 now-only 원칙(웹 `docs/superpowers/specs/2026-07-01-meal-recorded-at-design.md`)을
이 범위만큼 푼다.

## 규칙

- 앨범에서 고른 사진의 EXIF 촬영 시각이 **오늘 포함 7일 전 0시 이후**면 그 시각이 먹은 시각(`recorded_at`)이 되고,
  그날 기록으로 올라간다. 더 오래됐거나 EXIF가 없으면 지금처럼 지금 시각(`captured-at.ts`, `BACKFILL_DAYS`).
- 날짜를 손으로 고르는 칸은 없다. 시:분만 고치고, 상한은 오늘이면 지금, 지난 날이면 23:59(`maxTimeForRecordedDay`).
  지난 사진이면 시각 칸 이름이 「어제 먹은 시각」·「11월 28일 (금) 먹은 시각」이 된다.
- 올린 뒤에는 올린 사진 중 가장 최근 날의 방으로 간다.
- **지난 날짜 기록은 친구에게 게시 알림을 보내지 않는다.** 지난 끼니라 급하지 않고, 몰아 올리면 알림이 쏟아진다.
  사후 공유(「기록을 공유했어요」)는 그대로 보낸다.

## 하루를 나누는 기준: `created_at` → `recorded_at`

지금까지 방·달력·프로필은 올린 날(`created_at`)로 하루를 나눴다. now-only라 먹은 날과 언제나 같았기 때문이다.
지난 사진은 둘이 달라지므로 모바일의 날짜 조회를 모두 먹은 날로 바꿨다. 옛 기록은 두 값이 같은 날이라 움직이지 않는다.

| 곳 | 파일 |
|---|---|
| 방 화면 하루치 | `entities/post/model.ts` `fetchBoardPosts` (정렬은 올린 순서 그대로 — 묶음 보기가 본다) |
| 방 달력 점 | `fetchGroupRecordedDays` |
| 내 달력 점·하루 타임라인 | `fetchMyRecordedDays`, `fetchMyDayPosts` |
| 그룹 카드 「오늘 n명」 | `entities/group/model.ts` `fetchGroupStats` |
| 프로필 그리드 페이지 순서 | `features/profile/api.ts` (먹은 시각 내림차순) |
| 알림함·채팅 인용에서 그날 방으로 | `features/inbox/api.ts` `postRecordedAt`, `widgets/room-chat` |

서버의 알림 딥링크는 이미 먹은 날(`coalesce(recorded_at, created_at)`)을 썼다.
웹은 유지보수만 하므로 맞추지 않는다 — 웹 방 화면에는 지난 사진이 올린 날에 보인다.

## 서버 (웹 저장소 `20261202000000_past_photo_upload.sql`)

- `check_post_recorded_at` (before insert): 미래(5분 여유) → `RECORDED_AT_FUTURE`, 한국 날짜로 7일 전보다 이전 →
  `RECORDED_AT_TOO_OLD`. 같은 batch가 이미 있는 사후 그룹 추가와 서버 작업(`auth.uid()` 없음)은 건너뛴다.
  앱은 `RECORDED_AT_TOO_OLD`를 「일주일보다 오래된 사진은 그날로 올릴 수 없어요」로 알린다(밤새 둔 초안).
- `notify_group_on_post`: 지난 날짜 새 기록은 알리지 않는다. 연달아 올리기 60초 규칙도 알림을 보낸(오늘 날짜) 기록만 센다 —
  어제 사진 뒤에 오늘 사진을 이어 올리면 오늘 사진 알림은 간다.
- 인덱스 `posts (group_id, recorded_at)`, `posts (user_id, recorded_at desc)`.
- 검증 `supabase/tests/past_photo_upload.sql`. 되돌리기 SQL은 마이그레이션 머리 주석.

## 범위 밖

- 날짜를 직접 고르기, 7일보다 오래된 사진.
- 올린 뒤 날짜 바꾸기 — `update_post_batch`의 날짜 고정(`RECORDED_AT_DATE_CHANGED`)은 그대로다.
- 웹 방 화면의 하루 기준.
