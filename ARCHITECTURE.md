# 소스 구조

현재 코드는 React 웹/PWA이며 실제 HTTP 백엔드가 연결되지 않은 프런트엔드 구현입니다.
기획 기능별 구현·데모·미구현 범위는 [현재 구현 상태](docs/implementation-status.md)를 참고하세요.

```text
src/
├── App.tsx                  # Provider·화면 구성과 화면 간 콜백 연결
├── pages/                   # 각 화면·전용 카드/목록·기능 연결; BenefitsPage는 혜택 안내
├── components/              # Header, BottomNav, CreatorRow 등 공유 UI
│   ├── creator/             # 챌린지 생성 폼
│   └── my/                  # MY 영상 목록·설정·프리미엄 안내
├── features/capture/
│   ├── index.ts             # 외부에서 사용하는 촬영 화면·타입
│   ├── model.ts             # 단계 전이·프레임 모드·영상/초안 모델·명시적 UI props 계약
│   ├── hooks/               # 촬영·가이드/음원·초안·제출·미리보기·합성 작업
│   ├── media/               # 녹화 제한·코덱·Canvas/Web Audio 합성·다운로드·공유
│   └── ui/                  # 촬영 단계 화면과 흐름 구성
├── hooks/                   # 내비게이션·검색·게시·독립 조회와 페이지 누적
├── state/                   # CatalogProvider, ViewerProvider, ThemeProvider, PwaProvider
├── pwa/service-worker.js    # 빌드 시 버전·캐시 목록을 주입하는 서비스 워커 원본
├── services/                # API 어댑터·목업·오류 처리·조회 자원과 캐시
├── storage/drafts.ts        # IndexedDB 초안과 영상 Blob
├── data/
│   ├── mockData.ts          # 목업 API 초기 카탈로그
│   └── assets.ts            # 정적 사진 URL·국기
├── types/                   # 공통 도메인·화면·API 계약
├── test/                    # 단위·통합 테스트와 미디어 대역
├── styles/                  # 공통·화면·촬영·크리에이터 스타일
└── index.css                # 폰트·Tailwind·스타일 import
 e2e/                        # Playwright 브라우저 흐름
 docs/                       # API 계약·서비스 규칙·인수 기준
 scripts/pwa-plugin.ts       # 프로덕션 빌드의 서비스 워커 생성
 public/                    # Web App Manifest·설치 아이콘
```

## 화면과 상태

공유 UI는 `components/`, 화면과 그 화면에서만 쓰는 카드·목록은 `pages/`에서 관리합니다.
홈·탐색·챌린지·보관함·Creator 참여자 UI는 해당 화면 파일에 두며, MY 영상 목록과 카드도 함께 관리합니다.
MY의 테마와 PWA 설정은 `components/my/Settings.tsx`에 있습니다.
촬영 기능은 `features/capture`에 관련 모델·훅·UI를 모읍니다.
`ui/CaptureFlow.tsx`의 `CaptureById`가 초안 재개 시 챌린지를 조회하며 외부에서는 `index.ts`로 접근합니다.
`components/`와 `hooks/`는 `pages/`나 `App`을 import하지 않습니다.
공유 데이터·타입·서비스는 화면 컴포넌트에 의존하지 않습니다.

홈은 알림·추천 챌린지·구독한 크리에이터의 최신 콘텐츠로 구성합니다.
`pages/Home.tsx` 안의 `HomeChallengeCard`가 제목·크리에이터·조회수·좋아요 수를 표시하고,
`SubscribedVideos`가 구독 목록의 최신 콘텐츠를 별도로 조회합니다. 홈에 국가별 트렌드와
인기 크리에이터 목록을 표시하지 않으며, 국가별 검색은 탐색에서 제공합니다.
현재 구독은 `followedCreatorNames`를 뜻하고 유료 멤버십과 구분합니다.
최신 영상 영역은 등록된 챌린지의 썸네일·메타데이터를 사용하며 선택하면 기존 상세로 이동합니다.
공식 영상 URL·실제 재생은 아직 연결되지 않았습니다.

`CatalogProvider`는 API 클라이언트와 조회 자원을 공유합니다. 챌린지 목록·상세,
크리에이터·프레임·지갑·제출 목록은 각각 독립된 데이터·로딩·오류·재시도를 갖습니다.
한 자원의 실패가 다른 화면 진입을 막지 않으며, `App`에는 전체 카탈로그 대기 조건을 두지 않습니다.

`services/resource.ts`는 조회 스냅샷과 구독을 관리하고 `useResource`가 React에 연결합니다.
같은 목록 조건·커서 또는 상세 ID는 같은 자원을 사용합니다. 마지막 구독이 끝나면 진행 중인
요청을 취소하고, 취소를 무시하는 클라이언트의 늦은 응답도 반영하지 않습니다.
성공한 데이터는 Provider 수명 동안 재사용합니다. 챌린지 탭은 화면이 보이는 동안 1분마다,
브라우저 탭으로 복귀할 때도 조회수 상위 챌린지와 팔로워 수 상위 크리에이터를 다시 조회합니다.
`useApiResource`는 공유가 필요 없는 로컬 조회에 같은 수명 관리를 적용합니다.
조회 함수는 안정적인 import 함수 또는 의존성을 명시한 `useCallback`으로 전달합니다.
렌더 도중 ref를 덮어쓰거나 호출자가 동적 의존성 배열을 넘기는 방식은 사용하지 않습니다.
오류는 `ApiError`로 유지해 `code`와 `message`를 함께 전달합니다.

`useChallengeFeed`는 검색·국가·장르·난이도·크리에이터·정렬을 API로 보내고,
기본 20개씩 커서 페이지를 누적합니다. 홈은 인기순 첫 챌린지를 큰 추천 카드 한 장으로 표시하고, 구독 콘텐츠는 4개씩 조회합니다.
`artists`로 여러 구독 대상을 한 번에 필터링하고 `latest`로 전체 결과를 최신순으로 정렬하므로
첫 페이지를 클라이언트에서 거르지 않습니다. 조건이 바뀌면 첫 페이지부터 표시하며 이전 조건의
결과를 섞지 않습니다. 목록을 100개까지 미리 읽는 제한은 없습니다.
즐겨찾기·제출 기록의 챌린지와 초안 재개 대상은 ID로 조회하므로 첫 페이지에 없어도 접근할 수 있습니다.

생성·수정 성공은 챌린지 목록과 상세 자원을 무효화하고, 페이지 누적을 첫 페이지로 되돌립니다.
영상 접수 성공은 제출 목록만 무효화합니다. 지갑은 제출 접수만으로 변경되지 않습니다.
크리에이터 폼은 생성과 수정 모드를 구분하며, 수정은 같은 ID의 제목·보상을 갱신합니다.
관리 화면의 종료·재개 표시는 아직 로컬 데모 상태입니다.
생성·수정 요청은 제목·보상만 전달합니다. 설명·국가·난이도·기간·공식 영상·프레임은
생성 폼의 저장 데이터에 포함되지 않으며 임시저장 버튼은 알림만 표시합니다.

로그인 화면에서 선택한 언어는 기기에 저장하고 Google 버튼은 홈으로 이동합니다.
로그인 이후 언어·국가 설정 단계는 없습니다. MY의 크리에이터 진입 버튼은 Creator 대시보드를 엽니다.
실제 Google 인증은 클라이언트 ID 준비 후 연결합니다. Creator 승인·관리자 기능은 없으며,
랭킹과 Creator 통계는 데모입니다. MY의 프리미엄은 출시 안내를 표시합니다.
새 기기는 인도·영어로 시작하고 기존 국가·언어 선택은 유지합니다. MY 설정은 서버가 지원하는
닉네임·소개·국가·사진만 편집하며 고정 한국 프로필을 사용하지 않습니다. 영어·인도에서는 `en-IN` 숫자 형식을 사용합니다.
언어는 `movia.language.v1`에만 저장하고 `ViewerData`·프로필/활동 요청·활동 캐시에서는 제외합니다.
이전 캐시의 언어는 전용 키로 이관합니다. 사진의 서버 저장은 AVATAR 업로드 후 완료 키로 PATCH /me를 호출하도록 준비했으며,
현재 실행 화면의 사진·프로필 저장은 기기 내 목업입니다.
MY의 ‘내 챌린지’는 제출 기록과 IndexedDB 영상을 제출 ID로 연결합니다. 완료 영상은 제출 시 사용한
합성본 또는 원본으로 재생하며, 미제출 초안은 편집을 재개합니다. ‘저장’은 북마크한 챌린지만 조회합니다.

`ViewerProvider`는 화면 사이의 활동 상태를 공유하고 낙관적으로 갱신합니다.
전체 상태 교체 요청은 순차 전송합니다. 로컬 캐시 `movia.viewer.cache.v1`은
목업 서버 데이터 `movia.viewer.v1`과 분리되어 실패한 저장을 성공으로 취급하지 않습니다.
미동기화 선택은 새로고침 뒤에도 남고, 재시도 버튼으로 다시 저장합니다.
운영에서 다중 기기 충돌을 처리하는 버전 정책은 추가 협의가 필요합니다.

## 촬영·초안·제출

`CaptureFlow`는 촬영 프레임을 조회한 뒤 `useCaptureFlow`를 호출하고 단계별 UI를 선택합니다.
프레임이 없을 때는 촬영 세션을 시작하지 않습니다. UI props는 `model.ts`에서
정의하며, 훅의 반환 타입을 화면 계약으로 사용하지 않습니다.

같은 `model.ts`의 reducer는 허용된 이벤트만 처리합니다. 편집·제출에는 녹화 데이터가,
완료에는 접수 결과가 반드시 존재하도록 타입으로 표현합니다. UI는 `setStep` 대신
촬영 준비·재촬영·제출 액션을 호출합니다. MediaStream·MediaRecorder는 단계 상태에 넣지 않습니다.

| 담당                 | 소유하는 자원·동작                                         |
| -------------------- | ---------------------------------------------------------- |
| `useCaptureFlow`     | 단계 이벤트, 편집 값, 초안 저장·제출 간 동시 실행 방지     |
| `useCameraStream`    | 카메라 연결·전환·미리보기 연결, 취소 뒤 도착한 스트림 해제 |
| `useRecorder`        | 카운트다운·녹화·종료·취소, recorder 이벤트와 녹화 시간     |
| `useVideoDraft`      | 초안 ID·생성 시각·저장 상태·멱등 키·순차 저장              |
| `useVideoSubmission` | API 요청·AbortController·중복 요청과 늦은 응답 차단        |
| `useVideoPreview`    | Blob URL 생성·해제와 편집 미리보기 재생                    |
| `useReferenceMedia`  | 기기에서 선택한 가이드·음원·음량과 재생 제어               |
| `useVideoExport`     | 합성 작업·진행률·취소·오류와 현재 입력에 대응하는 합성본   |
| `useCaptureFeedback` | 안내 메시지·타이머 교체·언마운트 정리                      |

`useVideoPreview`와 보관함은 공통 `useObjectUrl`을 사용합니다. URL은 커밋 후 구독 시점에
할당하고 마지막 구독이 해제되면 정리합니다. 중단된 렌더에는 URL을 할당하지 않으며,
effect에서 URL 상태를 별도로 갱신하지 않습니다.

초안 타입은 `features/capture/model.ts`에 있고, `storage/drafts.ts`는 저장 어댑터입니다.
초안은 IndexedDB의 `movia-drafts/videos`에
원본 영상과 제목·공개 범위·프레임 ID·모드·길이, 선택한 가이드·음원·음량 설정,
생성한 합성본을 함께 저장합니다. Blob URL을 영구 주소로 저장하지 않습니다.
녹화 종료 후 원본 저장을 시작하고, 편집 변경 사항은 500ms 지연 후 자동 저장합니다.

초안 저장 중에는 제출을 막습니다. 제출 실패·취소는 편집 내용과 원본을 유지하고,
재시도는 같은 초안 ID에서 만든 멱등 키를 사용합니다. 재촬영은 새 ID를 사용합니다.
목업 접수는 게시 기록을 저장하며 지갑을 늘리지 않습니다. 새 촬영은 나만 보기로 시작하며,
기존 초안의 공개 범위는 유지합니다. `submissionTarget`이 서버인 클라이언트는 원본별 동의가
있어야 제출하며 현재 기기 보관용 목업은 서버로 전송하지 않음을 안내합니다.
제출 전 원본 보관에 실패하면 API를 호출하지 않습니다. 성공 후에는 기존 초안에 제출 ID를
연결하고 원본·합성본을 계속 보관합니다. 연결 저장에 실패해도 원본을 삭제하지 않습니다.
보관함의 삭제 버튼과 확인을 거쳐 삭제하며, 제출 원본을 다시 편집하면 새 초안 ID를 사용합니다.

촬영은 OVERLAY와 SOLO만 지원하며 기존 DUO 초안은 원본을 보존해 OVERLAY로 복원합니다.
선택 프레임의 `videoUrl`을 자동으로 불러오고 목업에서는 챌린지 데모를 대체 영상으로 사용합니다.
가이드 로딩은 `useReferenceMedia` 내부의 `useFrameVideo`가 담당합니다.
`media/exportVideo.ts`는 Canvas·Web Audio·MediaRecorder로 720×1280 기기 미리보기를 만듭니다.
OVERLAY는 가이드를 반투명으로 배치하고 SOLO는 사용자 영상만 사용합니다.
공통 MOVIA 테두리·텍스트와 선택 음원을 합성하며, 배경 제거는 구현하지 않습니다.

기기 미리보기는 미리보기·다운로드·공유에 사용합니다. 제출은 항상 원본 카메라 Blob과
프레임 ID·모드를 전달합니다. 입력을 바꾸면 현재 미리보기는 무효화되며 다시 만들어야 합니다.
합성은 영상 재생 시간만큼 걸리고 화면이 숨겨지면 취소합니다. 녹화 제한과 브라우저·실기기 한계는
[서비스 규칙](docs/service-rules.md)과 [인수 기준](docs/acceptance.md)에 있습니다.

현재 목업 제출은 Blob의 크기·MIME을 검사하고 메타데이터만 브라우저에 접수합니다.
실제 파일 업로드·서버 보관·서버 인코딩은 연결하지 않았습니다.

## 백엔드 연결

화면은 fixture를 직접 읽지 않고 API·Provider를 사용합니다. 정적 이미지는 `data/assets.ts`에 둡니다.
`services/api.ts`의 `ApiClient` 구현을 HTTP 어댑터로 교체하고, 동일한 타입·오류·취소 계약을 유지합니다.
서버 클라이언트의 기본 주소는 `https://movia-api-90jb.onrender.com/api/v1`이며 화면은 아직 목업을 사용합니다.
`apiClient/endpoints.ts`는 JSON 요청을 모으고 `uploads.ts`는 서명 URL·바이너리 전송을 담당합니다.
`cameraSubmission.ts`는 OVERLAY 원본을 CAMERA_RAW로 업로드하고 서버 합성을 기다린 뒤 결과 키로
게시합니다. SOLO는 원본을 POST_VIDEO로 업로드해 직접 게시합니다. 인증·실제 프레임 ID 연결 전에는
화면에서 이 흐름을 호출하지 않습니다. 서버 타입은 `types/catalog.ts`, `user.ts`, `media.ts`에 모으며
기존 화면의 목업 타입과 ID·미디어 형식을 섞지 않습니다.
목업의 `reviewSubmission()`은 테스트용이며 Creator·관리자 화면에서 심사할 수 없습니다.
실제 인증·소유권·공개 범위 검증과 공식 미디어 등록·배포 API는 후속 구현이 필요합니다.

계약과 운영 협의 항목은 [API 계약](docs/api-contract.md), [서비스 규칙](docs/service-rules.md),
[인수 기준](docs/acceptance.md)에 있습니다.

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
