import { setIcon, setLabel } from './icon'

export function setUpFullscreen(button: HTMLButtonElement, signal: AbortSignal): void {
  const update = () => {
    const full = document.fullscreenElement !== null
    setIcon(button, full ? 'shrink' : 'expand')
    setLabel(button, full ? 'Vollbild beenden' : 'Vollbild')
  }
  button.hidden = !document.fullscreenEnabled
  button.addEventListener('click', () => {
    void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
  })
  document.addEventListener('fullscreenchange', update, { signal })
  update()
}
