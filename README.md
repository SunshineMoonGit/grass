# Grass

**한국어** · [English](README.en.md)

개인 계정과 회사 계정의 커밋을 **하나의 달력**에 모아 GitHub 프로필에 보여줍니다.

- **기록 보존** · 저장소 접근 권한이 사라져도 이미 집계한 기록은 내 저장소에 남습니다.
- **자동 갱신** · GitHub Actions가 매일 한국 시간 오전 9시 17분에 갱신을 요청합니다.
- **계정별 보기** · 최근 365일, 연도별 전체 기록, 계정별 달력을 볼 수 있습니다.

[![가상 계정 두 개의 커밋 달력과 주간 막대](docs/preview.svg)](docs/preview.svg)

[빠른 시작](#빠른-시작) · [테마](#테마) · [토큰 설정](#토큰-설정) · [문제 해결](#문제-해결) · [집계 기준](#집계-기준) · [참고 자료](#참고-자료)

## 빠른 시작

**공개 저장소만** 집계한다면 [소스](https://github.com/SunshineMoonGit/grass/archive/refs/heads/main.zip)를 내려받아 압축을 풀고 `docs/index.html`을 여세요.

1. 프로필 아이디를 입력하고 **내 README에서 미리보기**를 누르세요. GitHub에서 첫 계정의 공개 README를 읽어 샘플 잔디를 표시합니다. 원본은 바뀌지 않습니다.
2. 테마와 계정별 닉네임을 정하고 **설치 파일 만들기**를 누르세요. 실제 커밋은 설치 후 집계합니다.

아래는 직접 설정하는 방법입니다.

### 1. 프로필 저장소 열기

GitHub 아이디가 `alice`라면 `github.com/alice/alice`를 엽니다. 이미 [프로필 README](https://docs.github.com/ko/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)가 있다면 그 저장소를 사용하세요.

<details>
<summary>프로필 저장소가 아직 없어요</summary>

1. [새 저장소 만들기](https://github.com/new)에서 **Owner**를 본인 계정으로 선택하세요.
2. **Repository name**에 GitHub 아이디를 그대로 입력하세요.
3. **Public**을 선택하고 **Add README**를 켜세요.
4. **Create repository**를 누르세요.

</details>

### 2. 내게 맞는 설정 고르기

처음이라면 **A**로 시작하세요. 설치할 프로그램도, 발급할 토큰도 없습니다.

| 집계할 저장소 | 복사할 파일 | 토큰 수 |
| --- | --- | --- |
| **A** · 내 공개 저장소 | [3단계의 코드](#3-파일-저장하기) | 없음 |
| **B** · 내 비공개 저장소도 포함 | [한 계정용](docs/workflows/private.yml) | 1개 |
| **C** · 개인 계정과 회사 계정이 각각 소유한 저장소 | [두 계정용](docs/workflows/work.yml) | 2개 |
| **D** · 두 계정과 회사 조직이 소유한 저장소 | [조직 포함](docs/workflows/organizations.yml) | 3개 |

- **두 계정 모두 공개 기록만** 원하면 A로 설치하고 [두 번째 계정을 추가](#공개-계정-추가)하세요.
- **회사 조직의 기록만** 추가하려면 D에서 회사 계정용 토큰을 빼세요. 개인용과 조직용 **2개**면 됩니다.
- **B·C·D**는 [토큰 설정](#토큰-설정)을 먼저 마치고 3단계로 돌아오세요.

> [!IMPORTANT]
> 공개 프로필에 올리면 별칭을 써도 **실제 아이디, 사용자 ID, 날짜별 커밋 수**가 공개됩니다.
> 회사 기록은 공개 허가를 받은 범위에서만 사용하세요. 설정에서 계정을 빼도 기존 기록은 남습니다.
> 공개 저장소에서는 Actions 로그도 공개됩니다. 조직 이름을 숨기려면 D 설정에서 `GRASS_WORK_ORG`를 사용하세요.

### 3. 파일 저장하기

프로필 저장소에서 **Add file → Create new file**을 누르고 파일 이름에 아래 경로를 붙여 넣으세요.

```text
.github/workflows/grass.yml
```

<details>
<summary><strong>A · 공개 저장소용 코드 펼치기</strong> — 아이디를 바꾸지 않고 그대로 복사하세요.</summary>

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
      - uses: SunshineMoonGit/grass@c71edc9fb95d2d8f7d85dc36296a82255376fd38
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

</details>

1. A는 위 코드를, B·C·D는 선택한 파일의 전체 내용을 편집 칸에 붙여 넣으세요.
2. **Commit changes**를 눌러 기본 브랜치에 저장하세요.

### 4. 실행하고 결과 확인하기

1. **Actions → Update Grass**를 여세요.
2. **Run workflow**를 누르고 기본 브랜치를 유지한 채 **Run workflow**를 한 번 더 누르세요.
3. 실행이 끝나면 두 곳을 확인하세요.

| 확인할 곳 | 확인할 내용 |
| --- | --- |
| **Actions → 해당 실행 → Summary** | 계정별 경고를 확인하세요. 실행 로그에서 `Skipped accounts`를 검색하면 빠진 계정을 볼 수 있습니다. |
| **Code → grass → recent.svg** | 달력이 열리고 예상한 계정이 모두 보이는지 확인하세요. |

> [!NOTE]
> **일부 계정 조회에 실패하면** 성공한 계정은 저장하고 실패한 계정은 이전 기록을 유지합니다. 실행 요약에서 실패한 계정을 확인하세요.
> GitHub가 접근할 수 없는 저장소를 조용히 제외할 수도 있으니, 비공개 기록은 커밋한 날짜를 하나 골라 비교하세요.

### 5. README에 달력 넣기

프로필 저장소의 `README.md`를 열고 연필 아이콘을 누르세요. 원하는 위치에 아래 한 줄을 붙여 넣고 **Commit changes**로 저장하세요.

```md
[![최근 365일 커밋 기록](./grass/recent.svg)](./grass/all.svg)
```

프로필에서 최근 365일의 잔디가 보이면 설치가 끝났습니다. 이미지를 누르면 전체 기록이 열립니다.

## 테마

| GitHub · `github` | Aqua · `aqua` |
| --- | --- |
| [![초록색 잔디](docs/themes/github.svg)](docs/themes/github.svg) | [![민트색 잔디](docs/themes/aqua.svg)](docs/themes/aqua.svg) |
| **Bloom** · `bloom` | **Constellation** · `constellation` |
| [![커밋 수에 따라 피어나는 꽃](docs/themes/bloom.svg)](docs/themes/bloom.svg) | [![활동이 많은 날을 잇는 별자리](docs/themes/constellation.svg)](docs/themes/constellation.svg) |

[3단계](#3-파일-저장하기)의 `theme: github`에서 `github`를 원하는 테마 이름으로 바꾸세요. 예를 들어 `theme: bloom`은 커밋이 많을수록 큰 꽃을 피웁니다.

- **적용 범위** · 최근 365일, 연도별 전체 기록, 계정별 SVG 달력에 적용됩니다.
- **움직임** · 열 때 한 번만 재생합니다. 기기에서 동작 줄이기를 켜면 완성된 달력이 바로 보입니다.

## 토큰 설정

공개 기록만 조회한다면 이 단계는 건너뛰세요. **필요한 행만** 골라 토큰을 하나씩 만들고 저장하세요.

| 용도 | 로그인 계정 | Resource owner | Secret 이름 |
| --- | --- | --- | --- |
| B·C·D 개인용 | 개인 | 개인 계정 | `GRASS_PERSONAL_TOKEN` |
| C·D 회사 계정용 | 회사 | 회사 계정 | `GRASS_WORK_TOKEN` |
| D 조직용 | 회사 | 회사 조직 | `GRASS_ORG_TOKEN` |

### 읽기 전용 토큰 발급

표에 적힌 계정으로 로그인한 뒤 [Fine-grained token 발급 화면](https://github.com/settings/personal-access-tokens/new?name=Grass&contents=read)을 여세요.

1. **Token name**과 **Expiration**을 정하세요.
2. **Resource owner**에서 표에 적힌 소유자를 선택하세요.
3. **Repository access → Only select repositories**에서 필요한 비공개 저장소만 고르세요.
4. **Permissions → Repositories → Contents**를 **Read-only**로 지정하세요. 기본 **Metadata** 읽기 권한은 유지하세요.
5. **Generate token**을 누르고 값을 복사하세요.

조직용 토큰이 **Pending**이면 [관리자 승인](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) 전까지 공개 기록만 보일 수 있습니다.

### 프로필 저장소에 저장

1. 개인 계정으로 돌아가 프로필 저장소의 **Settings → Secrets and variables → Actions**를 여세요.
2. **Secrets → New repository secret**을 누르세요.
3. **Name**에 표의 Secret 이름을, **Secret**에 토큰 값을 넣고 **Add secret**을 누르세요.

> [!WARNING]
> 토큰 값은 **Secrets**에만 넣으세요. Variables, YAML, README에 넣지 마세요.
> 설정 파일의 `contents: write`는 프로필에 달력을 저장하는 GitHub 기본 토큰에만 필요합니다.

### 파일별 수정 사항

- **[B · 한 계정](docs/workflows/private.yml)** — 수정할 부분이 없습니다.
- **[C · 두 계정](docs/workflows/work.yml)** — `alice`를 개인 아이디로, `bob`을 회사 아이디로 모두 바꾸세요.
- **[D · 조직 포함](docs/workflows/organizations.yml)** — C와 같이 바꾼 뒤 `example-org`를 조직 아이디로 바꾸세요.

<details>
<summary>D · 회사 계정이 직접 소유한 저장소는 제외하려면</summary>

`GRASS_WORK_TOKEN`을 만들지 않아도 됩니다. 회사 아이디로 바꿨다면 `bob` 대신 해당 아이디를 찾으세요. 아래 `GRASS_WORK_TOKEN` 한 줄만 지우고 `GRASS_ORG_TOKEN` 줄은 남겨 두세요.

```yaml
                "bob": ${{ toJSON(secrets.GRASS_WORK_TOKEN) }},
```

</details>

<details>
<summary>D · 조직 이름도 공개하지 않으려면</summary>

1. `GRASS_WORK_ORG`라는 Secret에 조직 아이디를 저장하세요.
2. 따옴표까지 포함한 `"example-org"`를 `${{ toJSON(secrets.GRASS_WORK_ORG) }}`로 바꾸세요.

</details>

[3단계로 돌아가 파일 저장하기 →](#3-파일-저장하기)

## 공개 계정 추가

1. A로 설치한 `.github/workflows/grass.yml`에서 `accounts:` 한 줄을 아래 두 줄로 바꾸세요.
2. `alice`와 `bob`을 실제 아이디로 모두 바꾸세요. 두 줄은 `theme:`와 들여쓰기를 맞추세요.
3. 저장 후 **Update Grass**를 다시 실행하세요.

```yaml
          accounts: alice, bob
          labels: '{"alice":"Personal Account","bob":"Work Account"}'
```

`labels`는 달력의 표시 이름만 바꿉니다. 파일 이름과 기록 파일에는 실제 아이디가 남습니다.

<details>
<summary>프로필에서 계정별 달력도 펼쳐 보려면</summary>

5단계에서 넣은 이미지 아래에 붙여 넣으세요. 경로의 `alice`와 `bob`은 실제 아이디를 **소문자**로 적으세요.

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

</details>

## 문제 해결

| 증상 | 먼저 확인할 곳 |
| --- | --- |
| **Run workflow**가 보이지 않음 | Actions 활성화 여부와 [기본 브랜치의 워크플로 파일](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) |
| **Save the archive and calendars** 실패 | `contents: write` 설정과 기본 브랜치의 푸시 허용 여부 |
| 이미지가 깨짐 | 프로필 저장소에 `grass/recent.svg`가 있는지와 5단계의 이미지 경로 |
| 기록 파일 오류 | `grass/activity.json`에 중복된 계정이나 날짜가 있는지 확인하세요. 원본을 백업한 뒤 마지막 정상 버전과 비교하세요. |
| 인증 실패 | Secret 이름과 토큰 만료일. 만료됐다면 같은 Secret의 값만 교체하세요. |
| 권한 부족 또는 비공개 기록 누락 | 토큰의 소유자, 선택한 저장소, 조직 승인 상태 |
| 요청 한도 또는 네트워크 오류 | 제한이 풀릴 때까지 기다리거나 [GitHub 상태](https://www.githubstatus.com/)를 확인한 후 다시 실행하세요. |

<details>
<summary>예전 커밋이 빠졌거나 늦게 병합됐어요</summary>

매달 첫 갱신 때 전체 기록을 다시 읽습니다. 그 전에 확인하려면 아래 순서로 실행하세요.

1. `theme:` 바로 아래 같은 깊이에 `mode: full`을 추가하세요.
2. **Update Grass**를 한 번 실행하고 계정별 결과를 확인하세요.
3. 성공하면 `mode: full` 줄을 지우세요. `grass/activity.json`은 그대로 두세요.

</details>

<details>
<summary>GitHub 기본 잔디와 수치가 달라요</summary>

Grass는 포크를 제외한 저장소의 기본 브랜치에서 본인이 작성한 커밋을 셉니다. 기본 설정에서는 내가 소유한 공개 저장소만 조회합니다. 이슈, 리뷰, PR은 따로 세지 않으며 GitHub 기본 잔디는 그대로 유지됩니다.

</details>

## 집계 기준

- **첫 실행** · 조회 가능한 전체 이력을 읽습니다. 조회할 수 있는 저장소 목록이 바뀌면 전체를 다시 읽습니다.
- **일일 갱신** · 같은 달에는 계정별 마지막 성공일의 7일 전부터 읽습니다. 달이 바뀌면 성공할 때까지 전체를 다시 조회합니다. [예약 실행](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)은 늦어질 수 있습니다.
- **중복 처리** · 한 계정 안에서는 같은 커밋을 한 번만 셉니다. 두 계정 모두에 귀속된 커밋은 합산할 때 두 번 잡힐 수 있습니다.
- **기록 보존** · 계정별로 각 날짜의 최댓값을 유지합니다. 같은 날 처음 3건, 다음에 2건을 확인했다면 3건이 남습니다.
- **집계 한계** · 조회 대상이 완전히 바뀌면 두 기록의 합집합을 복원할 수 없습니다. 전체 조회로도 과거 수치는 낮아지지 않습니다.
- **실패 처리** · 실패한 계정은 마지막 성공 기록을 유지합니다. 일부만 실패해도 저장 단계가 끝난 뒤 Actions에 실패로 표시됩니다. 전부 실패하면 파일을 갱신하지 않습니다.

## 참고 자료

<details>
<summary>예약 시간, 계정 변경, 버전 업데이트</summary>

- **수동 실행만 사용** · `schedule:`과 `- cron:` 두 줄을 지우세요.
- **아이디 변경** · 설정의 기존 아이디를 새 아이디로 교체하세요. 사용자 ID가 같으면 기록이 이어집니다. 이미지 경로를 바꾸고 이전 SVG를 정리하세요.
- **조회 중단** · `accounts`, `owners`, `tokens`에서 해당 계정을 빼세요. 모두 중단하면 `render`를 사용하세요. 기존 기록은 남습니다.
- **버전 업데이트** · `grass/activity.json`을 백업한 뒤 `uses: SunshineMoonGit/grass@...` 줄만 3단계의 최신 예시로 교체하세요. 구버전은 새 기록 형식을 읽지 못합니다.
- **공개 범위** · 기록 파일에는 계정별 저장소 ID 목록의 해시값이 있어 목록의 변경 여부를 알 수 있습니다. 저장소 이름, 커밋 ID, 메시지, 토큰은 저장하지 않습니다. 공개 저장소의 Actions 요약과 로그도 공개됩니다.
- **강제 종료** · 다른 갱신 작업이 없는지 확인한 뒤 남은 `grass/.update` 임시 폴더를 정리하세요.

</details>

<details>
<summary>설정 목록과 기본값</summary>

`labels`, `owners`, `tokens`의 같은 JSON 객체 안에 같은 키를 두 번 쓰면 조회 전에 중단합니다. 대소문자만 다른 키나 소유자 목록에 반복된 아이디도 중복입니다.

| 입력값 | 설명 |
| --- | --- |
| `accounts` | 기업 관리 계정(`mona-cat_octo`)을 포함한 GitHub 아이디입니다. 여러 개는 쉼표, 공백 또는 줄바꿈으로 구분합니다. |
| `labels` | HTML과 SVG 달력에 표시할 이름을 아이디별로 지정하는 JSON입니다. |
| `owners` | 계정별로 조회할 저장소 소유자 목록입니다. 기본값은 각 계정 본인입니다. |
| `token` | 공개 저장소 조회용 공통 토큰입니다. Actions에서는 `github.token`, 로컬에서는 `GH_TOKEN`을 기본으로 씁니다. |
| `tokens` | 비공개 저장소를 포함할 때 계정별 또는 계정과 소유자별로 지정하는 읽기 토큰입니다. |
| `timezone` | 커밋 작성일을 정하는 IANA 시간대입니다. 새 기록의 기본값은 `Asia/Seoul`이며 기존 기록의 시간대는 바꿀 수 없습니다. |
| `theme` | [SVG 테마](#테마)입니다. 기본값은 `github`입니다. |
| `mode` | 기본값 `update`는 최근 기록을 갱신하고, `full`은 전체를 다시 조회하며, `render`는 저장한 기록만으로 달력을 다시 그립니다. |

</details>

<details>
<summary>내 컴퓨터에서 실행하고 HTML 달력 공유하기</summary>

프로필에만 적용한다면 이 단계는 필요 없습니다. 로컬에서는 [Node.js 24.2 이상](https://nodejs.org/api/esm.html#importmetamain)을 사용하세요. 별도 패키지 설치는 필요 없습니다.

비밀값 관리 도구로 GitHub 토큰을 `GH_TOKEN` 환경 변수에 설정한 뒤 `octocat`을 본인 아이디로 바꾸세요. 여러 계정은 쉼표로 구분합니다.

```sh
git clone https://github.com/SunshineMoonGit/grass.git
cd grass
INPUT_ACCOUNTS=octocat node dist/src/main.js
node dist/src/main.js render
```

- **결과 보기** · 브라우저에서 `grass/index.html`을 여세요. 생성한 파일은 이 소스 저장소의 Git 추적 대상에서 제외됩니다.
- **색상 변경** · 설정 이름을 대문자로 쓰고 앞에 `INPUT_`을 붙이세요. 예를 들어 `INPUT_THEME=aqua`로 설정합니다.
- **실행 모드** · `node dist/src/main.js` 뒤에 `update`, `full`, `render` 중 하나를 적으세요.

| 파일 | 내용 |
| --- | --- |
| `grass/activity.json` | 시간대, 소문자 아이디, 사용자 ID, 마지막 조회 성공일, 날짜별 커밋 수 |
| `grass/index.html` | 계정과 연도를 선택할 수 있는 달력 |
| `grass/all.svg` | 최신 연도부터 보여 주는 전체 달력 |
| `grass/recent.svg` | 오늘을 포함한 최근 365일의 달력과 주간 막대 |
| `grass/user-<login>.svg` | 한 계정의 전체 달력 |

### 날짜별 기록 확인

- **탐색** · 연도와 계정을 고르고 날짜나 주간 막대를 누르세요. 인터넷 없이도 볼 수 있습니다.
- **이동** · 키보드 방향키를 사용하거나 작은 화면에서 좌우로 미세요.
- **주간 합계** · 월요일부터 일요일까지 선택한 연도에 속하는 날짜만 셉니다.

HTML에서는 기본 이름이 `Account 1`, `Account 2` 등으로 표시됩니다. 표시 이름을 유지하려면 오프라인으로 다시 그릴 때도 매번 같은 설정을 전달하세요. 아이디 순서를 바꿔도 이름은 각 아이디를 따라갑니다.

```sh
INPUT_LABELS='{"alice":"Personal Account","bob":"Work Account"}' node dist/src/main.js render
```

정보 패널에서 계정별 마지막 조회 성공일을 볼 수 있습니다. 파일을 다시 열어도 새 기록을 가져오지는 않습니다. 갱신하려면 Grass를 다시 실행하세요. 오프라인으로 그릴 때는 저장된 마지막 조회일을 기준으로 합니다.

### 프로필에서 HTML 달력 연결하기

GitHub README는 [스크립트와 iframe을 제한](https://github.github.com/gfm/#disallowed-raw-html-extension-)합니다.

1. `grass/index.html`을 [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) 같은 정적 사이트의 루트에 게시하세요.
2. 5단계의 `./grass/all.svg`를 게시한 페이지 주소로 바꾸면 됩니다.

HTML 파일에는 조회를 중단한 계정을 포함해 저장된 모든 계정의 표시 이름, 마지막 조회일, 일별 커밋 수가 들어 있습니다. 별도 토큰이나 JSON 파일은 필요 없습니다. SVG는 표시 이름을 지정하지 않으면 아이디를 보여 줍니다.

3단계의 워크플로는 SVG와 기록 파일만 저장합니다. HTML은 갱신할 때마다 별도로 게시해야 합니다. 기본 토큰으로 푸시하면 [브랜치 기반 Pages 빌드가 실행되지 않습니다](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).

</details>

개발할 때는 `npm ci` 후 `npm test`로 컴파일과 테스트를 실행하세요. 배포할 때는 `dist/src`도 함께 커밋하세요. [코드 구조](docs/architecture.md)와 [집계 및 저장 규칙](docs/contract.md)에서 예외 처리 기준을 확인하세요.
