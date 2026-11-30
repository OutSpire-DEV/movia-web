# 소스 구조

MOVIA는 React 웹 앱과 PWA입니다. 로그인 후 화면은 `movia-server`의 HTTP API를 사용합니다.

## 화면과 데이터

- `src/App.tsx`에서 온보딩·로그인과 인증된 앱을 전환합니다. 언어 선택은 기기에 저장합니다.
- `src/pages/server/ServerApp.tsx`에서 계정별 API 클라이언트를 생성하고 하단 탭, 상세 화면과 촬영 흐름을 연결합니다.
- `src/services/apiClient/`는 로그인·조회·수정·업로드·합성·게시를 담당합니다. 세션 토큰은 탭의 sessionStorage에 보관합니다.
- `src/services/serverRuntime.ts`는 서버의 Frame·Post·프로필을 촬영과 MY 화면 모델로 변환합니다. `CatalogProvider`는 세션 내에서 프레임과 내 게시물 조회를 공유합니다.
- `src/services/resource.ts`는 조회 상태와 구독을 관리합니다. 마지막 구독이 끝나면 진행 중인 요청을 취소하고 늦은 응답은 무시합니다.

## 촬영·초안·제출

`src/features/capture/`에서 권한 요청, 녹화, 가이드·음악 재생, 로컬 합성과 제출을 관리합니다.
`src/storage/drafts.ts`는 API 주소와 사용자 ID별로 IndexedDB에 원본·편집 설정·합성본을 보관합니다.
서버 게시에는 촬영 원본과 프레임 ID를 사용합니다. OVERLAY는 서버 합성 후 게시하고 SOLO는 원본 그대로 게시합니다.
계정과 미디어 계약은 [백엔드 API 연결 현황](docs/api-contract.md), 보관·재시도 규칙은 [서비스 규칙](docs/service-rules.md)에 있습니다.

## 테마와 PWA

`ThemeProvider`는 기본 라이트 모드와 다크 모드를 `html[data-theme]`에 적용하고,
`movia.theme.v1`에 저장합니다. MY 설정에서 즉시 전환하며 다른 탭의 변경도 반영합니다.

`PwaProvider`는 설치·연결 상태·새 버전 알림을 관리합니다. 프로덕션 빌드에서는
`scripts/pwa-plugin.ts`가 `src/pwa/service-worker.js`에 빌드 해시와 정적 파일 목록을 주입해
`dist/sw.js`를 생성합니다. 앱 기본 화면을 캐시하며 영상·API·외부 미디어는 캐시하지 않습니다.
업데이트는 MY 설정에서 사용자가 요청할 때 적용하며 개발 서버에서는 등록하지 않습니다.
설치·캐시·검증 범위는 [PWA 안내](docs/pwa.md)에 있습니다. 네이티브 iOS·Android 앱 프로젝트는 없습니다.

## 스타일과 검증

`index.css`에서 모든 스타일을 기존 순서로 불러옵니다. 개별 화면의 CSS import는 추가하지 않습니다.
최종 미디어 비율·상호작용·동작 줄이기·요청 상태 UI는 `styles/overrides.css`에 있습니다.
파일 역할과 cascade 규칙은 [스타일 안내](src/styles/README.md)를 참고하세요.

테스트 명령과 실행 한계는 [TESTING.md](TESTING.md)에 있습니다.
정적 검사는 `.oxlintrc.json`과 `pnpm lint`로 실행하고, 포맷과 타입 검사는 각각
`pnpm format:check`, `pnpm typecheck`로 실행합니다.
Import 문장 정렬은 Oxfmt, named import와 export 정렬은 Oxlint가 담당합니다.
`pnpm lint:fix`로 두 도구를 함께 적용하며 초기화·CSS import의 상대 순서는 유지합니다.
