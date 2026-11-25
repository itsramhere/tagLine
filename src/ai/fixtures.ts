import notes from './__fixtures__/notes.json'
import type { FixtureNote } from './evalMetrics.ts'

/** The hand-labelled field notes used by the accuracy check. All fictional. */
export const FIXTURE_NOTES = notes as unknown as FixtureNote[]
