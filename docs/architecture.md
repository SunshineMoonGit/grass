# Grass 코드 구조

계정별 숫자를 정하는 규칙은 화면이나 저장 위치를 몰라도 실행할 수 있습니다. 시작점은 [src/main.ts](../src/main.ts)입니다. [src/run.ts](../src/run.ts)가 설정을 읽고 필요한 함수를 연결합니다.

| 바꾸려는 것 | 위치 | 검증 |
| --- | --- | --- |
| 날짜 범위, 중복 커밋, 기록 보존, 계정명 검증 | [domain/activity.ts](../src/domain/activity.ts) | activity.test.ts |
| 월요일 기준 주차, 최근 달력 색상 구간, 주간 막대 눈금 | [domain/timeline.ts](../src/domain/timeline.ts) | timeline.test.ts |
| 계정별 갱신, 이름 변경과 일부 실패 처리 | [application/update.ts](../src/application/update.ts) | architecture.test.ts, main.test.ts |
| 인증 설정과 GitHub 응답 처리 | [adapter/inputs.ts](../src/adapter/inputs.ts), [adapter/github.ts](../src/adapter/github.ts) | github.test.ts, main.test.ts |
| 잠금, 파일 교체 순서와 오류 복구 | [adapter/archive.ts](../src/adapter/archive.ts) | main.test.ts |
| SVG 테마와 배치 | [adapter/svg-theme.ts](../src/adapter/svg-theme.ts), [adapter/render.ts](../src/adapter/render.ts) | render.test.ts |
| 독립 HTML과 브라우저 조작 | [adapter/html.ts](../src/adapter/html.ts), [adapter/web](../src/adapter/web) | main.test.ts, 브라우저에서 직접 확인 |

## 의존 방향

- `domain`은 내부 규칙만 사용합니다. `application`은 같은 계층과 `domain`만 가져옵니다. [경계 검사](../test/architecture.test.ts)가 두 계층의 import를 확인합니다.
- 계정마다 `ScanAccount` 함수 하나를 연결합니다. 토큰과 저장소 목록은 함수 안에서 사용합니다. 갱신 로직에는 계정명, 조회 범위, 집계 결과만 전달합니다.
- `render` 모드에서는 조회 함수를 만들지 않습니다. 저장된 기록을 검증해 SVG와 HTML만 다시 만듭니다. 갱신 모드에서는 출력 파일을 교체한 뒤 마지막으로 기록 파일을 교체합니다.
- GitHub 응답, 설정, 기록 파일은 실행할 때 검증합니다. 타입 검사만으로는 외부 데이터가 올바른지 확인할 수 없습니다.

## 개발과 검증

설치 페이지는 `docs/index.html`을 브라우저에서 직접 열어 확인합니다. GitHub Pages에서 게시할 때는 **Settings → Pages → Deploy from a branch**에서 `main`과 `/docs`를 선택합니다. 공개 계정용 워크플로 예시를 갱신할 때는 `setup.js`의 생성 결과도 확인하세요.

Node.js 24.2 이상에서 `node dist/src/main.js`로 실행합니다. Action과 CLI는 저장소에 포함된 JavaScript를 사용하므로 사용자에게 패키지 설치나 컴파일이 필요 없습니다.

1. `npm ci`로 개발 도구를 설치합니다.
2. `npm run typecheck`로 파일을 생성하지 않고 타입만 검사할 수 있습니다.
3. `npm test`는 먼저 `npm run build`로 TypeScript를 컴파일하고 CSS를 복사합니다. 이어서 배포할 JavaScript로 경계, 동작과 커버리지를 확인합니다. 실제 토큰은 필요 없습니다.
4. 배포 전 소스와 함께 `dist/src` 변경분을 검토하고 커밋합니다. 컴파일된 테스트가 있는 `dist/test`는 Git에서 제외합니다.

독립 HTML을 만들 때 `html.ts`는 컴파일된 `timeline.js`와 `page.js`를 하나의 모듈로 넣습니다. `page.ts`의 `declare`가 이 연결을 타입 검사기에 알려 줍니다. 화면을 변경했다면 빌드 후 저장된 기록으로 `node dist/src/main.js render`를 실행하고 `grass/index.html`에서 계정 선택, 연도 전환과 키보드 이동을 확인하세요.
