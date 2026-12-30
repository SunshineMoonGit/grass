function workflow(accounts, labels, theme) {
  // 닉네임의 작은따옴표와 달러 기호가 YAML이나 Actions 식으로 해석되지 않게 한다.
  const names = JSON.stringify(labels).replaceAll("'", "''").replaceAll('$', '\\u0024')
  const labelLine = names === '{}' ? '' : "\n          labels: '" + names + "'"
  return `name: Update Grass
on:
  push:
    paths: ['.github/workflows/grass.yml']
  workflow_dispatch:
  schedule:
    - cron: '17 0 * * *'

permissions:
  contents: write

concurrency: grass-calendar

jobs:
  update:
    if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: SunshineMoonGit/grass@82a4a2f109ac3a8be7c33adddf68d4480da58b8e
        with:
          accounts: '${accounts.join(', ')}'${labelLine}
          timezone: Asia/Seoul
          theme: ${theme}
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
`
}

const form = document.querySelector('#setup')
const calendar = document.querySelector('#calendar')
const result = document.querySelector('#result')
const error = document.querySelector('#error')
const rows = document.querySelector('#accounts')
const add = document.querySelector('#add')

function invalidate() {
  result.hidden = true
  error.textContent = ''
}

form.addEventListener('input', invalidate)
add.addEventListener('click', () => {
  invalidate()
  const row = rows.firstElementChild.cloneNode(true)
  row.querySelector('span').textContent = '추가 GitHub 아이디'
  const [login, nickname] = row.querySelectorAll('input')
  login.value = nickname.value = ''
  login.placeholder = 'work-account'
  nickname.placeholder = '예) 회사 계정'
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.textContent = '삭제'
  remove.addEventListener('click', () => {
    row.remove()
    invalidate()
    add.focus()
  })
  row.append(remove)
  rows.append(row)
  login.focus()
})

form.elements.theme.forEach(radio => {
  radio.addEventListener('change', () => {
    calendar.src = 'themes/' + radio.value + '.svg'
    calendar.alt = radio.labels[0].textContent.trim() + ' 테마의 365일 샘플 달력'
  })
})

function invalid(field, message) {
  error.textContent = message
  field.focus()
}

function readLogin(field) {
  const name = field.value.trim().replace(/^@/, '')
  if (name.length > 39 || !/^[a-z0-9]+(?:-[a-z0-9]+)*(?:_[a-z0-9]{3,8})?$/i.test(name)) {
    return invalid(field, 'GitHub 아이디를 확인하세요. 프로필 주소 대신 아이디만 입력하세요.')
  }
  return name
}

form.addEventListener('submit', event => {
  event.preventDefault()
  invalidate()
  const accounts = []
  const labels = {}
  const seen = new Set()
  for (const row of rows.children) {
    const [field, nickname] = row.querySelectorAll('input')
    const name = readLogin(field)
    if (!name) return
    if (seen.has(name.toLowerCase())) {
      return invalid(field, '이미 추가한 아이디입니다. 다른 아이디를 입력하거나 이 줄을 삭제하세요.')
    }
    seen.add(name.toLowerCase())
    accounts.push(name)
    if (nickname.value.trim()) labels[name] = nickname.value.trim()
  }
  const yaml = workflow(accounts, labels, form.elements.theme.value)
  const profile = document.querySelector('#profile')
  const repo = 'https://github.com/' + accounts[0] + '/' + accounts[0]
  profile.href = repo
  profile.textContent = accounts[0] + '/' + accounts[0] + ' ↗'
  document.querySelector('#actions').href = repo + '/actions/workflows/grass.yml'
  document.querySelector('#readme').href = repo + '#readme'
  document.querySelector('#yaml').textContent = yaml
  document.querySelector('#download').href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(yaml)
  result.hidden = false
  result.querySelector('h2').focus({ preventScroll: true })
  result.scrollIntoView()
})

const feedback = document.querySelector('#status')
let timer
for (const button of result.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const target = document.getElementById(button.dataset.copy)
    try {
      await navigator.clipboard.writeText(target.textContent)
      feedback.textContent = '복사했습니다.'
    } catch {
      if (target.parentElement.matches('details')) target.parentElement.open = true
      window.getSelection().selectAllChildren(target)
      feedback.textContent = '선택된 내용을 직접 복사하세요.'
    }
    clearTimeout(timer)
    timer = setTimeout(() => { feedback.textContent = '' }, 3000)
  })
}
