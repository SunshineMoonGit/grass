# Grass

**한국어** · [English](README.en.md)

개인 계정과 회사 계정의 커밋을 한 달력에 모아 보세요. **저장소 접근 권한을 잃어도 이미 집계한 날짜별 기록은 내 저장소에 남습니다.**

[![두 계정의 가상 데이터로 만든 최근 365일 달력과 주간 커밋](docs/preview.svg)](docs/preview.svg)

GitHub 기본 잔디는 그대로 유지됩니다. Grass는 포크를 제외한 저장소의 기본 브랜치에서 내가 작성한 커밋을 셉니다.

## 내 프로필에 잔디 추가하기

| 내 상황 | 복사할 워크플로 | 준비물 |
| --- | --- | --- |
| A. 내 공개 저장소만 | [아래 2단계](#2-잔디-갱신-파일-만들기) | 없음 |
| B. 내 비공개 저장소도 포함 | [한 계정용 YAML](docs/workflows/private.yml) | 개인 토큰 1개 |
| C. 개인 계정과 회사 계정 | [두 계정용 YAML](docs/workflows/work.yml) | 각 계정의 토큰 1개씩 |
| D. 두 계정에 회사 조직까지 | [조직 포함 YAML](docs/workflows/organizations.yml) | C의 토큰 2개와 조직용 1개 |

**처음이라면 A로 시작하세요.** 프로그램 설치나 토큰 발급 없이 GitHub에서 끝낼 수 있습니다. 공개 계정 두 개만 합치려면 A를 적용한 뒤 [계정 하나 더 추가하기](#계정-하나-더-추가하기)를 따라 하세요.

B~D는 1단계에서 저장소를 준비한 후 [토큰 준비하기](#토큰-준비하기)를 먼저 확인하세요. 회사 계정이 직접 소유한 저장소는 C, 회사 조직이 소유한 저장소는 D에 해당합니다.

### 1. 내 프로필 저장소 열기

GitHub 아이디가 `alice`라면 `github.com/alice/alice`를 엽니다. 이미 [프로필 README](https://docs.github.com/ko/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)가 있다면 그 저장소에서 바로 2단계로 넘어가세요.

저장소가 없다면 [새 저장소 만들기](https://github.com/new)에서 다음과 같이 설정하세요.

- **Owner**에서 본인 계정을 선택합니다.
- **Repository name**에 본인의 GitHub 아이디를 그대로 입력합니다.
- **Public**을 선택하고 **Add README**를 켠 뒤 **Create repository**를 누릅니다.

### 2. 잔디 갱신 파일 만들기

내 프로필 저장소에서 **Add file → Create new file**을 누릅니다. 파일 이름 칸에 아래 경로를 통째로 붙여 넣으세요.

```text
.github/workflows/grass.yml
```

**A**는 아래 코드를 그대로 복사하세요. **B~D**는 위 표에서 선택한 YAML 파일을 열어 전체 내용을 복사하세요. 두 코드를 합칠 필요는 없습니다. 편집 칸에 붙여 넣고 **Commit changes**로 기본 브랜치에 저장하세요.

> 실행하면 계정 이름, GitHub 사용자 ID, 날짜별 커밋 수가 `grass/activity.json`에 공개됩니다. 이 파일에 저장소 이름, 커밋 ID, 커밋 메시지, 토큰은 저장하지 않습니다.

```yaml
name: Update Grass
on:
  workflow_dispatch:
  schedule:
    - cron: '17 0 * * *'

permissions:
  contents: write

concurrency: grass-calendar

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: SunshineMoonGit/grass@d6b517ae5dee98c46bdfcb14dffe6ee858cb5d00
        with:
          accounts: ${{ github.repository_owner }}
          timezone: Asia/Seoul
          theme: github
      - name: Save the archive and calendars
        run: |
          git add -- grass/activity.json grass/all.svg grass/recent.svg grass/user-*.svg
          if git diff --cached --quiet
          then
            exit 0
          fi
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git commit -m "chore: refresh commit calendars"
          git push
```

### 3. 처음 한 번 직접 실행하기

1. 저장소 상단의 **Actions** 탭을 열고 왼쪽에서 **Update Grass**를 선택합니다.
2. **Run workflow**를 누르고 기본 브랜치를 그대로 둔 채 **Run workflow**를 한 번 더 누릅니다.
3. 초록색 체크가 뜨면 **Code** 탭으로 돌아가 `grass` 폴더의 `recent.svg`를 열어 보세요. 달력이 보이면 성공입니다.

첫 실행은 조회 가능한 전체 기록을 가져옵니다. 이후에는 [매일 한국 시간 오전 9시 17분에 실행하도록 예약](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)됩니다. 실제 시작은 늦어질 수 있습니다.

직접 실행할 때만 갱신하려면 2단계에서 `schedule:`과 `- cron:`으로 시작하는 두 줄을 지우세요. 이전 기록을 이어서 쓰려면 `grass/activity.json`은 그대로 두세요.

### 4. README에 한 줄 추가하기

저장소 맨 위의 `README.md`를 열고 연필 아이콘을 누릅니다. 달력을 보여 줄 위치에 아래 한 줄을 붙여 넣고 **Commit changes**로 저장하세요.

```md
[![최근 365일 커밋 기록](./grass/recent.svg)](./grass/all.svg)
```

이제 내 GitHub 프로필을 열어 보세요. 최근 365일의 잔디가 보이고, 이미지를 누르면 전체 기록이 열립니다.

### 잘 안될 때

| 증상 | 확인할 내용 |
| --- | --- |
| **Run workflow**가 안 보여요 | Actions가 켜져 있는지, [기본 브랜치](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)에 `.github/workflows/grass.yml`이 있는지 확인하세요. |
| **Save the archive and calendars**에서 실패해요 | 실패한 단계를 열어 보세요. 푸시가 거부됐다면 `contents: write` 설정과 브랜치 규칙에서 워크플로의 푸시를 허용하는지 확인하세요. |
| 이미지가 깨져요 | `README.md`와 같은 저장소에 `grass/recent.svg`가 있는지 확인하고 4단계의 한 줄을 다시 복사하세요. |
| GitHub 기본 잔디와 숫자가 달라요 | 기본 설정은 본인 소유의 공개 저장소에서 기본 브랜치에 포함된 본인 작성 커밋만 셉니다. 포크한 저장소는 제외하며 이슈, 리뷰, PR은 따로 세지 않습니다. GitHub 기본 잔디는 그대로 유지됩니다. |

## 계정 하나 더 추가하기

`.github/workflows/grass.yml`에서 `accounts:` 한 줄을 아래 두 줄로 바꾸세요. 두 줄 모두 `theme:`와 같은 위치에서 시작해야 합니다. `alice`와 `bob`을 두 계정의 실제 아이디로 각각 바꾸고 저장한 뒤 **Update Grass**를 다시 실행하세요.

```yaml
          accounts: alice, bob
          labels: '{"alice":"Personal Account","bob":"Work Account"}'
```

`labels`는 달력에 보이는 이름을 바꿉니다. **파일 이름과 기록 파일에는 실제 아이디가 남습니다.** 공개할 수 있는 계정과 기록만 추가하세요.

비공개 저장소나 조직의 커밋도 포함하려면 [접근 권한 설정](#토큰-준비하기)을 참고하세요.

### 계정별 달력 펼쳐 보기

4단계에서 추가한 이미지 아래에 다음 내용을 붙여 넣으세요. 파일 경로에 있는 `alice`와 `bob`은 실제 아이디를 소문자로 입력하세요.

```md
<details>
<summary>Personal Account</summary>

![Personal Account](./grass/user-alice.svg)

</details>

<details>
<summary>Work Account</summary>

![Work Account](./grass/user-bob.svg)

</details>
```

## 토큰 준비하기

공개 저장소만 집계하면 건너뛰세요. 회사 기록은 공개 허가를 받은 범위에서만 사용하세요. 별칭을 붙여도 실제 아이디와 날짜별 커밋 수는 공개됩니다.

### 1. 누가 어떤 토큰을 만들까요?

| 사용할 예시 | GitHub에 로그인할 계정 | Resource owner에서 선택 | 프로필 저장소에 저장할 이름 |
| --- | --- | --- | --- |
| B, C, D | 개인 계정 | 개인 계정 | `GRASS_PERSONAL_TOKEN` |
| C, D | 회사 계정 | 회사 계정 | `GRASS_WORK_TOKEN` |
| D | 회사 계정 | 회사 조직 | `GRASS_ORG_TOKEN` |

### 2. 읽기 권한만 선택하기

1. 표의 계정으로 로그인한 뒤 [토큰 발급 화면](https://github.com/settings/personal-access-tokens/new?name=Grass&contents=read)에서 **Fine-grained token**을 만드세요. 토큰별로 알아보기 쉬운 이름과 만료일을 지정하세요.
2. **Resource owner**에서 표에 적힌 소유자를 선택합니다. **Repository access → Only select repositories**에서 필요한 저장소만 고르세요. 공개 저장소는 기본으로 읽을 수 있습니다.
3. **Permissions → Repositories → Contents**를 **Read-only**로 설정합니다. 자동으로 붙는 **Metadata** 읽기 권한은 그대로 두세요. 쓰기 권한은 필요 없습니다.
4. **Generate token**을 누르고 값을 복사하세요. 조직용 토큰이 **Pending**이면 승인될 때까지 공개 기록만 보일 수 있습니다. [GitHub의 토큰 발급 안내](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)를 참고하세요.

### 3. 프로필 저장소에 저장하기

개인 계정으로 돌아와 **프로필 저장소**의 **Settings → Secrets and variables → Actions → Secrets → New repository secret**을 엽니다. **Name**에 표의 이름을, **Secret**에 복사한 토큰을 넣고 **Add secret**을 누릅니다. 토큰마다 반복하세요.

**토큰은 Variables, YAML, README에 직접 넣지 마세요.** 만료되면 같은 이름의 Secret 값만 교체하세요. 워크플로의 `contents: write`는 프로필에 달력을 저장하는 GitHub 기본 토큰 권한입니다.

### 4. 선택한 파일 적용하기

- [B](docs/workflows/private.yml)는 그대로 복사합니다.
- [C](docs/workflows/work.yml)와 [D](docs/workflows/organizations.yml)는 `alice`를 개인 아이디로, `bob`을 회사 아이디로 모두 바꿉니다. D의 `example-org`는 조직 아이디로 바꾸세요. 조직 이름도 공개할 수 없다면 `"example-org"` 전체를 `${{ toJSON(secrets.GRASS_WORK_ORG) }}`로 바꾸고 같은 이름의 Secret에 조직 아이디를 저장하세요.
- D에서 회사 계정 소유의 저장소는 필요 없고 조직만 조회한다면 `"bob": ${{ toJSON(secrets.GRASS_WORK_TOKEN) }},` 줄만 지우세요. 이때 회사 계정용 토큰은 필요 없습니다.

[저장 경로와 실행 방법](#2-잔디-갱신-파일-만들기)으로 돌아가세요.

## 자주 묻는 질문

**초록색 체크가 떴는데 어떻게 확인하나요?** Actions 실행 기록에서 `Skipped accounts` 경고와 달력의 계정별 합계를 확인하세요. 실패한 계정은 이전 기록을 유지합니다. 전부 실패하면 달력이 바뀌지 않습니다. GitHub가 권한 없는 저장소를 목록에서 제외하면 경고가 없을 수도 있습니다. 알고 있는 날짜의 커밋과 비교하고 토큰의 저장소 선택과 조직 승인을 확인하세요.

**예전 커밋이 빠졌어요.** 저장소 목록이 바뀌면 자동으로 전체 기록을 다시 읽습니다. 기존 저장소에 오래된 커밋을 뒤늦게 올렸다면 `theme:` 바로 아래 같은 깊이에 `mode: full`을 추가하고 한 번 실행하세요. 성공 후 그 줄을 지우세요. 기록 파일을 삭제할 필요는 없습니다.

**오류가 났어요.** 인증 실패는 토큰 만료와 Secret 이름을, 권한 오류는 소유자와 조직 승인을 확인하세요. 요청 한도에 도달하면 제한이 풀린 후 다시 실행하세요. 네트워크 오류는 [GitHub 상태](https://www.githubstatus.com/)를 확인한 뒤 다시 시도하세요.

## 설정 목록

| 입력값 | 설명 |
| --- | --- |
| `accounts` | 조회할 GitHub 아이디입니다. 여러 개는 쉼표, 공백 또는 줄바꿈으로 구분합니다. |
| `labels` | HTML과 SVG 달력에 표시할 이름을 아이디별로 지정하는 JSON입니다. |
| `owners` | 계정별로 조회할 저장소 소유자 목록입니다. 기본값은 각 계정 본인입니다. |
| `token` | 공개 저장소 조회용 공통 토큰입니다. Actions에서는 `github.token`, 로컬에서는 `GH_TOKEN`을 기본으로 씁니다. |
| `tokens` | 비공개 저장소를 포함할 때 계정별 또는 계정과 소유자별로 지정하는 읽기 토큰입니다. |
| `timezone` | 커밋 작성일을 정하는 IANA 시간대입니다. 새 기록의 기본값은 `Asia/Seoul`이며 기존 기록의 시간대는 바꿀 수 없습니다. |
| `theme` | SVG 색상은 `github` 또는 `aqua`입니다. 둘 다 밝은 모드와 어두운 모드를 지원합니다. |
| `mode` | 기본값 `update`는 최근 기록을 갱신하고, `full`은 전체를 다시 조회하며, `render`는 저장한 기록만으로 달력을 다시 그립니다. |

## 내 컴퓨터에서 실행하기

프로필에만 적용한다면 이 단계는 필요 없습니다. 로컬에서는 [Node.js 24.2 이상](https://nodejs.org/api/esm.html#importmetamain)을 사용하세요. 별도 패키지 설치는 필요 없습니다.

비밀값 관리 도구로 GitHub 토큰을 `GH_TOKEN` 환경 변수에 설정한 뒤 `octocat`을 본인 아이디로 바꾸세요. 여러 계정은 쉼표로 구분합니다.

```sh
git clone https://github.com/SunshineMoonGit/grass.git
cd grass
INPUT_ACCOUNTS=octocat node src/main.mjs
node src/main.mjs render
```

설정 이름을 대문자로 바꾸고 앞에 `INPUT_`을 붙이면 환경 변수로 사용할 수 있습니다. 예를 들어 `INPUT_THEME=aqua`로 색상을 바꿉니다. 실행 모드는 `node src/main.mjs` 뒤에 적습니다. 이 소스 저장소에서는 생성한 결과물을 Git이 무시합니다.

| 파일 | 내용 |
| --- | --- |
| `grass/activity.json` | 시간대, 소문자 아이디, 사용자 ID, 마지막 조회 성공일, 날짜별 커밋 수 |
| `grass/index.html` | 계정과 연도를 선택할 수 있는 달력 |
| `grass/all.svg` | 최신 연도부터 보여 주는 전체 달력 |
| `grass/recent.svg` | 오늘을 포함한 최근 365일의 달력과 주간 막대 |
| `grass/user-<login>.svg` | 한 계정의 전체 달력 |

### 달력에서 날짜별 기록 확인하기

브라우저로 `grass/index.html`을 열면 인터넷 없이도 볼 수 있습니다. 연도와 계정을 고른 뒤 날짜나 주간 막대를 누르면 계정별 커밋 수가 나옵니다. 방향키로 날짜를 이동하고 작은 화면에서는 가로로 밀어 이전 주를 볼 수 있습니다. 한 주는 월요일에 시작하며 선택한 연도 안의 날짜만 셉니다.

HTML에서는 기본 이름이 `Account 1`, `Account 2` 등으로 표시됩니다. 표시 이름을 유지하려면 오프라인으로 다시 그릴 때도 매번 같은 설정을 전달하세요. 아이디 순서를 바꿔도 이름은 각 아이디를 따라갑니다.

```sh
INPUT_LABELS='{"alice":"Personal Account","bob":"Work Account"}' node src/main.mjs render
```

정보 패널에서 계정별 마지막 조회 성공일을 볼 수 있습니다. 파일을 다시 열어도 새 기록을 가져오지는 않습니다. 갱신하려면 Grass를 다시 실행하세요. 오프라인으로 그릴 때는 저장된 마지막 조회일을 기준으로 합니다.

### 프로필에서 HTML 달력 연결하기

GitHub README는 [스크립트와 iframe을 제한](https://github.github.com/gfm/#disallowed-raw-html-extension-)합니다. 날짜를 선택할 수 있는 달력을 공유하려면 `grass/index.html`을 [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) 같은 정적 사이트의 루트에 게시하세요. 4단계의 `./grass/all.svg`를 게시한 페이지 주소로 바꾸면 됩니다.

HTML 파일에는 조회를 중단한 계정을 포함해 저장된 모든 계정의 표시 이름, 마지막 조회일, 일별 커밋 수가 들어 있습니다. 별도 토큰이나 JSON 파일은 필요 없습니다. SVG는 표시 이름을 지정하지 않으면 아이디를 보여 줍니다.

2단계의 워크플로는 SVG와 기록 파일만 저장합니다. HTML은 갱신할 때마다 별도로 게시해야 합니다. 기본 토큰으로 푸시하면 [브랜치 기반 Pages 빌드가 실행되지 않습니다](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).

## 이전 기록은 어떻게 유지되나요?

### 새 버전으로 전환할 때

기존 사용자는 워크플로의 `uses: SunshineMoonGit/grass@...` 줄을 위 예시의 같은 줄로 교체하세요. 계정 설정과 기존 기록 파일은 유지하세요.

- 프로필에는 커밋 기록만 표시합니다. 갱신에 실패한 계정과 마지막 성공일, 해결 방법은 **Actions → Update Grass → 해당 실행 → Summary**에서 확인하세요. 첫 조회에 실패하면 이전 기록이 없다고 표시합니다. 공개 저장소의 Actions 요약과 로그도 공개됩니다.
- 아이디를 바꾸면 설정의 기존 아이디를 새 아이디로 **교체**하세요. GitHub 사용자 ID가 같으면 이전 기록을 이어갑니다. 프로필의 이미지 경로도 바꾸고 더 이상 사용하지 않는 예전 SVG 파일은 직접 정리하세요.
- 첫 갱신과 조회 가능한 저장소 목록이 바뀐 때에는 전체 기록을 다시 읽습니다. 과거 커밋을 나중에 푸시한 경우에는 여전히 `mode: full`이 필요합니다.
- 변경을 감지하기 위해 계정마다 저장소 ID 목록의 해시값 하나를 기록 파일에 추가합니다. 원래 목록은 저장하지 않지만 목록이 바뀌었는지는 알 수 있습니다. 구버전은 새 필드를 읽지 못하므로 되돌리기 전에는 기존 기록 파일을 별도로 보관하세요.

### 집계 규칙

- 처음에는 전체 기록을 읽습니다. 이후에는 계정별로 마지막 조회 성공일의 7일 전부터 다시 읽습니다. 대상 저장소 목록은 매번 확인합니다.
- 한 계정에서 같은 커밋 ID는 한 번만 셉니다. 합산 달력은 날짜별로 계정들의 수치를 더하므로 두 계정에 모두 귀속된 커밋은 양쪽에 잡힐 수 있습니다.
- 계정별로 각 날짜에 확인한 가장 큰 값을 유지합니다. 같은 기록을 다시 가져와도 중복해서 더하지 않습니다. 커밋이 삭제되거나 접근 권한이 사라져도 수치는 줄지 않습니다. 단, 조회 대상이 완전히 바뀌면 이전과 새 저장소의 커밋을 정확히 합칠 수 없습니다.
- 오래된 커밋을 늦게 푸시하거나 이력을 수정한 경우, 소유자가 바뀌거나 접근 권한을 되찾은 경우에는 `mode: full`로 다시 조회하세요. 전체 조회도 과거 수치를 낮추지는 않습니다.
- 계정 조회를 중단하려면 `accounts`, `owners`, `tokens`에서 해당 계정을 빼세요. 모든 계정의 조회를 중단했다면 `render`를 사용하세요. **설정에서 계정을 지워도 이미 공개한 기록은 남습니다.**
- 조회에 실패한 계정은 마지막 성공 기록을 유지합니다. 모든 계정이 실패하면 기록을 교체하지 않고 종료합니다. 강제 종료 후 `grass/.update`가 남았다면 다른 갱신 작업이 실행 중인지 먼저 확인한 뒤 임시 폴더를 정리하세요.

오프라인 테스트는 `npm test`로 실행합니다. 자세한 예외 처리는 [집계 및 저장 규칙](docs/contract.md)을 참고하세요.
