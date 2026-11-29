import notes from './__fixtures__/notes.json'
import heldoutNotes from './__fixtures__/notes-heldout.json'
import type { FixtureNote } from './evalMetrics.ts'

/** The hand-labelled field notes used by the accuracy check. All fictional. */
export const FIXTURE_NOTES = notes as unknown as FixtureNote[]

/** Written on 2026-11-29, before the extraction changes made that day. Never tune against it. */
export const HELDOUT_NOTES = heldoutNotes as unknown as FixtureNote[]
export const HELDOUT_WRITTEN_ON = '2026-11-29'
export const FIXTURE_SETS = { original: FIXTURE_NOTES, heldout: HELDOUT_NOTES } as const
export type FixtureSetId = keyof typeof FIXTURE_SETS
