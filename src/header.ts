/** Dieselbe Grenze steht in style.css. */
const compact = matchMedia('(max-width: 900px), (max-height: 480px)')

/** Lässt ein Popover direkt unter seinem Knopf aufklappen. */
export function dropBelow(button: HTMLElement, menu: HTMLElement): void {
  menu.addEventListener('beforetoggle', () => {
    const { bottom, right } = button.getBoundingClientRect()
    menu.style.setProperty('--below-button', `${bottom + 8}px`)
    menu.style.right = `${Math.max(12, innerWidth - right - 60)}px`
  })
}

/**
 * Bedienleiste für kleine Bildschirme: Alles, was man nicht ständig braucht, zieht in das
 * Menü `#more` um. Auf großen Bildschirmen steht es wieder in der Leiste.
 */
export function setUpHeader(signal: AbortSignal): void {
  const byId = (id: string) => document.getElementById(id)
  const more = byId('more')!
  const secondary = document.querySelector<HTMLElement>('.secondary')!
  const actions = document.querySelector<HTMLElement>('.actions')!
  // Auswahl der Visualisierung und Liste der Spiele gibt es nur auf der Hauptseite.
  const picker = byId('picker')
  const games = byId('games')
  const gamesButton = byId('games-button')

  /** Macht aus einem Teil des Menüs wieder ein eigenes Aufklappmenü. */
  const detach = (menu: HTMLElement | null) => {
    if (!menu) return
    menu.popover = 'auto'
    menu.classList.add('dropdown')
    document.body.append(menu)
  }
  const embed = (menu: HTMLElement | null, place: (menu: HTMLElement) => void) => {
    if (!menu) return
    menu.popover = null
    menu.classList.remove('dropdown')
    place(menu)
  }

  const arrange = () => {
    if (compact.matches) {
      embed(picker, (menu) => more.append(menu))
      more.append(secondary)
      embed(games, (menu) => gamesButton!.after(menu))
    } else {
      if (more.matches(':popover-open')) more.hidePopover()
      actions.append(secondary)
      detach(picker)
      detach(games)
    }
  }
  arrange()
  compact.addEventListener('change', arrange, { signal })

  dropBelow(byId('more-button')!, more)
  more.addEventListener('click', (event) => {
    const target = event.target as Element
    // Wer mit den Pfeiltasten durch die Auswahl geht, löst auch Klicks aus. Dann bleibt das Menü offen.
    const chosen = event.detail > 0 && target.closest('label')
    if (chosen || target.closest('button:not([popovertarget])')) more.hidePopover()
  })
}
