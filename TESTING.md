# 테스트 실행

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm format:check
pnpm test
pnpm typecheck
pnpm build

# 최초 1회 브라우저 설치 후 실행
pnpm exec playwright install chromium
pnpm test:e2e

# 프로덕션 빌드의 설치·오프라인·업데이트 검증
pnpm test:pwa
```

특정 영역은 `pnpm exec vitest run src/test/submission.test.tsx`로 실행합니다.

## GitHub Actions

[CI 워크플로](.github/workflows/ci.yml)는 `main` 브랜치 푸시, 모든 Pull Request의 생성·갱신,
Actions 탭의 수동 실행을 지원합니다. Node.js와 pnpm 버전은 `.mise.toml`과 맞추며,
버전을 변경할 때 워크플로의 `NODE_VERSION`, `PNPM_VERSION`도 함께 갱신합니다.
각 작업은 pnpm 저장소 캐시를 사용하고 `pnpm install --frozen-lockfile`로 의존성을 설치합니다.

- `Quality checks`: lint, 포맷, 타입 검사, 단위·통합 테스트, 프로덕션 빌드
- `Browser tests (e2e)`: Chromium의 데스크톱·모바일 크기에서 사용자·미디어 흐름 검증
- `Browser tests (pwa)`: 별도 프로덕션 빌드에서 PWA 동작 검증

브라우저 테스트는 품질 검사 통과 후 두 작업으로 나누어 실행합니다. HTML 보고서와 실패 시
스크린샷·trace는 실행 요약의 `playwright-e2e`, `playwright-pwa` 아티팩트에서 7일 동안
다운로드할 수 있습니다. 동일한 PR 또는 브랜치에 새 실행이 시작되면 이전 실행은 취소합니다.
별도의 Secrets 설정 없이 실행할 수 있습니다.

## 테스트 목록

2026.11.29 `pnpm test` 실행 기준으로 단위·통합 테스트는 26개 파일, 243개 사례이며 모두 통과했습니다.
`pnpm test:e2e`는 4개 파일의 26개 흐름을 데스크톱·모바일 크기에서 각각 실행해 52개 사례를
검증합니다. `pnpm test:pwa`는 별도 1개 파일의 3개 흐름을 같은 두 크기에서 실행해 6개 사례를
검증합니다. 브라우저 사례 수는 등록된 목록 기준이며 최근 실행의 통과 결과를 뜻하지 않습니다.

현재 목록은 `pnpm exec vitest list --json`, `pnpm exec playwright test --list`,
`pnpm exec playwright test --config playwright.pwa.config.ts --list`로 확인할 수 있습니다.

| 파일                                 | 검증 범위                                                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/test/my-activity.test.tsx`      | 제출 영상과 초안 분리, 합성본 재생·편집 재개, 북마크 재생·해제, 프리미엄 출시 안내                                                          |
| `src/test/navigation.test.tsx`       | 선택한 상세·프로필·촬영 맥락, 중첩 뒤로가기                                                                                                 |
| `src/test/challenge-board.test.tsx`  | 챌린지 보드의 좋아요·시청·참여, 크리에이터·MY 이동, 목록 재조회와 정리                                                                      |
| `src/test/explore.test.tsx`          | 크리에이터 검색·프로필 이동, 인기 챌린지별 프레임 선택, 검색·초기화·정렬, 제외된 필터 미노출                                                |
| `src/test/creator.test.tsx`          | 제목 보존·검증, 미지원 입력 미노출, 생성·수정 구분, 수정 실패·재시도, 중복 방지·취소                                                        |
| `src/test/capture.test.tsx`          | 권한 실패·재시도, 정상 녹화, 취소·StrictMode에서 장치·URL 정리                                                                              |
| `src/test/frame-media.test.tsx`      | 프레임 영상 자동 로딩·교체·실패·재시도, 늦은 응답 무시, 로컬 교체·기본 프레임 복귀, 초안 미디어 복원                                        |
| `src/test/video-export.test.ts`      | 합성 입력 변경 시 이전 작업 취소, 늦은 응답·진행률 격리                                                                                     |
| `src/test/camera-submission.test.ts` | OVERLAY 원본 업로드·서버 합성·게시, SOLO 원본 직접 게시, 중복·취소·실패·재개와 결과 키 재사용                                               |
| `src/test/draft-mode.test.ts`        | 기존 DUO 초안을 원본과 기기 미리보기를 보존하면서 OVERLAY로 복원                                                                            |
| `src/test/api.test.ts`               | 검색·커서·저장·오류·취소, 제출 멱등성, 심사 없는 게시·이전 기록 호환·잔액 유지                                                              |
| `src/test/api-client.test.ts`        | 서버 계약, Frame/Post·User ID 구분, 게스트 연결, 프레임 북마크, 단일·멀티파트 업로드, 서버 합성·렌더 결과 게시, 인증·오류·취소              |
| `src/test/http-redirect.test.ts`     | HTTP 리디렉션 차단, 검증 가능한 HTTPS 추적·메서드·본문·Authorization 처리, 목적지 비공개·루프·취소                                          |
| `src/test/viewer.test.tsx`           | 활동·설정 복원, 미동기화 재시도, 늦은 응답 처리                                                                                             |
| `src/test/submission.test.tsx`       | Blob 초안 복원, 원본 보관 실패 시 제출 차단, 제출 실패·취소·중복 방지, 제출 후 원본 유지·연결 저장 실패                                     |
| `src/test/catalog.test.tsx`          | 챌린지·작성자·프레임이 비어 있을 때의 화면                                                                                                  |
| `src/test/capture-state.test.ts`     | 허용된 단계 전이, 필수 녹화 데이터 유지, 취소 뒤 늦은 이벤트 무시                                                                           |
| `src/test/video-submission.test.ts`  | 취소·언마운트 후 응답 무시, 재시도와 이전 요청 분리                                                                                         |
| `src/test/api-resource.test.tsx`     | 오류 코드, 요청 공유·취소, 캐시·무효화, 늦은 응답과 조회 조건 변경                                                                          |
| `src/test/catalog-queries.test.tsx`  | 커서 누적·조건 초기화, 목록·상세 갱신, 100개 이후 항목 검색                                                                                 |
| `src/test/query-boundaries.test.tsx` | 부분 조회 실패 격리·재시도, 홈 추천 카드의 데이터 일치                                                                                      |
| `src/test/home.test.tsx`             | 추천 카드 정보·좋아요·이동, 구독 최신순·빈 목록·실패 격리·재시도, 빈 추천에서도 알림 유지                                                   |
| `src/test/object-url.test.tsx`       | 영상 교체·닫기·StrictMode에서 URL 해제, 중단된 렌더의 URL 미할당                                                                            |
| `src/test/module-order.test.ts`      | import·export 정렬 검사·자동 수정, 초기화·CSS import 순서와 주석 보존                                                                       |
| `src/test/recorder.test.tsx`         | 시간·용량 제한, 화면 전환 시 수집한 녹화 반환, 빈 녹화 오류                                                                                 |
| `src/test/pwa.test.tsx`              | 설치 요청·실패·완료, iOS 설치 안내, 오프라인·연결 복구 안내                                                                                 |
| `e2e/user-flows.spec.ts`             | 즐겨찾기·팔로우·테마 복원, 오류·빈 목록·로딩, 초안 재개·제출, 수정 후 복원                                                                  |
| `e2e/media.spec.ts`                  | 프레임 자동 오버레이·실패 복구, 원본 자동 보관·제출 후 유지, OVERLAY 기기 미리보기 파일·배경음·다운로드, 합성 취소·재시도, 가이드·음원 재생 |
| `e2e/http.spec.ts`                   | 실제 Chromium에서 인증 리디렉션 차단, 서명 URL Blob PUT의 API 토큰·쿠키 제외와 ETag 읽기 검증                                               |
| `e2e/language.spec.ts`               | 로그인에서 선택한 영어·한국어·일본어로 즉시 홈 이동, 로그인 이후 언어 선택 미노출, MY 국가 변경·새로고침 후 언어 유지                       |
| `e2e/pwa.spec.ts`                    | 프로덕션 매니페스트·아이콘, 오프라인 재실행·초안·테마 복원, 업데이트·캐시 정리                                                              |

`[회귀]` 표시는 발견했던 결함의 재발을 방지합니다. `skip`, `todo`, `fails`는 사용하지 않습니다.

## 정적 검사

`pnpm lint`는 Oxlint의 correctness·TypeScript·React 규칙과 Hooks 호출·의존성 규칙을
검사하며 경고도 실패로 처리합니다. `react/button-has-type`으로 네이티브 버튼의 명시적 타입도
검사합니다. 일반 동작은 `button`, 폼 제출·초기화는 각각 `submit`·`reset`을 사용합니다.
`react/no-array-index-key`는 배열 인덱스를 React key로 사용하는 코드를 검사합니다.
목록에는 항목 ID나 고유한 데이터 값을 key로 사용합니다.
named import는 Oxlint 기본 규칙으로, named export와
연속된 re-export는 `scripts/lint-rules.mjs`의 로컬 규칙으로 정렬합니다.
`pnpm lint:fix`는 lint 자동 수정 후 Oxfmt 포맷과 import 문장 정렬을 적용합니다.
초기화·CSS import의 상대 순서는 유지하며, export 안의 주석은 자동으로 이동하거나 삭제하지 않습니다.
`pnpm format:check`는 포맷과 import 문장 정렬을 검사하고, 타입 검사는 `pnpm typecheck`로 별도 실행합니다.
생성 결과·의존성·플랫폼 관리 디렉터리는 lint 대상에서 제외하며 `src`, `e2e`, 루트 TS 설정은 검사합니다.
규칙 설명은 [Oxlint 공식 문서](https://oxc.rs/docs/guide/usage/linter/plugins)를 참고하세요.

## 실행 환경과 한계

통합 테스트는 `App` 또는 기능의 Provider·화면을 렌더링하고 버튼·입력 결과를 검사합니다.
테스트 전용 Vite 설정으로 앱 개발·빌드 설정과 분리합니다.
IndexedDB는 `fake-indexeddb`, 미디어 API는 제어 가능한 대역을 사용합니다.

Playwright는 별도 로컬 포트 4187에서 Vite를 실행합니다. 기존 미리보기 서버는 그대로 둡니다.
Chromium의 가짜 카메라·마이크 장치로 실제 MediaRecorder와 IndexedDB 경로를 검증합니다.
`e2e/media.spec.ts`는 생성한 가이드 영상·음원을 사용해 OVERLAY 기기 미리보기의 크기·화면 픽셀·음원과
다운로드를 검사합니다. 모든 촬영 모드·브라우저·코덱 조합을 검증한 것은 아닙니다.
외부 사진·폰트 요청은 고정 응답으로 대체합니다. 실패 시 스크린샷·trace는
`test-results/`에 남습니다. 실제 장치, 소셜 로그인, 결제, 서버 업로드를 사용하지 않습니다.

PWA 테스트는 `pnpm test:pwa`가 프로덕션 빌드를 만든 뒤 별도 preview 서버(4188)에서
실행합니다. 일반 E2E 설정은 `pwa.spec.ts`를 제외하고 PWA 설정은 이 파일만 실행합니다.
설치 프롬프트의 UI 로직은 이벤트 대역으로 검사하며 실제 브라우저 설치 창은 실기기에서 확인합니다.

모바일 크기 Chromium은 실제 iOS Safari나 Android 기기 검증을 대신하지 않습니다.
실제 권한 팝업, 전후면 전환, 방향·화질·음성, 앱 전환, 저장 공간 부족은
[실기기 인수 체크리스트](docs/acceptance.md)를 따라 별도로 확인해야 합니다.
저장·공유에는 ‘기기 미리보기 만들기’로 만든 파일을 사용할 수 있지만 제출에는 항상 카메라 원본을 사용합니다.
기기 미리보기는 공통 브랜드 테두리·텍스트와 자동 프레임 또는 사용자 선택 가이드·음원을 사용하며 서버로 보내지 않습니다.
프레임의 `videoUrl`이 없으면 목업의 스텝 데모를 자동으로 사용하며, 불러오기 실패 시 OVERLAY 촬영 차단과 재시도를 안내합니다. SOLO는 실패한 참조 영상을 제외합니다.
원본 영상의 투명도를 유지하며 댄서에 추가 반투명을 적용하지 않습니다. 공식 이미지 자산 적용·배경 제거·실제 공식 댄서 영상 제공은 미구현입니다.

백엔드 HTTP 테스트는 주입한 fetch 대역으로 계약을 검사하며 실제 서버·CDN·인증 연결 검증을 대신하지 않습니다.
서버의 stacked-alpha MP4를 합성하는 처리는 후속 작업입니다.

현재 기능별 구현·데모·미구현 범위는 [구현 상태](docs/implementation-status.md)를 참고하세요.

## 오류 상태 수동 확인

목업은 URL 매개변수를 매 요청마다 읽습니다. 해당 매개변수를 제거한 뒤 실패한 영역에서
재시도하면 정상 응답합니다. 이미 받은 조회 결과는 캐시에서 재사용하므로,
오류를 처음 재현할 때는 URL을 바꾼 뒤 새로고침합니다.

| URL                   | 확인할 상태                      |
| --------------------- | -------------------------------- |
| `/?mock=slow`         | 1.5초 지연 중 로딩               |
| `/?mock=error`        | 조회·저장 오류와 재시도          |
| `/?mock=empty`        | 빈 챌린지 목록                   |
| `/?mock=expired`      | 사용자 요청의 로그인 만료 안내   |
| `/?mock=upload-error` | 제출 실패 후 편집 내용·영상 보존 |
| `/?latency=2000`      | 지정한 응답 지연                 |
