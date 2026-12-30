const preview = document.querySelector('#preview')
const panel = document.querySelector('#profile-preview')
const bio = document.querySelector('#bio')
const notice = document.querySelector('#preview-status')
const owner = rows.querySelector('input')
const sample = calendar.closest('.scroll')
let pending

// README에서 글과 서식만 옮긴다. 원본 링크, 스크립트, 스타일, 이벤트는 실행하지 않는다.
const formatting = new Set('article div p span a strong b i em del s h1 h2 h3 h4 h5 h6 ul ol li br hr blockquote pre code kbd sub sup details summary table thead tbody tr th td picture'.split(' '))
const imageHosts = new Set(['raw.githubusercontent.com', 'camo.githubusercontent.com', 'user-images.githubusercontent.com', 'avatars.githubusercontent.com'])

function profileContent(html, login) {
  const template = document.createElement('template')
  template.innerHTML = html
  const content = document.createDocumentFragment()
  const base = 'https://raw.githubusercontent.com/' + login + '/' + login + '/HEAD/'

  function copy(source, parent) {
    for (const node of source.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.append(node.data)
        continue
      }
      const tag = node.localName
      if (tag === 'img') {
        const src = node.getAttribute('src')
        if (!src || !URL.canParse(src, base)) continue
        const url = new URL(src, base)
        if (url.href === base + 'grass/recent.svg' && !content.contains(sample)) {
          parent.append(sample)
          continue
        }
        if (url.protocol !== 'https:' || !imageHosts.has(url.hostname) || url.port || url.username || url.password) {
          parent.append(node.alt || '')
          continue
        }
        const image = document.createElement('img')
        image.alt = node.alt || ''
        image.referrerPolicy = 'no-referrer'
        image.loading = 'lazy'
        image.src = url.href
        parent.append(image)
      } else if (formatting.has(tag)) {
        const element = document.createElement(tag)
        parent.append(element)
        copy(node, element)
      }
    }
  }

  copy(template.content, content)
  if (!content.textContent.trim() && !content.querySelector('img')) return
  if (!content.contains(sample)) content.append(sample)
  return content
}

function hidePreview() {
  pending?.abort()
  pending = undefined
  panel.after(sample)
  bio.replaceChildren()
  panel.hidden = true
  preview.disabled = false
  preview.setAttribute('aria-expanded', 'false')
  preview.textContent = '내 README에서 미리보기'
  notice.textContent = ''
}

owner.addEventListener('input', hidePreview)
preview.addEventListener('click', async () => {
  if (!panel.hidden) return hidePreview()
  const login = readLogin(owner)
  if (!login) return
  const request = new AbortController()
  pending = request
  const timeout = setTimeout(() => request.abort(), 12000)
  preview.disabled = true
  notice.textContent = '공개 프로필 README를 불러오는 중입니다.'
  try {
    const response = await fetch('https://api.github.com/repos/' + login + '/' + login + '/readme', {
      headers: { Accept: 'application/vnd.github.html+json' },
      credentials: 'omit', signal: request.signal,
    })
    if (pending !== request) return
    if (response.status === 404) {
      notice.textContent = '공개 프로필 README를 찾지 못했습니다. 아이디를 확인하거나 샘플로 계속 진행하세요.'
      return
    }
    if (response.status === 429 || response.status === 403) {
      notice.textContent = 'GitHub에서 조회를 제한했습니다. 잠시 후 다시 시도하거나 샘플로 계속 진행하세요.'
      return
    }
    if (!response.ok || !response.headers.get('content-type')?.startsWith('application/vnd.github.html+json')) {
      throw new Error('Unexpected README response')
    }
    const html = await response.text()
    if (pending !== request) return
    const content = profileContent(html, login)
    if (!content) {
      notice.textContent = '미리 볼 README 내용이 없습니다. 샘플로 계속 진행하세요.'
      return
    }
    bio.replaceChildren(content)
    panel.querySelector('.filename').textContent = login + ' / README.md'
    panel.hidden = false
    preview.setAttribute('aria-expanded', 'true')
    preview.textContent = '미리보기 닫기'
    notice.textContent = '공개 README에 샘플 잔디를 넣었습니다. 원본은 그대로이며 일부 이미지와 서식은 생략됩니다.'
    sample.scrollIntoView({ block: 'center' })
  } catch {
    if (pending !== request) return
    hidePreview()
    notice.textContent = 'README를 불러오지 못했습니다. 다시 시도하거나 샘플로 계속 진행하세요.'
  } finally {
    clearTimeout(timeout)
    if (pending === request) {
      pending = undefined
      preview.disabled = false
    }
  }
})
