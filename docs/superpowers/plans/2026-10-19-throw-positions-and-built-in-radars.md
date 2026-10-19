# Throw Positions and Built-in Radars Implementation Plan

> **Note:** The implementation differs from this plan in places (see the spec, which is authoritative): pinning lives inside `saveSpots`/`saveLineupWithSpot` and is taken back on failure; there is no `pinBuiltinRadar`; map status reads 'radar added'.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a landing spot with several lineups show their throw positions on the radar to pick from, ship Valve's radar images for 10 maps, and add Cache (v0.1.4).

**Architecture:** An optional `from` point on each lineup, a shared ordering and chip-grouping module, and a new `throws` view in the pure overlay reducer and model with its own renderer. Built-in radars live in `resources/radars`. The library falls back to them when a map has no own `radar.png` (flagged `radarBuiltIn`), and editor writes pin the built-in radar into the library before they add the first spot.

**Tech Stack:** Existing stack (Electron 44, React 19, TypeScript 5.9, Vitest).

**Spec:** `docs/superpowers/specs/2026-10-19-throw-positions-and-built-in-radars-design.md`

**Conventions:**
- Repo `~/Documents/cs2-lineups`, branch `build/v1`.
- Stage only your files, by explicit path (never `git add -A` or `.`). Never amend; check `git log -1` after committing. Don't push.
- Run prettier (`npx prettier --write <files>`) on the files you touch. No emojis anywhere.
- Launch Electron only with `env -u ELECTRON_RUN_AS_NODE`.
- Read the current file before editing it. The snippets below show intent and must be merged into the real code (names, imports and existing behavior win when they differ).
- Every task ends with `npx vitest run` and `npm run typecheck` passing.

---

### Task T1: Throw point in the lineup data

**Files:**
- Modify: `src/shared/types.ts` (add `ThrowPoint`, optional `Lineup.from`)
- Modify: `src/main/library/validate.ts` (`parseLineup` reads `from`)
- Test: `src/main/library/validate.test.ts`, `src/main/library/library.test.ts`

- [ ] **Step 1: Write failing tests.**

`validate.test.ts` (reuse the file's valid-lineup helper; call it `valid()` here):
```ts
describe('parseLineup from', () => {
  it('has no from when the key is absent', () => {
    const r = parseLineup(valid())
    expect(r.ok && 'from' in r.value).toBe(false)
  })
  it('keeps a valid from', () => {
    const r = parseLineup({ ...valid(), from: { x: 0.25, y: 0.75 } })
    expect(r.ok && r.value.from).toEqual({ x: 0.25, y: 0.75 })
  })
  it.each([
    ['not an object', 'mid'],
    ['missing y', { x: 0.2 }],
    ['out of range', { x: 1.2, y: 0.5 }],
    ['not finite', { x: Number.NaN, y: 0.5 }]
  ])('rejects from that is %s', (_label, from) => {
    expect(parseLineup({ ...valid(), from })).toEqual({
      ok: false,
      error: 'from must be an object with x and y between 0 and 1'
    })
  })
})
```

`library.test.ts` (reuse the file's helpers for a temp root, a radar, a spot and the two images; adapt names):
```ts
it('saves, loads and clears a throw point', async () => {
  const saved = await saveLineup(root, 'de_mirage', { ...fields, spotId: 'window', from: { x: 0.3, y: 0.6 } }, images)
  let snap = await loadLibrary(root)
  expect(snap.maps.de_mirage.lineups[0].from).toEqual({ x: 0.3, y: 0.6 })
  await saveLineup(root, 'de_mirage', { ...fields, spotId: 'window' }, {}, saved.id)
  snap = await loadLibrary(root)
  expect(snap.maps.de_mirage.lineups[0].from).toBeUndefined()
})
```

- [ ] **Step 2: Run them and confirm they fail.** `npx vitest run src/main/library`

- [ ] **Step 3: Implement.**
  - `types.ts`:
    ```ts
    /** A point on the radar, as fractions (0-1) of the image width and height. */
    export interface ThrowPoint {
      x: number
      y: number
    }
    ```
    and in `Lineup`, after `note`:
    ```ts
      /** Where the player stands to throw; absent when not set. */
      from?: ThrowPoint
    ```
  - `validate.ts`, in `parseLineup` after the note check (`inUnitRange` already exists in the file; move it above `parseLineup` if needed):
    ```ts
    let from: ThrowPoint | undefined
    if (data.from !== undefined) {
      if (!isObject(data.from) || !inUnitRange(data.from.x) || !inUnitRange(data.from.y)) {
        return fail('from must be an object with x and y between 0 and 1')
      }
      from = { x: data.from.x, y: data.from.y }
    }
    ```
    and add `...(from ? { from } : {})` to the returned value. JSON writing already uses the parsed value, so `from` is written when set and left out when not.
  - `LineupFields` and `LineupInput` derive from `Lineup`, so they carry `from` with no change.

- [ ] **Step 4: Run the tests and the typecheck.** `npx vitest run` and `npm run typecheck`.

- [ ] **Step 5: Commit** `src/shared/types.ts src/main/library/validate.ts src/main/library/validate.test.ts src/main/library/library.test.ts` with message "Lineups: optional throw point".

---

### Task T2: Spot lineup order and throw chips

**Files:**
- Create: `src/shared/throws.ts`
- Modify: `src/shared/pins.ts` (`pinsOnPage` becomes generic)
- Test: `src/shared/throws.test.ts`

- [ ] **Step 1: Write failing tests** in `src/shared/throws.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { makeLineup, mirage } from './test-fixtures'
import { spotLineups, throwChips } from './throws'

const W = (id: string, title: string, from?: { x: number; y: number }) =>
  makeLineup({ id, spotId: 'window', title, ...(from ? { from } : {}) })

describe('spotLineups', () => {
  it('puts lineups with a point first in reading order, then the rest by title', () => {
    const map = mirage({
      lineups: [
        W('a', 'Alpha'),
        W('b', 'Bravo', { x: 0.8, y: 0.1 }),
        W('c', 'Charlie', { x: 0.2, y: 0.12 }),
        W('d', 'Delta', { x: 0.1, y: 0.9 }),
        W('e', 'Aardvark')
      ]
    })
    expect(spotLineups(map, 'T', 'smoke', 'window').map((l) => l.id)).toEqual([
      'c', 'b', 'd', 'e', 'a'
    ])
  })
  it('filters by side, type and spot', () => {
    const map = mirage()
    expect(spotLineups(map, 'T', 'smoke', 'window').map((l) => l.id)).toEqual(['w2', 'w1'])
    expect(spotLineups(map, 'CT', 'smoke', 'window')).toEqual([])
    expect(spotLineups(undefined, 'T', 'smoke', 'window')).toEqual([])
  })
  it('breaks ties on title, then id', () => {
    const map = mirage({
      lineups: [W('z', 'Same', { x: 0.5, y: 0.5 }), W('y', 'Same', { x: 0.5, y: 0.5 })]
    })
    expect(spotLineups(map, 'T', 'smoke', 'window').map((l) => l.id)).toEqual(['y', 'z'])
  })
})

describe('throwChips', () => {
  it('groups markers closer than the gap into the first one', () => {
    const chips = throwChips([
      { n: 1, label: 'A', x: 0.5, y: 0.5 },
      { n: 2, label: 'B', x: 0.51, y: 0.51 },
      { n: 3, label: 'C', x: 0.9, y: 0.1 }
    ])
    expect(chips).toEqual([
      { ns: [1, 2], labels: ['A', 'B'], x: 0.5, y: 0.5 },
      { ns: [3], labels: ['C'], x: 0.9, y: 0.1 }
    ])
  })
  it('keeps markers at or beyond the gap apart', () => {
    expect(
      throwChips([
        { n: 1, label: 'A', x: 0.1, y: 0.1 },
        { n: 2, label: 'B', x: 0.13, y: 0.1 }
      ])
    ).toHaveLength(2)
  })
})
```
In `mirage()` the window lineups are `w2` "Window from top mid" and `w1` "Window from spawn", with no points, so they sort by title: `w2`, then `w1`.

- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/shared/throws.test.ts`

- [ ] **Step 3: Implement** `src/shared/throws.ts`:
```ts
import { lineupsFor, ROW_BANDS } from './pins'
import type { LineupRecord, MapData, Side, UtilityType } from './types'

export interface ThrowMarker {
  /** 1-9 within the page. */
  n: number
  label: string
  x: number
  y: number
}

export interface ThrowChip {
  ns: number[]
  labels: string[]
  x: number
  y: number
}

/** Markers closer than this (in radar fractions) share one chip. */
export const CHIP_GAP = 0.03

const band = (y: number): number => Math.min(ROW_BANDS - 1, Math.max(0, Math.floor(y * ROW_BANDS)))

function byThrowOrder(a: LineupRecord, b: LineupRecord): number {
  if (a.from && !b.from) return -1
  if (!a.from && b.from) return 1
  if (a.from && b.from) {
    const d = band(a.from.y) - band(b.from.y) || a.from.x - b.from.x
    if (d !== 0) return d
  }
  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
}

/** The lineups of one landing spot, in the order the throw view numbers them. */
export function spotLineups(
  map: MapData | undefined,
  side: Side,
  type: UtilityType,
  spotId: string
): LineupRecord[] {
  return lineupsFor(map, side, type, spotId).sort(byThrowOrder)
}

/** Groups markers so numbers never cover each other; chips form in marker order. */
export function throwChips(markers: ThrowMarker[], gap = CHIP_GAP): ThrowChip[] {
  const chips: ThrowChip[] = []
  for (const m of markers) {
    const near = chips.find((c) => Math.hypot(c.x - m.x, c.y - m.y) < gap)
    if (near) {
      near.ns.push(m.n)
      near.labels.push(m.label)
    } else {
      chips.push({ ns: [m.n], labels: [m.label], x: m.x, y: m.y })
    }
  }
  return chips
}
```
In `pins.ts`, make `pinsOnPage` generic so it can page throw entries too (existing callers keep working):
```ts
export function pinsOnPage<T>(items: T[], page: number): T[] {
  return items.slice(page * PINS_PER_PAGE, page * PINS_PER_PAGE + PINS_PER_PAGE)
}
```

- [ ] **Step 4: Run the tests and the typecheck.**

- [ ] **Step 5: Commit** `src/shared/throws.ts src/shared/throws.test.ts src/shared/pins.ts` with message "Throw positions: spot order and chips".

---

### Task T3: Throw view in the overlay reducer

**Files:**
- Modify: `src/shared/overlay-state.ts`
- Test: `src/shared/overlay-state.test.ts`

- [ ] **Step 1: Write failing tests** (merge into the existing describe blocks; reuse its `snap`/`visibleState` style helpers):
```ts
const three = mirage({
  lineups: [
    makeLineup({ id: 'w1', spotId: 'window', title: 'From spawn', from: { x: 0.5, y: 0.9 } }),
    makeLineup({ id: 'w2', spotId: 'window', title: 'From top mid', from: { x: 0.6, y: 0.3 } }),
    makeLineup({ id: 'w3', spotId: 'window', title: 'Mid smoke' }),
    makeLineup({ id: 'j1', spotId: 'jungle', title: 'Jungle' })
  ]
})
// Pins in reading order for T smoke: 1 Jungle (y 0.1), 2 Window (y 0.45).

it('opens a spot with one lineup directly', () => {
  const s = reduceOverlay(radarState(), { kind: 'openPin', n: 1 }, snapshotOf(three))
  expect(s).toMatchObject({ view: 'lineup', spotId: 'jungle', lineupIndex: 0 })
})
it('opens the throw view for a spot with several lineups', () => {
  const s = reduceOverlay(radarState(), { kind: 'openPin', n: 2 }, snapshotOf(three))
  expect(s).toMatchObject({ view: 'throws', spotId: 'window', throwPage: 0 })
})
it('opens a lineup from the throw view in spot order', () => {
  const throws = { ...radarState(), view: 'throws' as const, spotId: 'window' }
  // Order: w2 (y 0.3), w1 (y 0.9), w3 (no point).
  const s = reduceOverlay(throws, { kind: 'openPin', n: 3 }, snapshotOf(three))
  expect(s).toMatchObject({ view: 'lineup', spotId: 'window', lineupIndex: 2 })
  expect(reduceOverlay(throws, { kind: 'openPin', n: 4 }, snapshotOf(three))).toBe(throws)
})
it('back goes lineup -> throws -> radar and keeps the radar page', () => {
  const lineup = { ...radarState(), page: 0, view: 'lineup' as const, spotId: 'window', lineupIndex: 2 }
  const throws = reduceOverlay(lineup, { kind: 'back' }, snapshotOf(three))
  expect(throws).toMatchObject({ view: 'throws', spotId: 'window', throwPage: 0 })
  expect(reduceOverlay(throws, { kind: 'back' }, snapshotOf(three))).toMatchObject({
    view: 'radar', spotId: null, page: 0
  })
})
it('back from a one-lineup spot goes to the radar', () => {
  const lineup = { ...radarState(), view: 'lineup' as const, spotId: 'jungle' }
  expect(reduceOverlay(lineup, { kind: 'back' }, snapshotOf(three)).view).toBe('radar')
})
```
And with a fixture of 11 window lineups (`Array.from({ length: 11 }, (_, i) => makeLineup({ id: \`w${String(i).padStart(2, '0')}\`, spotId: 'window', title: \`W ${String(i).padStart(2, '0')}\` }))`):
- `nextPage` in the throw view goes 0 -> 1 -> 0;
- `openPin 2` on `throwPage: 1` opens `lineupIndex: 10`;
- `back` from `lineupIndex: 10` returns `throwPage: 1`;
- reconcile clamps `throwPage: 5` to 1.
Reconcile in the throw view: with only `w1` left the state becomes `view: 'lineup', lineupIndex: 0`; with no window lineups it becomes the radar.
`cycleType` and a `game` map change from the throw view go to the radar with `throwPage: 0`; while `callouts` is true, `openPin`/`nextPage`/`back` in the throw view return the same state.
`initialOverlayState` has `throwPage: 0`.

- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/shared/overlay-state.test.ts`

- [ ] **Step 3: Implement** in `overlay-state.ts`:
  - `export type OverlayView = 'radar' | 'throws' | 'lineup'`; `OverlayState.throwPage: number` with a doc comment ("Page of the throw view; the radar `page` is kept separately"); `initialOverlayState` sets `throwPage: 0`.
  - `toRadar` also sets `throwPage: 0`. Add:
    ```ts
    const toRadarKeepPage = (s: OverlayState): OverlayState => ({
      ...s, view: 'radar', spotId: null, lineupIndex: 0, throwPage: 0
    })
    ```
  - Use `spotLineups` (from `./throws`) instead of `lineupsFor(…, spotId)` for every per-spot count.
  - `reconcileOverlay`: the no-radar early return also requires `state.throwPage === 0`. Add before the lineup branch:
    ```ts
    if (next.view === 'throws') {
      const total = next.spotId ? spotLineups(map, next.side, next.type, next.spotId).length : 0
      if (total === 0) next = toRadarKeepPage(next)
      else if (total === 1) next = { ...next, view: 'lineup', lineupIndex: 0, throwPage: 0 }
      else if (next.throwPage > pageCount(total) - 1) next = { ...next, throwPage: pageCount(total) - 1 }
    }
    ```
  - `openPin`:
    ```ts
    case 'openPin': {
      if (!mapData) return s
      if (s.view === 'radar') {
        const spot = pinsOnPage(pinSpots(mapData, s.side, s.type), s.page)[event.n - 1]
        if (!spot) return s
        const total = spotLineups(mapData, s.side, s.type, spot.id).length
        return total >= 2
          ? { ...s, view: 'throws', spotId: spot.id, lineupIndex: 0, throwPage: 0 }
          : { ...s, view: 'lineup', spotId: spot.id, lineupIndex: 0 }
      }
      if (s.view === 'throws' && s.spotId) {
        const total = spotLineups(mapData, s.side, s.type, s.spotId).length
        const index = s.throwPage * PINS_PER_PAGE + event.n - 1
        return index < total ? { ...s, view: 'lineup', lineupIndex: index } : s
      }
      return s
    }
    ```
  - `nextPage`: keep the radar branch; add the throw-view branch:
    ```ts
    if (s.view === 'throws' && s.spotId && mapData) {
      const pages = pageCount(spotLineups(mapData, s.side, s.type, s.spotId).length)
      return pages <= 1 ? s : { ...s, throwPage: (s.throwPage + 1) % pages }
    }
    ```
  - `back`:
    ```ts
    case 'back': {
      if (s.view === 'throws') return toRadarKeepPage(s)
      if (s.view !== 'lineup') return s
      const total = s.spotId ? spotLineups(mapData, s.side, s.type, s.spotId).length : 0
      return total >= 2
        ? { ...s, view: 'throws', throwPage: Math.floor(s.lineupIndex / PINS_PER_PAGE), lineupIndex: 0 }
        : toRadarKeepPage(s)
    }
    ```
  - Fix every `OverlayState` literal in tests and elsewhere (`throwPage: 0`) so the typecheck passes.

- [ ] **Step 4: Run the tests and the typecheck.**

- [ ] **Step 5: Commit** `src/shared/overlay-state.ts src/shared/overlay-state.test.ts` (plus any other file you had to touch for `throwPage`) with message "Overlay: throw view state".

---

### Task T4: Throw view model and text

**Files:**
- Modify: `src/shared/overlay-model.ts`, `src/shared/overlay-text.ts`
- Test: `src/shared/overlay-model.test.ts`, `src/shared/overlay-text.test.ts`

- [ ] **Step 1: Write failing tests.**

`overlay-model.test.ts` (with the `three` fixture from T3, or a local copy):
```ts
it('builds the throws body with markers and unplaced entries', () => {
  const state = { ...visible('de_mirage'), view: 'throws' as const, spotId: 'window' }
  const m = buildOverlayModel(state, snapshotOf(three), 'live', prefs)
  expect(m.body).toEqual({
    kind: 'throws',
    radarUrl: 'lineup://library/de_mirage/radar.png?v=1',
    spot: { name: 'Window', x: 0.5, y: 0.45 },
    markers: [
      { n: 1, label: 'From top mid', x: 0.6, y: 0.3 },
      { n: 2, label: 'From spawn', x: 0.5, y: 0.9 }
    ],
    unplaced: [{ n: 3, label: 'Mid smoke' }],
    page: 0,
    pageCount: 1,
    total: 3
  })
})
it('numbers the second page from 1', () => { /* 11-lineup fixture, throwPage 1: markers/unplaced n are 1 and 2, page 1, pageCount 2 */ })
it('uses spot order in the lineup view', () => {
  const state = { ...visible('de_mirage'), view: 'lineup' as const, spotId: 'window', lineupIndex: 0 }
  const m = buildOverlayModel(state, snapshotOf(three), 'live', prefs)
  expect(m.body.kind === 'lineup' && m.body.lineup.title).toBe('From top mid')
})
```
Adapt `visible`, `prefs` and the status value to the file's existing helpers.

`overlay-text.test.ts`:
```ts
it('throw view: header, hints, paging and blank keys', () => {
  const t = overlayText(model({ body: throwsBody({ total: 3, pageCount: 1 }) }))
  expect(t.context).toEqual({ label: 'Window', count: '3 lineups' })
  expect(t.hints.map((h) => h.label)).toEqual(['open', 'back', 'callouts', 'hide'])
  const paged = overlayText(model({ body: throwsBody({ total: 11, pageCount: 2 }) }))
  expect(paged.hints.map((h) => h.label)).toEqual(['open', 'more', 'back', 'callouts', 'hide'])
  const blank = overlayText(model({ body: throwsBody({ total: 3, pageCount: 1 }), hints: { ...HINTS, back: '' } }))
  expect(blank.hints.map((h) => h.label)).toEqual(['open', 'callouts', 'hide'])
})
```
Write a small `throwsBody` helper in the test that fills the other fields.

- [ ] **Step 2: Run and confirm they fail.**

- [ ] **Step 3: Implement.**
  - `overlay-model.ts`:
    ```ts
    export interface ThrowsBody {
      kind: 'throws'
      radarUrl: string
      spot: { name: string; x: number; y: number }
      markers: ThrowMarker[]
      unplaced: { n: number; label: string }[]
      page: number
      pageCount: number
      total: number
    }
    ```
    Add `| ThrowsBody` to `OverlayBody` and import `ThrowMarker`, `spotLineups` from `./throws`. In `buildBody`, use `spotLineups` for the lineup view's list. Before the lineup-view branch:
    ```ts
    if (state.view === 'throws' && state.spotId) {
      const list = spotLineups(map, state.side, state.type, state.spotId)
      const spot = map.spots.find((s) => s.id === state.spotId)
      if (list.length >= 2 && spot) {
        const markers: ThrowMarker[] = []
        const unplaced: { n: number; label: string }[] = []
        pinsOnPage(list, state.throwPage).forEach((l, i) => {
          if (l.from) markers.push({ n: i + 1, label: l.title, x: l.from.x, y: l.from.y })
          else unplaced.push({ n: i + 1, label: l.title })
        })
        return {
          kind: 'throws',
          radarUrl: radarUrl(state.map, map.radarVersion),
          spot: { name: spot.name, x: spot.x, y: spot.y },
          markers,
          unplaced,
          page: state.throwPage,
          pageCount: pageCount(list.length),
          total: list.length
        }
      }
    }
    ```
    (T7 switches both radar URLs in this file to `mapRadarUrl(map)`.)
  - `overlay-text.ts`, in `buildText`, a new branch next to the lineup branch:
    ```ts
    } else if (body.kind === 'throws') {
      context = { label: body.spot.name, count: `${body.total} lineups` }
      list.length = 0
      list.push({ key: hints.pins, label: 'open' })
      if (body.pageCount > 1) list.push({ key: hints.nextPage, label: 'more' })
      list.push({ key: hints.back, label: 'back' })
      list.push({ key: hints.callouts, label: 'callouts' })
    }
    ```
    The existing tail adds `hide` and `overlayText` drops blank keys.

- [ ] **Step 4: Run the tests and the typecheck.** The renderer will not handle `throws` yet; that is T5. If the typecheck complains about an exhaustive switch in the renderer, render nothing for `throws` there for now.

- [ ] **Step 5: Commit** the four files with message "Overlay: throw view model and hints".

---

### Task T5: Throw view renderer and sample data

**Files:**
- Create: `src/renderer/src/overlay/ThrowsView.tsx`
- Modify: `src/renderer/src/overlay/OverlayApp.tsx`, `src/renderer/src/overlay/overlay.css`
- Modify: `scripts/make-sample-library.mjs` (throw points for Window)

- [ ] **Step 1: Write the component.**
```tsx
import type { ThrowsBody } from '@shared/overlay-model'
import { throwChips } from '@shared/throws'

const at = (p: { x: number; y: number }): React.CSSProperties => ({
  left: `${p.x * 100}%`,
  top: `${p.y * 100}%`
})

/** The landing spot, numbered throw positions with lines to it, and entries without a position. */
export function ThrowsView({ body }: { body: ThrowsBody }): React.JSX.Element {
  const chips = throwChips(body.markers)
  return (
    <div className="throws">
      <div className="radar-wrap">
        <div className="radar">
          <img src={body.radarUrl} alt="" />
          <svg className="throw-lines" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            {chips.map((c) => (
              <line key={c.ns[0]} x1={c.x} y1={c.y} x2={body.spot.x} y2={body.spot.y} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          <div className="pin-layer">
            <span className="throw-target" style={at(body.spot)} />
          </div>
          <div className="pin-layer">
            {chips.map((c) => (
              <span key={c.ns[0]} className={c.x > 0.7 ? 'pin-label label-left' : 'pin-label'} style={at(c)}>
                {c.labels.join(' / ')}
              </span>
            ))}
          </div>
          <div className="pin-layer">
            {chips.map((c) => (
              <span key={c.ns[0]} className="pin-dot throw-chip" style={at(c)}>
                {c.ns.join(' ')}
              </span>
            ))}
          </div>
        </div>
      </div>
      {body.unplaced.length > 0 && (
        <ul className="unplaced">
          {body.unplaced.map((u) => (
            <li key={u.n}>
              <span className="pin-dot inline">{u.n}</span> {u.label}
              <span className="muted"> {'·'} no position</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
```
- [ ] **Step 2: Wire it** in `OverlayApp.tsx`: `{body.kind === 'throws' && <ThrowsView body={body} />}`. The type tabs stay visible in the throw view (F7 works there).

- [ ] **Step 3: CSS** in `overlay.css` (match the existing palette):
```css
.throws {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  min-width: 0;
}
.throw-lines {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.throw-lines line {
  stroke: rgba(227, 232, 236, 0.85);
  stroke-width: 2px;
  stroke-dasharray: 4 3;
}
.throw-target {
  position: absolute;
  width: 18px;
  height: 18px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 3px solid #f0a64a;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.6);
}
.pin-dot.throw-chip {
  width: auto;
  min-width: 22px;
  padding: 0 6px;
  border-radius: 11px;
}
.pin-dot.inline {
  position: static;
  display: inline-flex;
  transform: none;
  vertical-align: middle;
}
.unplaced {
  list-style: none;
  margin: 4px 0 0;
  padding: 0 4px;
  font-size: 12px;
  display: grid;
  gap: 4px;
}
```
- [ ] **Step 4: Sample data.** In `scripts/make-sample-library.mjs`, give lineups an optional `from` and write it into `lineup.json` when set. Window (pin 7 in reading order for T smoke) gets: "Window smoke" `from: { x: 0.62, y: 0.32 }`, "Window from top mid" `from: { x: 0.63, y: 0.33 }` (close, so they share a chip), a new "Window from spawn" `from: { x: 0.85, y: 0.36 }`, and a new "Window from palace" with no `from`. Keep every other lineup as it is.

- [ ] **Step 5: Visual check.** Run `node scripts/make-sample-library.mjs --use` (run the app once first if it asks), then capture:
```bash
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/t5 CS2L_CAPTURE_GAME=de_mirage:T CS2L_CAPTURE_ACTIONS=pin7 npm run dev
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/t5-single CS2L_CAPTURE_GAME=de_mirage:T CS2L_CAPTURE_ACTIONS=pin1 npm run dev
```
(`<scratchpad>` is the session scratchpad path given in your prompt; read `src/main/dev-capture.ts` for the exact behavior.) View `overlay.png` from each: the first shows the radar with an orange target on Window, a "1 2" chip, a "3" chip, dashed lines to the target, and "4 Window from palace · no position" under the radar. The header reads "Window · 4 lineups". The second shows the Palace lineup directly. Fix layout problems before committing.

- [ ] **Step 6: Commit** the component, `OverlayApp.tsx`, `overlay.css` and the script with message "Overlay: throw view".

---

### Task T6: Editor throw step and list tag

**Files:**
- Create: `src/renderer/src/editor/lineups/ThrowPicker.tsx`
- Modify: `src/renderer/src/editor/components/RadarCanvas.tsx` (optional line), `src/renderer/src/editor/lineups/LineupForm.tsx`, `src/renderer/src/editor/lineups/LineupList.tsx`, `src/renderer/src/editor/editor.css`

- [ ] **Step 1: RadarCanvas line.** Add an optional prop `line?: { from: { x: number; y: number }; to: { x: number; y: number } }` and render it right after the `<img>`:
```tsx
{props.line && (
  <svg className="radar-line" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
    <line x1={props.line.from.x} y1={props.line.from.y} x2={props.line.to.x} y2={props.line.to.y} vectorEffect="non-scaling-stroke" />
  </svg>
)}
```
CSS: `.radar-line { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; } .radar-line line { stroke: #f0a64a; stroke-width: 2px; stroke-dasharray: 5 4; }`. It must not intercept clicks: `onBoxClick` already ignores only pins and labels, and the SVG has `pointer-events: none`.

- [ ] **Step 2: ThrowPicker.**
```tsx
import type { ThrowPoint } from '@shared/types'
import { RadarCanvas, type RadarPin } from '../components/RadarCanvas'

interface Props {
  radarUrl: string
  /** The chosen landing spot, if any. */
  landing: { name: string; x: number; y: number } | null
  value: ThrowPoint | null
  onChange: (value: ThrowPoint | null) => void
}

export function ThrowPicker({ radarUrl, landing, value, onChange }: Props): React.JSX.Element {
  const pins: RadarPin[] = []
  if (landing) pins.push({ id: 'landing', label: landing.name || 'Landing spot', x: landing.x, y: landing.y })
  if (value) pins.push({ id: 'from', label: 'Thrown from', x: value.x, y: value.y, selected: true })
  return (
    <div className="throw-picker">
      <RadarCanvas
        radarUrl={radarUrl}
        pins={pins}
        line={landing && value ? { from: value, to: landing } : undefined}
        onEmptyClick={(pos) => onChange(pos)}
      />
      <div className="throw-picker-foot">
        <p className="muted">
          {value
            ? 'Click the radar again to move it.'
            : 'Click where you stand when you throw. This is optional.'}
        </p>
        {value && (
          <button type="button" onClick={() => onChange(null)}>
            Clear
          </button>
        )}
      </div>
    </div>
  )
}
```
- [ ] **Step 3: LineupForm.** Add `const [from, setFrom] = useState<ThrowPoint | null>(lineup?.from ?? null)`. Derive the landing point:
```ts
const landing =
  spot?.kind === 'existing'
    ? (data.spots.find((s) => s.id === spot.id) ?? null)
    : spot?.kind === 'new'
      ? { name: spot.name, x: spot.x, y: spot.y }
      : null
```
In `save`, send `lineup: { title: title.trim(), side, type, movement, jump, click, note: note.trim(), ...(from ? { from } : {}) }`. After the "Landing spot" card, add:
```tsx
<div className="card">
  <h2>Thrown from (optional)</h2>
  <ThrowPicker radarUrl={radarUrl(map, data.radarVersion ?? 0)} landing={landing} value={from} onChange={setFrom} />
</div>
```
(T7 switches both radar URLs in this file to `mapRadarUrl(data)`.)

- [ ] **Step 4: LineupList tag.** In the Title cell: `{l.title}{!l.from && <span className="tag">no throw position</span>}`. CSS: `.tag { margin-left: 8px; padding: 1px 6px; border-radius: 8px; font-size: 11px; background: var(--tag-bg, rgba(127, 127, 127, 0.18)); color: inherit; opacity: 0.8; white-space: nowrap; }`. Use the editor's existing color tokens if it has them.

- [ ] **Step 5: Check it.** Typecheck and tests pass. Capture the editor's Add lineup form if the capture hook can reach it (`CS2L_CAPTURE_EDITOR_PAGE`; read `dev-capture.ts` and `createEditorWindow` to see which pages it supports). If it can't, say so in your report; the reviewer will drive it with a harness.

- [ ] **Step 6: Commit** the five files with message "Editor: optional throw point and list tag".

---

### Task T7: Built-in radars in the library, URLs and protocol, plus Cache

**Files:**
- Create: `src/main/library/builtin-radars.ts`, `src/main/library/builtin-radars.test.ts`, `src/main/resources-dir.ts`
- Modify: `src/shared/types.ts` (`MapData.radarBuiltIn`), `src/shared/urls.ts`, `src/shared/maps.ts`, `src/main/library/library.ts`, `src/main/protocol-path.ts`, `src/main/protocol.ts`, `src/main/controller.ts`, `src/main/editor-ipc.ts`, `src/shared/overlay-model.ts`, `src/renderer/src/editor/lineups/LineupForm.tsx`, `src/renderer/src/editor/lineups/SpotsEditor.tsx`, `src/shared/test-fixtures.ts` and every test that builds `MapData`
- Test: `src/shared/urls.test.ts`, `src/shared/maps.test.ts`, `src/main/library/library.test.ts`, `src/main/protocol-path.test.ts`

- [ ] **Step 1: Write failing tests.**

`urls.test.ts`:
```ts
it('builds a built-in radar url', () => {
  expect(radarUrl('de_cache', 5.9, true)).toBe('lineup://builtin/radars/de_cache.png?v=5')
})
it('mapRadarUrl follows radarBuiltIn', () => {
  expect(mapRadarUrl(mirage({ radarBuiltIn: true, radarVersion: 7 }))).toBe('lineup://builtin/radars/de_mirage.png?v=7')
  expect(mapRadarUrl(mirage())).toBe('lineup://library/de_mirage/radar.png?v=1')
})
```
`maps.test.ts`: `KNOWN_MAP_IDS` contains `de_cache` and `mapDisplayName('de_cache')` is `'Cache'`.

`builtin-radars.test.ts` (temp dir with `de_mirage.png` and `de_nuke.png` written as small buffers):
```ts
it('finds the radars that exist', async () => {
  const found = await findBuiltinRadars(dir, ['de_mirage', 'de_nuke', 'de_cache'])
  expect(Object.keys(found).sort()).toEqual(['de_mirage', 'de_nuke'])
  expect(found.de_mirage).toEqual({ file: join(dir, 'de_mirage.png'), version: expect.any(Number) })
})
it('returns nothing for a missing folder', async () => {
  expect(await findBuiltinRadars(join(dir, 'nope'), ['de_mirage'])).toEqual({})
})
```
`library.test.ts`, in a new `describe('built-in radars')` (write a built-in file into a second temp dir and build `builtins = { de_mirage: { file, version: 42 } }`):
```ts
it('falls back to the built-in radar when the map has none', async () => {
  await saveCallouts(root, 'de_mirage', Buffer.from('png')) // folder exists, no radar.png
  const m = (await loadLibrary(root, builtins)).maps.de_mirage
  expect(m).toMatchObject({ radarVersion: 42, radarBuiltIn: true })
})
it('lists a built-in map that has no folder', async () => {
  const m = (await loadLibrary(root, builtins)).maps.de_mirage
  expect(m).toMatchObject({ radarBuiltIn: true, spots: [], lineups: [], calloutsVersion: null })
})
it('prefers the own radar', async () => {
  await saveRadar(root, 'de_mirage', Buffer.from('own'))
  expect((await loadLibrary(root, builtins)).maps.de_mirage.radarBuiltIn).toBe(false)
})
it('pins the built-in radar once', async () => {
  expect(await pinBuiltinRadar(root, 'de_mirage', builtins.de_mirage.file)).toBe(true)
  expect(await readFile(join(root, 'de_mirage', 'radar.png'), 'utf8')).toBe('builtin')
  expect(await pinBuiltinRadar(root, 'de_mirage', builtins.de_mirage.file)).toBe(false)
  expect((await loadLibrary(root, builtins)).maps.de_mirage.radarBuiltIn).toBe(false)
})
it('pin failure leaves no radar', async () => {
  await expect(pinBuiltinRadar(root, 'de_mirage', join(dir, 'missing.png'))).rejects.toThrow()
  expect(existsSync(join(root, 'de_mirage', 'radar.png'))).toBe(false)
})
it('pin rejects a bad map id', async () => {
  await expect(pinBuiltinRadar(root, '../x', builtins.de_mirage.file)).rejects.toThrow('Invalid map id')
})
it('without built-ins, loading works as before', async () => {
  expect((await loadLibrary(root)).maps.de_mirage).toBeUndefined()
})
```
`protocol-path.test.ts`: change existing calls to `resolveLineupUrl({ library: root }, url, pathImpl)` and add:
```ts
it('serves the builtin host from the built-in folder only', () => {
  const roots = { library: '/lib', builtin: '/app/resources' }
  expect(resolveLineupUrl(roots, 'lineup://builtin/radars/de_cache.png?v=1', posix)).toBe('/app/resources/radars/de_cache.png')
  expect(resolveLineupUrl(roots, 'lineup://builtin/radars/%2e%2e/x.png', posix)).toBeNull()
  expect(resolveLineupUrl({ library: '/lib' }, 'lineup://builtin/radars/de_cache.png', posix)).toBeNull()
})
```
(Use the path module the existing tests use.)

- [ ] **Step 2: Run and confirm they fail.**

- [ ] **Step 3: Implement.**
  - `types.ts` `MapData`: `/** True when radarVersion belongs to the app's built-in radar, not the library's radar.png. */ radarBuiltIn: boolean`. Update `test-fixtures.ts` (`radarBuiltIn: false`) and every `MapData` literal.
  - `maps.ts`: add `de_cache: 'Cache'` (alphabetical, after `de_anubis`).
  - `urls.ts`:
    ```ts
    export function radarUrl(map: string, version: number, builtIn = false): string {
      const v = Math.floor(version)
      return builtIn
        ? `${LINEUP_SCHEME}://builtin/radars/${encodeURIComponent(map)}.png?v=${v}`
        : `${BASE}/${encodeURIComponent(map)}/radar.png?v=${v}`
    }

    export function mapRadarUrl(data: MapData): string {
      return radarUrl(data.map, data.radarVersion ?? 0, data.radarBuiltIn)
    }
    ```
  - `builtin-radars.ts` (no Electron import, so it stays testable):
    ```ts
    import { join } from 'path'
    import { mtimeOrNull } from '../fs-utils'

    export interface BuiltinRadar {
      file: string
      /** mtimeMs of the file, used as the URL version. */
      version: number
    }
    export type BuiltinRadars = Readonly<Record<string, BuiltinRadar>>

    export async function findBuiltinRadars(dir: string, maps: readonly string[]): Promise<BuiltinRadars> {
      const found: Record<string, BuiltinRadar> = {}
      for (const map of maps) {
        const file = join(dir, `${map}.png`)
        const version = await mtimeOrNull(file).catch(() => null)
        if (version !== null) found[map] = { file, version }
      }
      return found
    }
    ```
  - `library.ts`:
    - `loadLibrary(root: string, builtins: BuiltinRadars = {})`. Inside the per-folder loop, remember whether reading `radar.png` threw. When `radarVersion` is null, nothing threw, and `builtins[map]` exists, set `radarVersion = builtins[map].version` and `radarBuiltIn = true`; otherwise `radarBuiltIn = false`. After the loop (only when the listing succeeded), add every built-in map that has no entry yet: `{ map, radarVersion: b.version, radarBuiltIn: true, calloutsVersion: null, spots: [], lineups: [] }`.
    - New export:
      ```ts
      /** Copies a built-in radar into the library as the map's radar.png, unless it has one. */
      export function pinBuiltinRadar(root: string, map: string, source: string): Promise<boolean> {
        return withLock(root, async () => {
          assertMap(map)
          const target = join(root, map, RADAR_FILE)
          if ((await mtimeOrNull(target)) !== null) return false
          const png = await readFile(source)
          await mkdir(join(root, map), { recursive: true })
          await writeFileAtomic(target, png)
          return true
        })
      }
      ```
  - `resources-dir.ts`:
    ```ts
    import { app } from 'electron'
    import { join, sep } from 'path'

    /** The app's resources folder; files there are unpacked from the asar (asarUnpack: resources/**). */
    export function resourcesDir(): string {
      return join(app.getAppPath(), 'resources').replace(`app.asar${sep}`, `app.asar.unpacked${sep}`)
    }
    ```
    Check: in a packaged build `app.getAppPath()` ends in `app.asar`, so `join(...,'resources')` contains `app.asar${sep}resources`. In dev it is the project root.
  - `protocol-path.ts`: `resolveLineupUrl(roots: { library: string; builtin?: string }, rawUrl, pathImpl)`. Pick the base by host: `library` uses `roots.library`, `builtin` uses `roots.builtin` (null when not given), anything else is null. Keep the same part and containment checks.
  - `protocol.ts`: `handleLineupProtocol(getRoots: () => { library: string; builtin?: string })`.
  - `controller.ts`:
    - Add `private builtinRadars: BuiltinRadars = {}` and a getter `builtinRadar(map: string): BuiltinRadar | undefined`.
    - In `start()`, before the first library load: `this.builtinRadars = await findBuiltinRadars(join(resourcesDir(), 'radars'), KNOWN_MAP_IDS)`, wrapped so a failure logs and leaves `{}`.
    - Use `handleLineupProtocol(() => ({ library: this.settings.libraryPath, builtin: resourcesDir() }))`.
    - Call `loadLibrary(this.settings.libraryPath, this.builtinRadars)`.
  - `editor-ipc.ts`: before a write that adds a spot, pin:
    ```ts
    const pin = async (map: string): Promise<void> => {
      const b = c.builtinRadar(map)
      if (b) await pinBuiltinRadar(root(), map, b.file)
    }
    ```
    In `lineupSave`, call `await pin(req.map)` when `req.spot.kind === 'new'` (after the images are converted, before `saveLineupWithSpot`, inside the `try` so the library reloads). In `spotsSave`, call it when `spots.length > 0`. Validate the map id first in both (they already reject bad ids further down; `pinBuiltinRadar` also asserts).
  - Call sites: `overlay-model.ts` (radar and throws bodies), `LineupForm.tsx` (SpotPicker and ThrowPicker), `SpotsEditor.tsx` use `mapRadarUrl(...)`.

- [ ] **Step 4: Run the tests and the typecheck.**

- [ ] **Step 5: Spec touch-up.** In the spec's "Part 2: Library" section, replace the pinning bullet with: "Pinning: before an editor write that adds a landing spot (a lineup saved with a new spot, or a non-empty spot list), `pinBuiltinRadar` copies the built-in radar to `<map>/radar.png` when that file is missing, under the library lock with an atomic write. If the copy fails, the spot write does not run. If the spot write then fails, the pinned radar stays, which is harmless because it is the same image." In "Images", replace the `extraResources` bullet with "They ship unpacked from the asar through the existing `asarUnpack: resources/**` rule and are found under the app's `resources/radars` folder."

- [ ] **Step 6: Commit** all touched files with message "Built-in radars: library fallback, pinning, protocol; add Cache".

---

### Task T8: Setup page, README and release-note text

**Files:**
- Modify: `src/renderer/src/editor/setup/SetupPage.tsx`, `README.md`

- [ ] **Step 1: Setup page radar card** (`SetupPage.tsx`, the "3. Radar images" section):
  - Lead text: "Radars for Ancient, Anubis, Cache, Dust II, Inferno, Mirage, Nuke, Overpass, Train and Vertigo are built in, so you can add lineups right away."
  - Put the existing Source 2 Viewer steps under a `<details><summary>Use your own radar image</summary>…</details>`, with one line before them: "To replace a radar, or for a map that isn't built in:". Keep the callout-map line.
  - Map status per map: own `radar.png` (`radarVersion !== null && !radarBuiltIn`) shows "your radar", built-in shows "built-in radar", none shows "no radar".
- [ ] **Step 2: README.**
  - Install step 3: drop "Add a radar image for each map you play…"; add "Radars for the 10 Active Duty and recent maps are built in."
  - "Adding a lineup" step 3: after "click where it lands on the radar", add "and, optionally, where you throw from".
  - Hotkey table: the Alt+1 to Alt+9 row reads "Open a landing spot, then a throw position".
  - New short section after "Callout maps", "Several lineups for one spot": with 2 or more lineups for a landing spot, Alt+number first shows their throw positions on the radar (lineups without a position are listed under it); press the number of the one you're at.
  - "Your data": add "Radar images are Valve's, from Counter-Strike 2."
- [ ] **Step 3: Check and commit.** Typecheck and tests pass; commit both files with message "Docs: throw positions and built-in radars".

---

### Task T9: Radar images, release check, v0.1.4 (needs the images from the user)

**Files:**
- Create: `resources/radars/<map>.png` for `de_ancient de_anubis de_cache de_dust2 de_inferno de_mirage de_nuke de_overpass de_train de_vertigo`
- Create: `src/main/library/builtin-radars.files.test.ts`
- Modify: `package.json`, `package-lock.json` (version 0.1.4)

- [ ] **Step 1: Add the images** the user supplies (Valve's radars exported from CS2 with Source 2 Viewer), named by map id. Each must be a square PNG.
- [ ] **Step 2: Resource test:**
```ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { KNOWN_MAP_IDS } from '@shared/maps'

// Vitest runs from the repo root.
const dir = join(process.cwd(), 'resources', 'radars')

describe('built-in radar files', () => {
  it.each(KNOWN_MAP_IDS)('%s is a square PNG', (map) => {
    const buf = readFileSync(join(dir, `${map}.png`))
    expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG')
    const w = buf.readUInt32BE(16)
    const h = buf.readUInt32BE(20)
    expect(Math.abs(w - h)).toBeLessThanOrEqual(0.02 * Math.max(w, h))
  })
})
```
- [ ] **Step 3: Visual check.** With an empty library folder (set in Settings or via a temp settings file), the editor shows the built-in radar for Cache and an added spot pins `radar.png` into the library. Capture the overlay on `de_cache:T` with one lineup.
- [ ] **Step 4: Version and build.** `npm version 0.1.4 --no-git-tag-version`, commit "v0.1.4", then `caffeinate -i env -u ELECTRON_RUN_AS_NODE npm run dist:win`. Check the zip lists `resources/app.asar.unpacked/resources/radars/*.png` (10 files).
- [ ] **Step 5: Release notes** (for the controller to publish after the user confirms): new throw positions, built-in radars and Cache; "A lineup edited and saved in an older version loses its throw point."
