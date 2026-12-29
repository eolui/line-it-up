/**
 * When the app started with Windows, the panel appears with the first match of a CS2 session and
 * goes away after the game does. The user's own show/hide always wins.
 */
export class AutoPanel {
  private matchSeen = false
  private shown = false

  /** A game update arrived. Returns true when the panel should be shown. */
  onGame(map: string | null, visible: boolean): boolean {
    if (map === null || this.matchSeen) return false
    this.matchSeen = true
    this.shown = !visible
    return this.shown
  }

  /** The user showed or hid the panel, so leave it alone for the rest of the session. */
  onUserToggle(): void {
    this.shown = false
  }

  /** Game data stopped. Returns true when the panel should be hidden again. */
  onGameGone(): boolean {
    const hide = this.shown
    this.matchSeen = false
    this.shown = false
    return hide
  }
}
