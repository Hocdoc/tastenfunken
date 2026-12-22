/** Symbol aus der Sammlung am Anfang von index.html. */
export function createIcon(name: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.classList.add('icon')
  svg.ariaHidden = 'true'
  svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'use'))
  setIcon(svg, name)
  return svg
}

export function setIcon(container: Element, name: string): void {
  container.querySelector('use')!.setAttribute('href', `#icon-${name}`)
}

/** Beschriftet einen Knopf ohne Text: für Screenreader und als Hinweis beim Überfahren. */
export function setLabel(button: HTMLButtonElement, label: string): void {
  button.ariaLabel = label
  button.title = label
}
