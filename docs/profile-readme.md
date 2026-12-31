# GitHub 프로필 안에서 잔디를 어디까지 보여줄 수 있을까?

**같은 커밋 기록을 프로필에서는 한눈에 보고, 날짜를 자세히 살펴볼 때는 HTML에서 조작하는 방안**을 비교한다. 아래 시안은 실험이며 Grass의 집계 방식이나 배포 설정을 바꾸지 않는다.

## 같은 365일을 두 방식으로 보기

[3D 도시 시안 소스](commit-city.html) · [저장소 내려받기](https://github.com/SunshineMoonGit/grass/archive/refs/heads/main.zip)

압축을 풀고 `docs/commit-city.html`을 연다. 두 화면 모두 [샘플 SVG](preview.svg)의 가상 계정 두 개가 기록한 7,132개 커밋을 사용한다. 기간은 2025년 12월 31일부터 2026년 12월 30일까지다.

1. **3D 도시**에서 화면을 끌어 시점을 바꾼다. 건물 하나가 하루이고 커밋 수가 많을수록 높다.
2. 아래 달력에서 날짜를 고르면 해당 건물이 금색으로 바뀐다. 처음 선택한 2026년 10월 29일은 84건이다. 낮은 건물이 가려지면 시점을 바꾸거나 아래 숫자를 읽는다.
3. **기존 README**로 전환해 같은 기간의 활동 분포와 계정별 주간 막대를 비교한다.

<details>
<summary>이 문서 안에서 2D 샘플 펼치기</summary>

![가상 계정의 최근 365일 커밋 달력과 계정별 주간 막대](preview.svg)

</details>

3D 시안은 HTML의 Canvas와 JavaScript로 그린다. 이 파일을 GitHub에서 열면 소스가 보인다. 프로필에서 같은 조작이 된다는 뜻은 아니다.

## GitHub가 보여 주는 것과 방문자가 할 수 있는 일

GitHub는 사용자 이름과 같은 공개 저장소의 최상위 [README.md를 프로필에 표시](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)한다. GitHub가 Markdown을 화면으로 바꾸는 과정에서 [script와 iframe 등을 제한](https://github.github.com/gfm/#disallowed-raw-html-extension-)한다.

| 원하는 동작 | 방법 | 남는 제약 |
| --- | --- | --- |
| 계정별 기록 펼치기 | [details와 summary](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/organizing-information-with-collapsed-sections) 안에 계정별 SVG를 둔다. | 미리 만든 내용을 열고 닫는다. 새로 집계하지 않는다. |
| 그림 안에서 움직임 표현 | SVG 안에서 색과 높이를 애니메이션으로 바꾼다. [foreignObject](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/foreignObject)로 HTML 배치도 실험할 수 있다. | [이미지로 불러온 SVG](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/Scripting)는 내부 스크립트와 링크를 실행하지 않는다. foreignObject 표시 여부는 별도 검증이 필요하다. |
| 영역별 링크 연결 | SVG를 여러 장으로 나누고 각각 Markdown 링크로 감싼다. | 링크마다 이동하며 좁은 화면에서는 줄이 바뀔 수 있다. |
| 3D 모델 돌리기 | GitHub는 Markdown의 [ASCII STL 코드 블록](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams#creating-stl-3d-models)에 대화형 뷰어를 제공한다. | 프로필 첫 화면에서도 작동하는지 미확인이다. [gh-skyline](https://github.com/github/gh-skyline)은 바이너리 STL을 만들므로 그대로 코드 블록에 넣을 수 없다. 날짜 선택과 색상 연동도 별개다. |
| 방문자가 다음 상태 결정 | [커뮤니티 체스](https://github.com/timburgan/timburgan)는 방문자가 이슈를 등록하면 Actions가 다음 판을 기록한다. | 처리 시간이 걸리며 바뀐 판은 다른 방문자에게도 보인다. 개인별 필터에는 맞지 않는다. |
| 날짜 선택과 시점 회전을 연동 | [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)에 HTML을 게시하고 프로필 이미지에서 연결한다. | 프로필을 떠나며 게시할 데이터의 공개 범위를 결정해야 한다. |

## Grass를 README 편집기로 확장할까?

[GitHub Profile README Generator](https://github.com/rahuldkjain/github-profile-readme-generator)는 소개와 통계 카드를 만들고, [ReadmeGenerator](https://github.com/juanNH/ReadmeGenerator)는 기존 문서를 가져와 섹션을 재배치한다. [blog-post-workflow](https://github.com/gautamkrishnar/blog-post-workflow)는 지정한 구간에 최신 글을 자동으로 반영한다. 이 사례만으로 편집기 수요나 시장 규모를 판단할 수는 없다.

Grass에서 먼저 검토할 질문은 **회사 저장소 접근이 끝난 뒤에도 보존한 활동을 어떻게 다시 볼 것인가**다. Grass는 [계정별·날짜별 최댓값](contract.md)을 남긴다. 같은 날 12건을 확인하고 나중에 3건만 보이면 12건을 유지한다. 커밋별 내역이 없어 새로 보인 3건과 기존 12건의 중복 여부는 알 수 없다.

현재 Grass는 이미 같은 기록으로 SVG와 계정·연도를 선택하는 HTML을 만든다. 프로필에는 읽기 쉬운 SVG를 유지하고, 더 살펴보고 싶은 사람이 HTML을 열도록 연결하는 안을 먼저 제안한다. 범용 편집기 개발이나 저장소 분리는 결정하지 않았다.

## 공개 전에 확인할 것

- **설치와 조회를 구분한다.** [설치 페이지](index.html)는 설정 파일을 만든다. 사용자별 `grass/index.html`은 집계 결과다. 설치 페이지를 공개해도 개인 기록이 자동으로 게시되지는 않는다.
- **공개 범위를 확인한다.** 결과 HTML에는 조회를 중단한 계정까지 표시 이름과 일별 수치가 들어간다. 닉네임을 써도 공개 저장소에 올린 기록 파일의 계정 정보는 남는다.
- **프로필에서 직접 확인한다.** 작은 ASCII STL과 SVG 예시를 실제 프로필에서 먼저 확인한다. 3D 표시가 안 되거나 읽기 어려운 경우에도 2D 달력으로 활동을 확인할 수 있게 한다.
