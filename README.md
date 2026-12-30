# Grass

**한국어** · [English](README.en.md)

여러 GitHub 계정의 커밋을 한 달력에 모아 프로필에 보여줍니다. 달력을 누르면 연도별 전체 기록을 볼 수 있습니다.

![두 계정의 예시 데이터로 만든 커밋 달력](docs/preview.svg)

## 내 프로필에 잔디 추가하기

**내 공개 저장소만 집계한다면 GitHub에서 복사해서 붙여 넣기만 하면 됩니다.** 프로그램을 설치하거나 개인 토큰을 만들 필요가 없습니다.

### 1. 내 프로필 저장소 열기

GitHub 아이디가 `alice`라면 `github.com/alice/alice`를 엽니다. 이미 [프로필 README](https://docs.github.com/ko/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)가 있다면 그 저장소에서 바로 2단계로 넘어가세요.

저장소가 없다면 [새 저장소 만들기](https://github.com/new)에서 다음과 같이 설정하세요.

- **Owner**에서 본인 계정을 선택합니다.
- **Repository name**에 본인의 GitHub 아이디를 그대로 입력합니다.
- **Public**을 선택하고 **Add README**를 켠 뒤 **Create repository**를 누릅니다.

### 2. 잔디를 갱신할 파일 만들기

내 프로필 저장소에서 **Add file → Create new file**을 누릅니다. 파일 이름 칸에 아래 경로를 통째로 붙여 넣으세요.

```text
.github/workflows/grass.yml
```

아래 내용을 편집 칸에 그대로 붙여 넣으세요. **아이디는 자동으로 들어갑니다.** **Commit changes**를 눌러 기본 브랜치에 저장하세요.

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
      - uses: SunshineMoonGit/grass@30a8ca701ba1efe75b1b57f1300ad7feccff8f8a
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

비공개 저장소나 조직의 커밋도 포함하려면 [접근 권한 설정](#접근-권한-설정)을 참고하세요.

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

## 접근 권한 설정

공개 저장소만 본다면 이 단계는 건너뛰세요. GitHub가 제공하는 [기본 토큰](https://docs.github.com/en/actions/concepts/security/github_token)으로는 다른 비공개 저장소를 읽을 수 없습니다.

### 회사 계정으로 조직의 비공개 저장소 포함하기

아래 예시는 개인 계정 `alice`의 공개 저장소와 회사 계정 `bob`이 `example-org`에서 작성한 커밋을 합칩니다.

1. `bob` 계정으로 필요한 저장소만 읽을 수 있는 [토큰](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)을 준비합니다.
2. 프로필 저장소의 **Settings → Secrets and variables → Actions → Secrets**에서 **New repository secret**을 누릅니다.
3. 이름을 `BOB_READ_TOKEN`으로 입력하고 **Secret** 칸에 토큰을 붙여 넣어 저장합니다. **토큰 값은 README나 워크플로 파일에 쓰지 마세요.**
4. 2단계의 `with:` 부분 전체를 아래 예시로 바꿉니다. `alice`, `bob`, `example-org`를 실제 이름으로 바꾸고 `with:`의 기존 들여쓰기를 유지하세요. 저장 후 **Update Grass**를 다시 실행합니다.

```yaml
with:
  accounts: alice, bob
  owners: '{"bob":["example-org"]}'
  tokens: |
    {"bob": ${{ toJSON(secrets.BOB_READ_TOKEN) }}}
```

`owners`를 지정하면 해당 계정은 목록에 적힌 소유자의 저장소만 조회합니다. 위 예시에서는 `bob` 본인 소유의 저장소는 제외됩니다. 조직 이름도 공개할 수 없다면 `owners` 값 전체를 [Actions 비밀값](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)에 저장하세요. 토큰을 사용하는 워크플로에서는 [커밋 ID로 버전을 고정한 액션](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions)을 사용하세요.

### 한 계정으로 개인 저장소와 조직 저장소를 함께 조회하기

세분화된 토큰(fine-grained token)은 소유자 한 명 또는 조직 한 곳을 대상으로 합니다. 아래처럼 소유자별 토큰을 각각 비밀값으로 저장하면 `bob`의 개인 저장소와 조직 저장소 기록을 한 계정으로 합칠 수 있습니다.

```yaml
with:
  accounts: alice, bob
  tokens: |
    {
      "alice": ${{ toJSON(secrets.ALICE_READ_TOKEN) }},
      "bob": {
        "bob": ${{ toJSON(secrets.BOB_READ_TOKEN) }},
        "example-org": ${{ toJSON(secrets.BOB_ORG_READ_TOKEN) }}
      }
    }
```

이 방식에서는 토큰 옆에 소유자를 적었으므로 `bob`의 `owners`는 생략하세요. 두 토큰 모두 `bob`이 발급해야 합니다. 한 곳이라도 조회에 실패하면 `bob`의 이전 기록과 마지막 갱신일을 유지합니다. `alice`는 별도로 갱신할 수 있습니다. 비밀값이 없거나 설정 형식이 잘못되면 조회 전에 실행을 중단합니다.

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

- 처음에는 전체 기록을 읽습니다. 이후에는 계정별로 마지막 조회 성공일의 7일 전부터 다시 읽습니다. 대상 저장소 목록은 매번 확인합니다.
- 한 계정에서 같은 커밋 ID는 한 번만 셉니다. 합산 달력은 날짜별로 계정들의 수치를 더하므로 두 계정에 모두 귀속된 커밋은 양쪽에 잡힐 수 있습니다.
- 계정별로 각 날짜에 확인한 가장 큰 값을 유지합니다. 같은 기록을 다시 가져와도 중복해서 더하지 않습니다. 커밋이 삭제되거나 접근 권한이 사라져도 수치는 줄지 않습니다. 단, 조회 대상이 완전히 바뀌면 이전과 새 저장소의 커밋을 정확히 합칠 수 없습니다.
- 오래된 커밋을 늦게 푸시하거나 이력을 수정한 경우, 소유자가 바뀌거나 접근 권한을 되찾은 경우에는 `mode: full`로 다시 조회하세요. 전체 조회도 과거 수치를 낮추지는 않습니다.
- 계정 조회를 중단하려면 `accounts`, `owners`, `tokens`에서 해당 계정을 빼세요. 모든 계정의 조회를 중단했다면 `render`를 사용하세요. **설정에서 계정을 지워도 이미 공개한 기록은 남습니다.**
- 조회에 실패한 계정은 마지막 성공 기록을 유지합니다. 모든 계정이 실패하면 기록을 교체하지 않고 종료합니다. 강제 종료 후 `grass/.update`가 남았다면 다른 갱신 작업이 실행 중인지 먼저 확인한 뒤 임시 폴더를 정리하세요.

오프라인 테스트는 `npm test`로 실행합니다. 자세한 예외 처리는 [집계 및 저장 규칙](docs/contract.md)을 참고하세요.
