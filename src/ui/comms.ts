import type { Line, State } from '../core/types'

const lettersPerSecond = 46

export const speaking = ({ text }: Line) => text.length / lettersPerSecond
/** So lange bleibt eine Zeile stehen: Zeit zum Lesen neben dem Fliegen. */
export const duration = ({ text }: Line) => 1.7 + text.length * 0.056

/** Spielt Funkzeilen nacheinander ab. Weiß nichts von der Anzeige, damit Bildschirm und VR sie teilen. */
export class Comms {
  private queue: Line[] = []
  private age = 0
  current: Line | undefined

  constructor(private readonly started: (line: Line) => void = () => {}) {}

  push(lines: Line[]): void {
    this.queue.push(...lines)
    if (!this.current) this.skip()
  }

  /** Nimmt neue Funksprüche und Logbücher aus den Ereignissen eines Bildes auf. */
  receive(s: State): void {
    for (const event of s.events) {
      if (event.type === 'radio') this.push(s.level.radio?.[event.id ?? -1]?.lines ?? [])
      if (event.type === 'message' && event.who && event.text)
        this.push([{ who: event.who, text: event.text }])
    }
  }

  update(dt: number, urgent = false): void {
    if (!this.current) return
    this.age += dt
    // Unter Zeitdruck darf der Funk nicht hinterherhängen.
    if (this.age >= duration(this.current) * (urgent ? 0.7 : 1)) this.skip()
  }

  skip(): void {
    this.age = 0
    this.current = this.queue.shift()
    if (this.current) this.started(this.current)
  }

  /** Noch nicht gesprochene Zeilen, etwa wenn der Ausgang vor dem Funk erreicht ist. */
  drain(): Line[] {
    const rest = this.current ? [this.current, ...this.queue] : []
    this.clear()
    return rest
  }

  clear(): void {
    this.queue = []
    this.current = undefined
  }

  /** Bereits gesprochener Teil der Zeile. */
  get spoken(): string {
    return this.current?.text.slice(0, Math.ceil(this.age * lettersPerSecond)) ?? ''
  }
}
