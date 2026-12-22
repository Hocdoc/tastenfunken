import '@fontsource-variable/bricolage-grotesque'
import './style.css'
import './game/game.css'
import { mountHop } from './game/page'
import type { Mount } from './page'
import { Piano } from './piano'
import { Synth } from './synth'
import { mountVisualizer } from './visualizer'
import { mountWonder } from './wonder/page'

/** Dateiname jeder Seite und was sie belebt. Alle drei laden dieses Skript. */
const PAGES: Record<string, Mount> = {
  'index.html': mountVisualizer,
  'huepfer.html': mountHop,
  'klangwunder.html': mountWonder,
}

const piano = new Piano()
const synth = new Synth()
let leave = new AbortController()
let current = pageOf(location) ?? 'index.html'
let pending: AbortController | null = null

function mount(): void {
  leave = new AbortController()
  PAGES[current]!({ piano, synth, signal: leave.signal })
}

/** Der Dateiname, wenn die Adresse zu einer unserer Seiten gehört */
function pageOf(url: URL | Location): string | null {
  const folder = (path: string) => path.slice(0, path.lastIndexOf('/') + 1)
  if (url.origin !== location.origin || folder(url.pathname) !== folder(location.pathname)) return null
  const file = url.pathname.slice(folder(url.pathname).length) || 'index.html'
  return file in PAGES ? file : null
}

function scriptOf(page: Document): string | null | undefined {
  return page.querySelector('script[type="module"][src]')?.getAttribute('src')
}

/**
 * Wechselt die Seite, ohne sie neu zu laden: Nur der Inhalt wird getauscht. So bleibt das
 * Klavier verbunden, denn Bluetooth müsste man nach jedem Laden neu auswählen.
 */
async function show(url: URL, page: string, remember: boolean): Promise<void> {
  pending?.abort()
  const request = (pending = new AbortController())
  let next: Document
  try {
    const response = await fetch(url, { signal: request.signal })
    if (!response.ok) throw new Error(response.statusText)
    next = new DOMParser().parseFromString(await response.text(), 'text/html')
    // Seit dem Laden ist eine neue Version erschienen, deren HTML nicht zu diesem Skript passt.
    if (scriptOf(next) !== scriptOf(document)) throw new Error('outdated')
  } catch {
    // Von einem neueren Wechsel überholt? Sonst übernimmt der Browser und zeigt auch den Fehler.
    if (!request.signal.aborted) location.assign(url)
    return
  }
  if (request.signal.aborted) return
  leave.abort()
  if (remember) history.pushState(null, '', url)
  current = page
  document.title = next.title
  document.body.className = next.body.className
  document.body.replaceChildren(...next.body.childNodes)
  mount()
  // Vorleseprogramme und Tabulatortaste beginnen beim neuen Inhalt.
  const main = document.querySelector('main')!
  main.tabIndex = -1
  main.focus({ preventScroll: true })
}

document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
  if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const url = new URL(link.href)
  const page = pageOf(url)
  if (!page || page === current) return
  event.preventDefault()
  void show(url, page, true)
})

addEventListener('popstate', () => {
  const page = pageOf(location)
  if (page && page !== current) void show(new URL(location.href), page, false)
  else pending?.abort()
})

mount()
synth.prepare()
void piano.reconnect()
