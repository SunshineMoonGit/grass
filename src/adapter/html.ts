import type { Archive, Account } from '../domain/activity.ts'
import { readFileSync } from 'node:fs'

export type PageData = { accounts: (Pick<Account, 'through' | 'days'> & { label: string })[]; endDate: string; timeZone: string }

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

export function renderPage(archive: Archive, endDate: string, labels: Map<string, string>) {
  // Never embed archive keys or GitHub IDs in the portable page.
  const accounts = Object.entries(archive.accounts).map(([name, { through, days }], index) => ({
    label: labels.get(name)?.trim() ?? `Account ${index + 1}`, through, days,
  }))
  const data = JSON.stringify({ accounts, endDate, timeZone: archive.timeZone } satisfies PageData).replaceAll('<', '\\u003c')

  return `<!doctype html>
<html lang="ko" data-mode="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="여러 GitHub 계정에서 작성한 커밋을 일별 잔디와 주간 막대로 살펴봅니다.">
<title>잔디 · Grass</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='1' y='17' width='8' height='13' rx='3' fill='%2361cf88'/%3E%3Crect x='12' y='9' width='8' height='21' rx='3' fill='%231bb67a'/%3E%3Crect x='23' y='2' width='8' height='28' rx='3' fill='%23048a64'/%3E%3C/svg%3E">
<style>
${read('./web/page.css')}
</style>
</head>
<body>
<header class="header">
 <h1 class="logo" aria-label="Grass 잔디">
  <svg aria-hidden="true" viewBox="0 0 32 32">
   <rect x="1" y="17" width="8" height="13" rx="3" fill="#73d88f"/>
   <rect x="12" y="9" width="8" height="21" rx="3" fill="#20b576"/>
   <rect x="23" y="2" width="8" height="28" rx="3" fill="#079169"/>
  </svg>grass
 </h1>
 <div class="tools">
  <span class="asOf"><time id="asOf"></time> 기준 <span class="tz"></span></span>
  <button id="theme" class="ibtn" aria-label="화면 테마"></button><button id="about" class="ibtn" aria-label="데이터와 사용법" title="데이터와 사용법"></button></div>
</header>
<main><noscript>이 파일은 JavaScript가 켜진 브라우저에서 볼 수 있어요.</noscript></main>
<dialog aria-labelledby="infoHeading">
 <div class="spread"><h2 id="infoHeading">커밋 집계 기준</h2><button id="close" class="ibtn" aria-label="닫기"></button></div>
 <p>포크를 제외한 저장소의 기본 브랜치에서 작성한 커밋을 계정별로 더했어요. 이슈와 리뷰는 포함하지 않아요.</p>
 <p class="small">계정별 마지막 집계일과 누적 커밋</p>
 <div id="sourceInfo"></div>
 <p>잔디 한 칸을 누르면 하루, 그 아래 막대를 누르면 한 주의 계정별 커밋 수를 볼 수 있어요. 방향키로도 이동할 수 있어요.</p>
 <p class="note">이 페이지는 파일을 만들 때 저장된 기록을 보여줘요. 주간 막대는 월요일부터 일요일까지, 연초와 연말에는 해당 연도에 속하는 날짜만 더했어요.</p>
</dialog>
<script id="data" type="application/json">${data}</script>
<script type="module">
${read('../domain/timeline.js')}
${read('./web/page.js')}
</script>
</body>
</html>
`
}
