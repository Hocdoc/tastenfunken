import { createIcon, setLabel } from './icon'
import { recordingStore, type Recording } from './recording'

const dateFormat = new Intl.DateTimeFormat('de-AT', { dateStyle: 'medium', timeStyle: 'short' })

export function formatDuration(seconds: number): string {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** Liste der gespeicherten Aufnahmen: abspielen, umbenennen, löschen. */
export class RecordingsDialog {
  private readonly dialog = document.getElementById('recordings') as HTMLDialogElement
  private readonly list = document.getElementById('recordings-list')!
  private readonly empty = document.getElementById('recordings-empty')!
  private readonly notice = document.getElementById('recordings-notice')!
  private readonly onPlay: (recording: Recording) => void
  /** Aufnahme, für die kein Platz war. Wird nach dem Löschen einer anderen erneut gespeichert. */
  private unsaved: Recording | null = null

  constructor(onPlay: (recording: Recording) => void) {
    this.onPlay = onPlay
  }

  open(notice = ''): void {
    this.show(notice)
    if (!this.dialog.open) this.dialog.showModal()
  }

  add(recording: Recording): void {
    this.unsaved = recording
    this.open(this.saveUnsaved() ? 'Aufnahme gespeichert.' : FULL)
  }

  private saveUnsaved(): boolean {
    if (!this.unsaved) return true
    try {
      recordingStore.save(this.unsaved)
      this.unsaved = null
      return true
    } catch {
      return false
    }
  }

  private show(notice: string): void {
    const recordings = recordingStore.list()
    if (this.unsaved) recordings.unshift(this.unsaved)
    this.notice.textContent = notice
    this.empty.hidden = recordings.length > 0
    this.list.replaceChildren(...recordings.map((r) => this.row(r)))
  }

  private row(recording: Recording): HTMLLIElement {
    const row = document.createElement('li')

    const name = document.createElement('input')
    name.value = recording.name
    name.ariaLabel = 'Name der Aufnahme'
    name.maxLength = 80
    name.addEventListener('change', () => {
      name.value = recording.name = name.value.trim() || recording.name
      if (recording === this.unsaved) return
      try {
        recordingStore.save(recording)
      } catch {
        this.notice.textContent = FULL
      }
    })

    const details = document.createElement('span')
    details.textContent = `${dateFormat.format(recording.created)}, ${formatDuration(recording.seconds)} Min.`

    const play = document.createElement('button')
    play.type = 'button'
    play.className = 'play-button'
    play.append(createIcon('play'))
    setLabel(play, 'Abspielen')
    // Sonst bekäme das Namensfeld den Fokus und am Handy ginge die Tastatur auf.
    play.autofocus = true
    play.addEventListener('click', () => {
      this.dialog.close()
      this.onPlay(recording)
    })

    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'remove-button'
    const offer = () => {
      delete remove.dataset.asked
      remove.replaceChildren(createIcon('trash'))
      setLabel(remove, 'Löschen')
    }
    offer()
    remove.addEventListener('click', () => {
      if (!remove.dataset.asked) {
        remove.dataset.asked = 'yes'
        remove.textContent = 'Endgültig löschen'
        setLabel(remove, 'Endgültig löschen')
        return
      }
      if (recording === this.unsaved) this.unsaved = null
      else recordingStore.remove(recording.id)
      this.show(this.saveUnsaved() ? 'Aufnahme gelöscht.' : FULL)
      this.dialog.querySelector<HTMLElement>('form button')!.focus()
    })
    // Wer es sich anders überlegt, soll nicht versehentlich löschen.
    remove.addEventListener('blur', offer)

    row.append(name, details, play, remove)
    return row
  }
}

const FULL = 'Der Speicher des Browsers ist voll oder gesperrt. Lösche ältere Aufnahmen, dann wird die neue gespeichert. Bis dahin bleibt sie nur erhalten, solange die Seite offen ist.'
