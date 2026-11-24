# 백엔드 API 연결 현황

`movia-server`의 컨트롤러·서비스·응답 변환 코드를 기준으로 HTTP 클라이언트를 준비했습니다.
실행 중인 앱의 `src/services/api.ts`는 기존 로컬 목업을 사용합니다. 실제 API 주소·인증 정책과
미디어 연결이 확정되기 전에는 목업 ID와 서버 ID를 섞지 않습니다.

- `src/services/apiClient/index.ts`: `createApiClient()`에서 도메인별 API 조립
- `src/services/apiClient/`: auth·frames·posts·creators·feeds·users·search별 요청 함수
- `src/services/http.ts`: 공통 JSON 요청, Bearer 토큰 주입, 응답·오류·취소·커서 처리
- `src/types/frame.ts`, `post.ts`, `creator.ts`, `user.ts`, `auth.ts`, `feed.ts`, `song.ts`, `search.ts`: 도메인별 계약
- `src/types/http.ts`: `CursorQuery`, `CursorPage`, `ResponseEnvelope` 공통 통신 타입
- `src/types/api.ts`: 기존 화면이 사용하는 목업 계약. 서버 계약과 구분합니다.

도메인 타입은 `Frame`, `Post`, `Creator`, `MyProfile`, `AuthSession`처럼 역할을 나타내는 이름을
사용합니다. 기존 화면용 `src/types/index.ts`의 `Creator`와는 import 경로로 구분하며 같은 타입으로
취급하지 않습니다. 팩토리는 공통 HTTP 클라이언트를 한 번 만들고 각 도메인 API에 전달합니다.

## HTTP 규약

클라이언트를 만들 때 `/api/v1`을 포함한 `baseUrl`과 선택적으로 `getAccessToken`을 전달합니다.
`baseUrl`은 HTTPS만 허용하며 HTTP 주소는 클라이언트 생성 시 거절합니다. 개발용 HTTP 예외는 현재 제공하지 않습니다.
리디렉션은 자동 추적하지 않고 각 `Location`을 확인한 뒤 HTTPS인 경우에만 최대 20번 이어갑니다.
다른 origin으로 이동하면 Authorization 헤더를 제거하며, 301·302의 POST와 303은 GET으로 바꿔 본문을 제거합니다.
브라우저의 `opaqueredirect` 등 목적지를 확인할 수 없는 응답은 `NETWORK` 오류로 중단합니다.
브라우저 연동 시에는 리디렉션 없는 최종 API 주소를 사용해야 합니다.
실제 배포 주소를 기본값으로 가정하지 않습니다. 토큰은 매 요청마다 읽으며, 로그인 응답의 저장·자동
게스트 로그인·토큰 갱신·자동 재시도는 수행하지 않습니다. 인증 필수 함수는 토큰이 없으면 요청 전에
`UNAUTHORIZED` 오류를 반환합니다.

성공 응답은 `{data, meta?}`, 오류 응답은 `{error: {code, message}}`입니다.
일반 조회 함수는 `data`를 반환하고, 커서 목록은 `{items, nextCursor}`로 변환합니다.
커서는 서버 값을 그대로 재사용하며 전체 개수 `total`을 만들지 않습니다. `limit`은 1~50입니다.
요청의 `AbortSignal`을 fetch에 전달하고, 취소 후 도착한 응답도 반영하지 않습니다.

| HTTP 상태                            | 프론트 오류 코드    |
| ------------------------------------ | ------------------- |
| 400, 422                             | `VALIDATION`        |
| 401                                  | `UNAUTHORIZED`      |
| 403                                  | `FORBIDDEN`         |
| 404                                  | `NOT_FOUND`         |
| 409                                  | `CONFLICT`          |
| 413                                  | `PAYLOAD_TOO_LARGE` |
| 429                                  | `RATE_LIMITED`      |
| 그 외 실패·네트워크 실패·잘못된 응답 | `NETWORK`           |
| 요청 취소                            | `ABORTED`           |

HTTP 오류에는 `ApiError.details`에 원래 상태, 서버 오류 코드와 `Retry-After`를 보존합니다.
예를 들어 멱등 키 재사용 오류인 HTTP 422는 `VALIDATION`으로 분류하되
`details.serverCode`의 `IDEMPOTENCY_KEY_REUSED`로 원인을 구분할 수 있습니다.

## 준비된 함수

아래 경로는 `baseUrl` 뒤에 붙습니다. 이 함수들의 추가가 화면의 실서버 전환을 의미하지는 않습니다.

| 경로                         | 함수                 | 비고                                       |
| ---------------------------- | -------------------- | ------------------------------------------ |
| `POST /auth/google`          | `loginGoogle`        | `{idToken}` 전달, JWT 응답 반환            |
| `POST /auth/guest`           | `loginGuest`         | 명시적으로 호출할 때만 계정 생성           |
| `GET /me`                    | `getMe`              | 인증 필수                                  |
| `GET /frames`                | `listFrames`         | cursor·limit·creator(handle)·tag           |
| `GET /frames/:id`            | `getFrame`           | Frame ID                                   |
| `GET /creators`              | `listCreators`       | 커서 목록                                  |
| `GET /creators/:handle`      | `getCreator`         | userId·isFollowing·프레임 포함             |
| `GET /posts/:id`             | `getPost`            | Post ID                                    |
| `GET /feeds/home`            | `getHome`            | 알림 수·추천·팔로잉 피드                   |
| `GET /feeds/recommended`     | `listRecommended`    | Post 커서 목록                             |
| `GET /feeds/following`       | `listFollowing`      | 인증 필수, Post 커서 목록                  |
| `GET /feeds/hot`             | `listHot`            | period: 24h·7d·30d, Post+hotScore          |
| `GET /feeds/trending-frames` | `listTrendingFrames` | period: 24h·7d·30d, Frame+recentPosts      |
| `GET /me/posts`              | `listMyPosts`        | 인증 필수                                  |
| `GET /me/saves`              | `listSavedPosts`     | 인증 필수, 저장한 Post                     |
| `GET /search`                | `search`             | q·type(all/creators/frames/posts)          |
| `POST /posts`                | `createPost`         | 인증 필수, 업로드 완료 후 사용할 요청 함수 |

서버 목록 조회에는 국가·난이도·장르 조건을 보내지 않습니다. 이 세 탐색 필터는 화면과 목업 조회
계약에서도 제거했습니다. 프로필의 국가·언어 선호 설정은 별도 기능입니다.

## Frame·Post·사용자 구분

- **Frame**은 크리에이터가 제공하는 촬영 소재입니다. `alphaVideoUrl`, `thumbnailUrl`, `layout`,
  `durationMs`, `tags`, `song` 등을 사용하며, 기존 목업의 `Challenge`와 같은 계약이 아닙니다.
- **Post**는 Frame으로 만든 사용자 게시물입니다. `videoUrl`, `visibility`, 집계와 내 좋아요·저장 상태를
  가집니다. 게시물 승인 심사·보상 필드는 없습니다.
- **Creator ID**와 **User ID**는 구분합니다. 팔로우에는 User ID가 필요하며, 크리에이터 목록·상세의
  `userId`를 사용할 수 있습니다. Frame 안의 creator 요약에는 userId가 없습니다.
- 서버의 좋아요·저장은 Post 기준입니다. 목업의 챌린지 좋아요·북마크를 Post ID로 보내지 않습니다.
- 서버 공개 범위는 `PUBLIC`, `FOLLOWERS`, `PRIVATE`입니다. 기존 로컬 초안의 소문자 값과 구분합니다.

## 영상과 게시 요청

백엔드의 `alphaVideoUrl`은 **위쪽 RGB·아래쪽 알파 마스크를 한 MP4에 담은 stacked-alpha 형식**입니다.
현재 촬영기는 일반 영상 또는 네이티브 알파 영상을 그리므로 이 URL을 기존 `StudioFrame.videoUrl`에
직접 대입하지 않습니다. 마스크 합성·layout 반영은 후속 작업이며, 댄서 전체에 추가 반투명을 적용하지 않습니다.
현재 목업의 자동 프레임 영상·스텝 데모와 로컬 합성은 계속 사용할 수 있습니다.

서버 게시 요청은 `{frameId, title, videoKey, caption?, thumbnailKey?, durationMs?, visibility?}`입니다.
`createPost`에는 8~128자의 영문·숫자·`_`·`-`·`:`·`.`로 구성한 멱등 키를 별도로 전달합니다.
서버는 같은 키·같은 요청을 24시간 재사용하고, 같은 키에 다른 본문을 보내면 HTTP 422를 반환합니다.
재시도 시 업로드 키와 게시 요청 본문도 유지해야 합니다.

실제 업로드 연결은 보류합니다. 서버에는 presign → 스토리지 전송 → complete → Post 생성 흐름이
있지만 파일 정책·변환·CDN/CORS와 렌더 결과의 게시 방법을 확정해야 합니다. 현재 `createPost`는
요청 함수만 제공하며 파일 업로드나 화면 제출 흐름을 대체하지 않습니다.

## 현재 목업과 데이터 보존

목업은 Blob의 크기·MIME을 확인하고 메타데이터를 이 브라우저에 보관합니다. 서버에는 전송하지 않습니다.
완료 기록은 `published`로 보관하고, 심사·반려·승인 보상 지급은 수행하지 않습니다. 이전 저장 데이터의
`pending_review`·`approved`·`rejected` 기록도 목록에서 유지하되 현재의 게시 완료 표시로 읽습니다.
기존 영상·초안·멱등 키는 유지하고, 옛 보상·반려 사유는 현재 기록에 노출하지 않습니다.
마일리지는 미지원이며 기존 데모 잔액을 표시하거나 지급하지 않습니다.

로컬 원본·프레임 영상·합성본은 IndexedDB에서 유지합니다. 이미 제출한 원본을 다시 편집하면
새 초안 ID와 멱등 키로 시작합니다. 로컬 합성·복원·저장 규칙은 [서비스 규칙](service-rules.md)을 참고하세요.

## 후속 확인 사항

1. API·CDN 주소, HTTPS/CORS, 테스트 계정과 실제 프레임 샘플
2. Google Client ID, 게스트 허용 범위, 토큰 저장·만료·재로그인 정책
3. stacked-alpha 합성 및 프레임 layout, iTunes 음원 사용·재생·영상 포함 정책
4. 업로드 제한·코덱·인코딩, EDL 렌더 입출력 키와 Post 생성 연결
5. Post 좋아요·저장에 맞춘 화면 구조 또는 별도 Frame 북마크 지원

서버의 EDL 입력 경로와 업로드 키, 렌더 출력과 Post 업로드 완료 검증 사이에 차이가 있어
자동으로 이어 붙이지 않습니다. 실제 연동 시 백엔드와 함께 맞춥니다.

## 개발용 목업 오류 시나리오

| URL                  | 동작                                       |
| -------------------- | ------------------------------------------ |
| `?mock=slow`         | 기본 1,500ms 지연                          |
| `?mock=error`        | 모든 호출에 `NETWORK`                      |
| `?mock=empty`        | 챌린지 목록 0개                            |
| `?mock=expired`      | 공개 조회 허용, 사용자 요청 `UNAUTHORIZED` |
| `?mock=upload-error` | 제출만 실패, 조회·초안 작업 가능           |
| `?latency=2000`      | 지정한 지연, URL 값 최대 30,000ms          |

`configureMock()`가 URL보다 우선하며 `resetMock()`는 오류 설정만 초기화합니다.
정상 목업은 기본 지연 0ms의 비동기 응답입니다.
