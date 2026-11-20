# PWA

MOVIA는 프로덕션 빌드에서 설치와 오프라인 기본 화면을 지원합니다.
새 패키지 없이 Web App Manifest, Service Worker와 Vite 빌드 훅을 사용합니다.
현재 배포 대상은 웹/PWA이며 네이티브 iOS·Android 앱 프로젝트나 앱스토어 배포 구성은 없습니다.

## 설치

- MY → 설정 → 앱 설치에서 설치 창을 열거나 브라우저별 설치 안내를 확인합니다.
- iOS에서는 Safari의 공유 메뉴에서 홈 화면에 추가를 선택합니다.
- 설치 후에는 MOVIA 아이콘과 독립된 앱 창으로 실행합니다.
- 실제 배포는 HTTPS가 필요하며 로컬 검증에는 localhost 또는 127.0.0.1을 사용할 수 있습니다.
- 개발 서버에서는 서비스 워커를 등록하지 않아 HMR에 오래된 파일이 섞이지 않습니다.

## 캐시와 업데이트

- `scripts/pwa-plugin.ts`는 빌드 결과와 공개 아이콘을 해시하고 `dist/sw.js`를 생성합니다.
- HTML·JS·CSS·설치 아이콘·매니페스트만 미리 저장합니다. API, 업로드, 녹화 영상과
  외부 사진·폰트는 서비스 워커 캐시에 넣지 않습니다.
- 첫 온라인 방문에서 캐시 준비가 끝나면 오프라인으로 앱을 다시 열 수 있습니다.
  외부 사진·새로운 서버 데이터에는 연결이 필요합니다. 촬영 초안은 기존 IndexedDB에서 복원합니다.
- 현재 API는 브라우저 저장소를 사용하는 로컬 목업입니다. 오프라인에서도 목업 데이터는 사용할 수
  있지만, 이는 서비스 워커의 API 캐시나 서버 업로드 재시도 기능을 구현했다는 의미는 아닙니다.
- 새 버전은 대기 상태로 설치하며 MY 설정의 ‘새로고침하여 업데이트’로 적용합니다.
  촬영 중이나 편집 중 자동으로 페이지를 새로고침하지 않습니다.
- 업데이트는 현재 앱 경로의 MOVIA 서비스 워커 캐시만 정리합니다.
  localStorage·IndexedDB·다른 앱의 Cache Storage는 보존합니다.
- `BASE_URL`, 상대 매니페스트 경로와 서비스 워커 scope를 사용해 하위 경로 배포를 지원합니다.

## 검증

`pnpm test:pwa`는 프로덕션 빌드를 만들고 별도 preview 서버(4188)에서
데스크톱·모바일 Playwright 검증을 실행합니다. 매니페스트와 아이콘, 오프라인 재실행,
초안·테마 복원, 사용자 요청에 따른 새 버전 적용과 캐시 정리를 확인합니다.

브라우저 설치 다이얼로그와 iOS 홈 화면 추가는 실제 기기에서도 확인합니다.
등록된 테스트 목록과 실기기 검증 한계는 [테스트 안내](../TESTING.md),
서비스 기능별 구현 범위는 [현재 구현 상태](implementation-status.md)를 참고하세요.

참고: [MDN 설치 조건](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable),
[Service Worker 수명 주기](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).
