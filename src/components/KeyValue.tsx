import { Fragment, type ReactNode } from 'react'

export type KeyValueTone = 'default' | 'asking' | 'device' | 'cloud'

export interface KeyValueRow {
  label: string
  value: ReactNode
  /** `asking` is the amber "we still need this" state. */
  tone?: KeyValueTone
  mono?: boolean
}

const TONE: Record<KeyValueTone, string> = {
  default: 'text-text',
  asking: 'text-warn',
  device: 'text-r-device',
  cloud: 'text-r-cloud',
}

/** Label left, value right, hairline between rows. */
export default function KeyValue({ rows }: { rows: KeyValueRow[] }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] text-[16px]">
      {rows.map((row) => (
        <Fragment key={row.label}>
          <dt className="border-b border-line px-5 py-[11px] text-muted">{row.label}</dt>
          <dd
            className={`border-b border-line px-5 py-[11px] text-right font-semibold ${
              TONE[row.tone ?? 'default']
            } ${row.mono ? 'mono' : ''}`}
          >
            {row.value}
          </dd>
        </Fragment>
      ))}
    </dl>
  )
}
