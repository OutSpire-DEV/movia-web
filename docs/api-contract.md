# 백엔드 API 연결 현황

`movia-server`의 `784fe52` 리비전(2026.11.28 확인)의 컨트롤러·서비스·응답 변환 코드를 기준으로
HTTP 클라이언트를 갱신했습니다. OpenAPI에 응답 스키마나 DTO 속성이 생략된 부분은 서버 소스로 확인했습니다.
로그인 화면의 **게스트로 시작**은 서버 계정을 생성하고 홈으로 이동합니다. Google 웹 클라이언트 ID를 구성하면 Google 로그인과 MY 설정의 게스트 계정 연결도 사용할 수 있습니다.

서버 화면은 `src/pages/server/`에 있습니다. 피드·댓글·좋아요·저장·신고·알림은 실제 Post 및 사용자 ID를 사용합니다. 탐색과 촬영은 Frame ID를 전달합니다. 크리에이터 스튜디오는 신청 상태, 원본 업로드, 배경 제거 진행률, READY 프레임 공개와 음원 등록을 연결합니다. MY 보관함의 편집 프로젝트에서는 편집 원본 업로드, 단일 클립의 시작·종료 구간 변경, 버전 기반 저장, 렌더 진행률 조회와 완성본 비공개 게시를 지원합니다.

- `src/services/apiClient/index.ts`: `createApiClient()`에서 HTTP 클라이언트와 요청·업로드·촬영 제출 함수 조립
- `src/services/apiClient/endpoints.ts`: auth·frames·posts·creators·feeds·users·search·notifications·edits·composites JSON 요청
- `src/services/apiClient/uploads.ts`: 단일·멀티파트 업로드와 서명 URL의 바이너리 전송
- `src/services/apiClient/cameraSubmission.ts`: 원본 업로드·서버 합성 대기·게시와 재개 체크포인트
- `src/services/http.ts`: 공통 JSON 요청, Bearer 토큰 주입, 응답·오류·취소·커서 처리
- `src/types/catalog.ts`: 프레임·크리에이터·음원·영상·피드·검색 계약
- `src/types/user.ts`: 계정·인증·알림 계약
- `src/types/media.ts`: 업로드·편집·합성·렌더·촬영 제출 계약
- `src/types/http.ts`: `CursorQuery`, `CursorPage`, `ResponseEnvelope` 공통 통신 타입
- `src/types/api.ts`: 촬영·보관함·프로필 화면이 사용하는 모델.

도메인 타입은 `Frame`, `Post`, `Creator`, `MyProfile`, `AuthSession`처럼 역할을 나타내는 이름을
사용합니다. 팩토리는 공통 HTTP 클라이언트를 한 번 만들고 JSON 요청과 업로드에 전달합니다.

## 프로필과 언어 설정

프로필 저장은 `updateMyProfile(input, avatar?, options?)`으로도 호출할 수 있습니다.
사진을 지정하면 AVATAR presign → 원본 PUT → complete → 완료 응답의 key를 `avatarKey`로 PATCH /me에 전달합니다.
JPEG·PNG·WebP, 최대 5MiB만 허용하며 업로드가 실패하면 PATCH하지 않습니다.
`updateMe`는 nickname·bio·country·avatarKey 네 필드만 직렬화하며 언어 등 다른 속성은 전송하지 않습니다.
언어는 `movia.language.v1`에만 저장합니다. 화면용 `ViewerData` 역시 언어가 없는 계약이며,
이전 활동 캐시의 언어는 전용 로컬 키로 이관합니다. 로그인한 사용자의 변경은 서버 프로필에 반영합니다.

## 서버 주소 설정

환경변수 `VITE_API_BASE_URL`로 기본 주소를 덮어쓸 수 있습니다. 로컬 설정은 `.env.example`을
`.env.local`로 복사한 뒤 수정하며, 개발 서버를 다시 시작해야 반영됩니다. 배포 환경에서는 빌드 전에
같은 변수를 설정합니다. 변수가 없거나 비어 있으면 위 Render 주소를 사용합니다.

`VITE_API_BASE_URL`의 기본값은 `https://movia-api-90jb.onrender.com/api/v1`입니다. 로컬 API에는 `http://localhost:3000/api/v1`을 사용합니다.
`VITE_GOOGLE_CLIENT_ID`에는 API의 `GOOGLE_CLIENT_ID`와 같은 공개 웹 클라이언트 ID를 지정하고 Google 설정에 프런트 origin을 등록합니다.
로그인 응답과 Bearer 토큰은 탭의 `sessionStorage`에 보관합니다. API 주소별로 세션을 구분하고 401 또는 로그아웃 시 로그인 화면으로 돌아갑니다. 기기 초안은 백엔드 주소·사용자 ID별 IndexedDB에 저장합니다.

서버의 Render 배포 설정은 `https://movia-web.onrender.com`과 `http://localhost:5173`을 CORS에 허용합니다.
다른 프런트 주소를 사용하면 서버의 `CORS_ORIGINS`에도 등록해야 합니다. 스토리지 PUT은 별도의 버킷 CORS가 필요합니다.

## HTTP 규약

클라이언트를 만들 때 `/api/v1`을 포함한 `baseUrl`과 선택적으로 `getAccessToken`을 전달합니다.
원격 API에는 HTTPS를 사용하고 개발용 루프백 주소에는 HTTP도 허용합니다.
리디렉션은 자동 추적하지 않고 각 `Location`을 확인한 뒤 HTTPS인 경우에만 최대 20번 이어갑니다.
다른 origin으로 이동하면 Authorization 헤더를 제거하며, 301·302의 POST와 303은 GET으로 바꿔 본문을 제거합니다.
브라우저의 `opaqueredirect` 등 목적지를 확인할 수 없는 응답은 `NETWORK` 오류로 중단합니다.
브라우저 연동 시에는 리디렉션 없는 최종 API 주소를 사용해야 합니다.
세션 클라이언트는 매 요청마다 현재 토큰을 확인합니다. 게스트 계정은 로그인 버튼을 눌렀을 때 생성합니다.
서버의 기본 토큰 유효 기간은 7일이며 갱신 API가 없으므로 401 응답 뒤에는 다시 로그인해야 합니다.
인증 필수 함수는 토큰이 없으면 요청 전에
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

아래 경로는 `baseUrl` 뒤에 붙습니다. 게시물 반응·댓글·신고·팔로우 목록·크리에이터 신청·음원 API는 `apiClient/community.ts`에 있습니다.

| 경로                         | 함수                 | 비고                                                                   |
| ---------------------------- | -------------------- | ---------------------------------------------------------------------- |
| `POST /auth/google`          | `loginGoogle`        | ID 토큰 문자열 또는 `{idToken, guestToken?}` 전달, `linkedGuest?` 응답 |
| `POST /auth/guest`           | `loginGuest`         | 명시적으로 호출할 때만 계정 생성                                       |
| `GET /me`                    | `getMe`              | 인증 필수                                                              |
| `PATCH /me`                  | `updateMe`           | nickname·bio·country(ISO 두 글자, 예: IN)·avatarKey, 인증 필수         |
| `DELETE /me`                 | `deleteMe`           | `{deleted: true}`, MY 설정에서 확인 후 실행                            |
| `GET /frames`                | `listFrames`         | cursor·limit·creator(handle)·tag·maxDifficulty·maxDurationMs           |
| `GET /frames/:id`            | `getFrame`           | Frame ID                                                               |
| `GET /creators`              | `listCreators`       | 커서 목록                                                              |
| `GET /creators/:handle`      | `getCreator`         | userId·isFollowing·프레임 포함                                         |
| `GET /posts/:id`             | `getPost`            | Post ID                                                                |
| `GET /feeds/home`            | `getHome`            | 알림 수·추천·팔로잉 피드                                               |
| `GET /feeds/recommended`     | `listRecommended`    | Post 커서 목록                                                         |
| `GET /feeds/following`       | `listFollowing`      | 인증 필수, Post 커서 목록                                              |
| `GET /feeds/hot`             | `listHot`            | period: 24h·7d·30d, Post+hotScore                                      |
| `GET /feeds/trending-frames` | `listTrendingFrames` | period: 24h·7d·30d, Frame+recentPosts                                  |
| `GET /me/posts`              | `listMyPosts`        | 인증 필수                                                              |
| `GET /me/saves`              | `listSavedPosts`     | 인증 필수, 저장한 Post                                                 |
| `GET /search`                | `search`             | q·type(all/creators/frames/posts)                                      |
| `POST /posts`                | `createPost`         | 인증 필수, 업로드 완료 후 사용할 요청 함수                             |

이번 서버 변경에 맞춰 추가한 함수는 다음과 같습니다. 사용자 전용 요청은 모두 인증이 필요합니다.

| 경로                                    | 함수                          | 응답·용도                                                 |
| --------------------------------------- | ----------------------------- | --------------------------------------------------------- |
| `POST/DELETE /frames/:id/save`          | `saveFrame` / `unsaveFrame`   | `{frameId, savedByMe}`                                    |
| `GET /me/frame-saves`                   | `listSavedFrames`             | 최근 저장 순 커서 목록, `savedByMe: true`                 |
| `GET /frames/studio`                    | `listStudioFrames`            | 배열 응답, postCount와 job의 status·progress·lastError    |
| `POST /frames`                          | `createFrame`                 | 완료된 FRAME_SOURCE의 sourceKey를 지정하면 배경 제거 시작 |
| `PATCH /frames/:id`                     | `updateFrame`                 | version을 전달해 변경 충돌 확인 가능                      |
| `POST /frames/:id/publish`              | `publishFrame`                | READY 프레임 공개                                         |
| `POST/DELETE /users/:id/follow`         | `followUser` / `unfollowUser` | Creator ID 대신 `creator.userId` 전달                     |
| `GET /posts/:id/download`               | `getPostDownload`             | 내 게시물의 서명 URL과 expiresIn                          |
| `GET /notifications`                    | `listNotifications`           | 커서 목록, `COMPOSITE_DONE` 포함                          |
| `GET /notifications/unread-count`       | `getUnreadNotificationCount`  | `{count}`                                                 |
| `POST /notifications/read-all`          | `readAllNotifications`        | `{updated}`                                               |
| `POST /uploads/presign`                 | `presignUpload`               | uploadId·key·url·headers·expiresIn                        |
| `POST /uploads/:id/complete`            | `completeUpload`              | 업로드 확인 후 COMPLETED                                  |
| `POST /uploads/multipart`               | `createMultipartUpload`       | uploadId·key·partSize·partCount                           |
| `POST /uploads/multipart/:id/part-urls` | `getUploadPartUrls`           | `{partNumbers}`로 조각 URL 요청                           |
| `POST /uploads/multipart/:id/complete`  | `completeMultipartUpload`     | `{parts: [{partNumber, etag}]}`                           |
| `DELETE /uploads/multipart/:id`         | `abortMultipartUpload`        | 취소 결과                                                 |
| `POST /composites`                      | `createComposite`             | 202, 합성 작업 id·status·progress·createdAt               |
| `GET /composites/:id`                   | `getComposite`                | 진행률, DONE이면 videoKey·url                             |
| `POST /edits`                           | `createEdit`                  | 편집 id·version·createdAt                                 |
| `GET /edits`                            | `listEdits`                   | 최근 편집 최대 50개 배열                                  |
| `GET /edits/:id`                        | `getEdit`                     | EDL 포함 편집 데이터                                      |
| `PUT /edits/:id`                        | `updateEdit`                  | version 필수, 충돌 시 409                                 |
| `DELETE /edits/:id`                     | `deleteEdit`                  | 삭제 결과                                                 |
| `POST /edits/:id/renders`               | `createRender`                | 202, 렌더 작업 id·status·createdAt                        |
| `GET /renders/:id`                      | `getRender`                   | 진행률, DONE이면 videoKey·url                             |

`maxDifficulty`(1~3)와 `maxDurationMs`(1,000 이상 정수)는 백엔드 API의 선택 조건입니다.
국가·난이도·장르 필터는 제공하지 않습니다.

## Frame·Post·사용자 구분

- **Frame**은 크리에이터가 제공하는 촬영 소재입니다. `alphaVideoUrl`, `thumbnailUrl`, `layout`,
  `durationMs`, `tags`, `song`, nullable `difficulty`·`bpm`을 사용합니다. 상세는 로그인 시 `savedByMe`를 포함합니다.
- **Post**는 Frame으로 만든 사용자 게시물입니다. `videoUrl`, `visibility`, 집계와 내 좋아요·저장 상태를
  가집니다. 게시물 승인 심사·보상 필드는 없습니다.
- **Creator ID**와 **User ID**는 구분합니다. 팔로우에는 User ID가 필요하며, 크리에이터 목록·상세의
  `userId`를 사용할 수 있습니다. Frame과 Post 안의 creator 요약에도 이제 `userId`가 있습니다.
  검색 결과의 `creators` 요약에는 여전히 없으므로 handle로 크리에이터 상세를 조회해야 합니다.
- 서버의 좋아요·영상 저장은 Post 기준이고, 프레임 북마크는 Frame 기준입니다. 두 저장 목록과 ID를 섞지 않습니다.
- 서버 공개 범위는 `PUBLIC`, `FOLLOWERS`, `PRIVATE`입니다. 기존 로컬 초안의 소문자 값과 구분합니다.

## 영상과 게시 요청

백엔드의 `alphaVideoUrl`은 **위쪽 RGB·아래쪽 알파 마스크를 한 MP4에 담은 stacked-alpha 형식**입니다.
서버 프레임을 불러오면 위쪽 RGB 픽셀에 아래쪽 마스크의 밝기를 알파 값으로 적용합니다. 촬영 화면과 기기 내보내기에 프레임의 위치·크기·반전을 적용합니다. 게시용 OVERLAY는 서버 워커가 카메라 원본을 합성합니다.

서버 게시 요청은 `{frameId, title, videoKey, caption?, thumbnailKey?, durationMs?, visibility?}`입니다.
`createPost`에는 8~128자의 영문·숫자·`_`·`-`·`:`·`.`로 구성한 멱등 키를 별도로 전달합니다.
서버는 같은 키·같은 요청을 24시간 재사용하고, 같은 키에 다른 본문을 보내면 HTTP 422를 반환합니다.
재시도 시 업로드 키와 게시 요청 본문도 유지해야 합니다.

업로드 종류에는 `FRAME_SOURCE`, `POST_VIDEO`, `THUMBNAIL`, `AVATAR`, `EDIT_ASSET`, `CAMERA_RAW`가 있습니다.
서버가 반환한 저장소 키는 `{종류}/{userId}/{파일}` 형식이며 클라이언트가 다시 만들지 않습니다.
단일 업로드는 `presignUpload` → `putUpload(url, blob, {headers})` → `completeUpload` 순서입니다.
`putUpload`는 서명 URL로 Blob을 직접 보내며 API Bearer 토큰·쿠키·JSON 래핑을 사용하지 않습니다.
리디렉션을 허용하지 않으며 취소된 전송은 ABORTED로 처리합니다.

단일 PUT 한도 초과 시 서버의 `USE_MULTIPART` 오류를 확인한 뒤 멀티파트 요청 함수를 사용합니다.
`getUploadPartUrls`로 받은 URL마다 `putUpload`를 호출하고 응답 `etag`를 따옴표까지 보존해 완료 요청에 전달합니다.
브라우저에서 ETag를 읽으려면 버킷 CORS에 PUT과 ETag 노출이 필요합니다.
전송·완료·게시를 자동으로 이어 붙이거나 반복하지 않으므로 호출자가 성공·취소 상태를 확인해야 합니다.

서버 합성은 완료된 `CAMERA_RAW` 업로드 키를 `createComposite({frameId, camKey, ...})`에 전달합니다.
`placement`는 발 위치 기준 x·y와 선택적 scale·mirror이며 FrameLayout의 중심 좌표와 다릅니다.
side·heightRatio·scene·look·frameOffsetMs도 전달할 수 있습니다. `getComposite`로 상태를 조회하고
DONE 응답의 `videoKey`를 `createPost`에 그대로 전달합니다. 미리보기 `url`은 게시 키로 쓰지 않습니다.
서버는 한 사용자당 진행 중인 합성을 2개까지 허용하며 초과 시 `COMPOSITE_BUSY`를 반환합니다.

EDL 편집은 `createEdit` / `updateEdit`로 저장합니다. EDL은 서버 JSON Schema로 검사되며 자산 경로는
`assets/…` 또는 본인의 `post-video/…`·`edit-asset/…` 키를 사용합니다. 옛 `uploads/…` 경로는 쓰지 않습니다.
`updateEdit`는 받은 version을 필수로 보내며, `VERSION_CONFLICT`이면 다시 불러와야 합니다.
`createRender` → `getRender`의 DONE 응답 `videoKey`도 바로 `createPost`에 전달할 수 있습니다.
렌더 결과는 `post-video/{userId}/render-{id}.mp4`로 저장되고 서버가 업로드 완료 상태를 기록합니다.
진행 중인 렌더도 한 사용자당 2개이며 초과 시 `RENDER_BUSY`를 반환합니다.

## 카메라 원본 제출 규칙

촬영 모드는 OVERLAY와 SOLO입니다. 현재 화면의 제출 입력에도 원본 Blob·frameId·mode·durationMs를
전달하며, `outputVideo`에 있는 편집 미리보기를 업로드 파일로 사용하지 않습니다.

`backendApi.submitCameraVideo(input, options)`는 다음 흐름을 묶습니다.

- OVERLAY: CAMERA_RAW presign → 원본 PUT → complete → POST /composites → 상태 조회 → DONE의 videoKey로 POST /posts.
- SOLO: POST_VIDEO presign → 원본 PUT → complete → 해당 원본 key로 POST /posts. 합성 작업은 만들지 않습니다.

촬영 제출의 공개 범위는 생략하면 `PRIVATE`이며 명시적으로 선택한 범위만 반영합니다.

브라우저 MediaRecorder의 MIME에 붙는 codecs 매개변수는 presign의 Content-Type에서 제거하며 원본 Blob 바이트는 바꾸지 않습니다.
녹화는 95MiB로 제한합니다. `uploadFile`은 단일 PUT 실패 또는 `USE_MULTIPART` 응답 때 멀티파트로 전환하고 조각별 ETag로 완료합니다.

options의 checkpoint는 같은 촬영·같은 게시 요청에서 재사용하고 필요하면 onCheckpoint로 저장합니다.
완료된 업로드·합성 키와 게시 멱등 키를 재사용하므로 게시 단계 재시도 때 원본과 합성을 다시 만들지 않습니다.
상태는 2초 간격으로 조회하며 취소하면 조회와 게시를 중단합니다. 이미 시작한 서버 작업을 취소하는 API는 없습니다.
합성 FAILED 뒤 명시적으로 다시 제출하면 업로드 원본은 재사용하고 새 합성 작업을 요청합니다.
기존 요청의 성공 응답을 받기 전에 연결이 끊긴 경우의 합성 중복 방지는 서버 멱등성·작업 목록 계약에 추가 합의가 필요합니다.

로그인한 촬영 화면은 서버 Frame ID와 원본 전송 동의를 사용합니다. 진행 중에는 합성 진행률을, 완료 후에는 게시된 영상을 표시합니다.
MY의 국가 이름(예: 인도)과 서버 국가 코드(`IN`)는 별도 계약이며 `updateMe`에 이름을 그대로 보내지 않습니다.

## 촬영 파일 보관

로컬 원본·프레임 영상·합성본은 IndexedDB에서 유지합니다. 이미 제출한 원본을 다시 편집하면
새 초안 ID와 멱등 키로 시작합니다. 로컬 합성·복원·저장 규칙은 [서비스 규칙](service-rules.md)을 참고하세요.

## 운영 환경에서 확인할 항목

저장소의 PUT·GET CORS와 ETag 노출, 공개 프레임 미디어, Google 웹 클라이언트 등록, 합성·렌더 워커 가동 여부는 배포 환경에서 확인합니다. 원본의 서버 보관 기간과 삭제 정책은 운영 측 확정이 필요합니다.
