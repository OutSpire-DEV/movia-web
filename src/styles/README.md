# 스타일 구조

`src/index.css`에서 폰트, Tailwind, 아래 스타일을 한 번에 불러옵니다.
화면이나 컴포넌트에서는 CSS를 따로 import하지 않습니다.

```text
styles/
├── base.css             # 색상·폰트 토큰, 기본 요소 스타일, 스크롤바
├── components/          # 공통 UI, 내비게이션, 영상 카드, 크리에이터 목록, 배지
├── pages/               # 온보딩·로그인·홈·탐색·챌린지·MY·랭킹·보관함 등
├── capture/             # 프레임, 권한, 스튜디오, 편집, 완료
├── creator/             # 크리에이터 대시보드와 생성 폼
├── animations.css       # 공통 키프레임
├── responsive.css       # 화면 너비·높이에 따른 기존 규칙
├── interaction.css      # 스크롤, 터치, 키보드 포커스, 화면 진입
├── motion.css           # 비트·화면 진입 애니메이션, 동작 줄이기 설정
└── backend-ready.css    # 비동기 요청·초안·빈 상태 UI
```

## CSS 적용 순서

이번 분리는 기존 선택자·선언·미디어 쿼리·레이어와 순서를 유지합니다.
`index.css`의 import 순서가 전체 CSS의 적용 순서입니다.
파일을 알파벳순으로 다시 정렬하거나 개별 화면에서 import하면 같은 선택자의
우선순위가 바뀔 수 있습니다.

다음 파일들은 앞선 스타일에 추가 규칙을 적용하므로 기존 위치를 유지합니다.

- `pages/challenge-records.css`: 하위 페이지와 크리에이터 화면의 공통 바탕
- `pages/my-dashboard.css`: MY 프로필 및 계정 대시보드
- `pages/creator-login.css`, `pages/country-setup.css`: 계정 진입과 기본 설정
- `capture/edit.css`: 편집 화면·가이드/음원 선택·합성 진행 UI
- `components/media-sizing.css`: 프레임·촬영 결과·영상 카드의 최종 비율
- `interaction.css`, `motion.css`: 공통 상호작용과 동작 줄이기 설정

초기 CSS 분리는 선택자 통합·삭제 없이 기존 선언을 파일별로 옮겼습니다.
이후 테마·미디어·PWA UI를 추가한 현재 코드는 초기 분리 시점의 출력과는 다릅니다.

## 수정 기준

UI 수정은 해당 폴더의 파일에서 시작합니다. 여러 화면이 공유하는 요소는
`components/`에서 찾고, 전역 토큰과 기본 요소 스타일은 `base.css`에서 관리합니다.
`body`, `button`, `input` 같은 기본 요소 스타일은 `@layer base` 안에 둡니다.
폰트 로딩과 Tailwind import는 `index.css`에 유지합니다.

본문의 기본 줄바꿈은 `@layer base`의 `body`에서 `word-break: keep-all`로 설정합니다.
한국어 단어 단위를 유지하며, 긴 URL·공백 없는 문자열은 `overflow-wrap: anywhere`로
영역을 넘지 않도록 줄바꿈합니다. 개별 요소의 Tailwind 줄바꿈 유틸리티로 기본값을 조정할 수 있습니다.

화면 테마는 `ThemeProvider`가 관리하는 `html[data-theme]`과 `base.css`의 색상 토큰으로
전환합니다. 기본값은 라이트 모드이며 MY 설정에서 선택한 값을 이 기기에 저장합니다.
일반 UI에는 `--text`, `--text-secondary`, `--muted`, `--card`, `--line` 등의 토큰을
사용합니다. 사진·영상 위의 콘텐츠와 촬영 스튜디오는 독립된 어두운 팔레트를 유지하며,
미디어 위의 글자와 주요 버튼에는 `--on-media`, `--on-primary`를 사용합니다.

## 검증

초기 CSS 분리 시 구문 트리에서 851개 최상위 규칙·블록의 순서와 선언을 비교했고,
프로덕션 CSS 출력도 바이트 단위로 동일함을 확인했습니다.
화면 동작은 기존 통합 테스트로 검증합니다.
