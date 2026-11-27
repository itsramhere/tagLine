import { useState } from 'react'
import { useNow } from '../../components/useNow.ts'
import { markTransported } from '../../data/patients.ts'
import { usePatients } from '../../data/usePatients.ts'
import { getRetriageConfig } from '../../firebase/remoteConfig.ts'
import { STRINGS } from '../../strings.ts'
import { medicShortId } from '../../triage/medicShortId.ts'
import { dueForRetriage } from '../../triage/retriage.ts'
import { CATEGORY_ORDER, type Category, type Patient } from '../../triage/types.ts'

type SortColumn = 'tag' | 'category' | 'medic' | 'synced' | 'status' | 'hospital'
type SortDirection = 'ascending' | 'descending'

const CATEGORY_TEXT: Record<Category, string> = {
  RED: 'text-t-red',
  YELLOW: 'text-t-yellow',
  GREEN: 'text-t-green',
  BLACK: 'text-t-black',
}

function formatRelativeTime(timestamp?: number): string {
  if (!timestamp) return ''
  const diffSec = Math.floor((Date.now() - timestamp) / 1000)
  if (diffSec < 60) return STRINGS.command.syncedJustNow
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return STRINGS.command.syncedMinAgo(diffMin)
  const diffHours = Math.floor(diffMin / 60)
  return `${diffHours}h ago`
}

interface SortButtonProps {
  column: SortColumn
  label: string
  sortCol: SortColumn
  sortDir: SortDirection
  onSort: (column: SortColumn) => void
}

function SortButton({ column, label, sortCol, sortDir, onSort }: SortButtonProps) {
  const active = sortCol === column
  return (
    <button
      type="button"
      onClick={() => onSort(column)}
      className="flex cursor-pointer items-center gap-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted hover:text-text"
    >
      {label}
      <span aria-hidden="true">{active ? (sortDir === 'ascending' ? '▲' : '▼') : ''}</span>
    </button>
  )
}

export interface PatientTableProps {
  onOpenHandoff: (id: string) => void
}

export default function PatientTable({ onOpenHandoff }: PatientTableProps) {
  const patients = usePatients()
  const now = useNow()
  const config = getRetriageConfig()
  const [sortCol, setSortCol] = useState<SortColumn>('synced')
  const [sortDir, setSortDir] = useState<SortDirection>('descending')

  const handleSort = (column: SortColumn) => {
    if (sortCol === column) {
      setSortDir((dir) => (dir === 'ascending' ? 'descending' : 'ascending'))
    } else {
      setSortCol(column)
      setSortDir('ascending')
    }
  }

  const sortedPatients = [...patients].sort((a: Patient, b: Patient) => {
    // Overdue re-checks always sit at the top, whatever the column sort.
    const aDue = dueForRetriage(a, now, config).due
    const bDue = dueForRetriage(b, now, config).due
    if (aDue !== bDue) return aDue ? -1 : 1

    let cmp = 0
    switch (sortCol) {
      case 'tag':
        cmp = a.tagNumber.localeCompare(b.tagNumber)
        break
      case 'category':
        cmp = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
        break
      case 'medic':
        cmp =
          medicShortId(a).localeCompare(medicShortId(b), undefined, { numeric: true }) ||
          a.medicId.localeCompare(b.medicId)
        break
      case 'synced':
        cmp = a.createdAtClient - b.createdAtClient
        break
      case 'status':
        cmp = a.status.localeCompare(b.status)
        break
      case 'hospital':
        cmp = (a.hospitalId ?? '').localeCompare(b.hospitalId ?? '')
        break
    }
    return sortDir === 'ascending' ? cmp : -cmp
  })

  const columns: { column: SortColumn; label: string }[] = [
    { column: 'tag', label: STRINGS.command.colTag },
    { column: 'category', label: STRINGS.command.colCategory },
    { column: 'medic', label: STRINGS.command.colMedic },
    { column: 'synced', label: STRINGS.command.colSynced },
    { column: 'status', label: STRINGS.command.colStatus },
    { column: 'hospital', label: STRINGS.command.colHospital },
  ]

  return (
    <div className="h-full w-full overflow-auto">
      <table className="w-full border-collapse text-left text-[15px]">
        <caption className="sr-only">{STRINGS.command.tableCaption}</caption>
        <thead className="sticky top-0 z-10 bg-bg">
          <tr className="border-b border-line">
            {columns.map(({ column, label }) => (
              <th
                key={column}
                scope="col"
                aria-sort={sortCol === column ? sortDir : 'none'}
                className="px-4 py-3"
              >
                <SortButton
                  column={column}
                  label={label}
                  sortCol={sortCol}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedPatients.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-muted">
                {STRINGS.command.noPatients}
              </td>
            </tr>
          ) : (
            sortedPatients.map((patient) => {
              const overdue = dueForRetriage(patient, now, config)
              const naCount = patient.notAssessed?.length ?? 0
              return (
                <tr key={patient.id} className="border-b border-line hover:bg-raise">
                  <td className="mono px-4 py-3 font-semibold whitespace-nowrap">{patient.tagNumber}</td>
                  <td className="px-4 py-3">
                    <span className={`font-bold ${CATEGORY_TEXT[patient.category]}`}>
                      {STRINGS.categories[patient.category]}
                    </span>
                    {(naCount > 0 || overdue.due) && (
                      <span className="mono mt-0.5 block whitespace-nowrap text-[13px]">
                        {naCount > 0 && (
                          <span className="text-muted">
                            <span aria-hidden="true">{STRINGS.command.notAssessedShort(naCount)}</span>
                            <span className="sr-only">{STRINGS.command.notAssessedCount(naCount)}</span>
                          </span>
                        )}
                        {naCount > 0 && overdue.due && (
                          <span aria-hidden="true" className="text-muted">
                            {' · '}
                          </span>
                        )}
                        {overdue.due && (
                          <span className="text-warn">
                            {STRINGS.command.recheckOverdue(overdue.overdueByMin)}
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="mono px-4 py-3 text-[14px] text-muted">
                    {medicShortId(patient)}
                  </td>
                  <td className="px-4 py-3 text-[14px] text-muted">
                    {formatRelativeTime(patient.createdAtClient)}
                    {patient.relayedVia === 'QR' && (
                      <span className="block text-[12px] text-muted">
                        {STRINGS.relay.receivedByQr}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {patient.status === 'TRANSPORTED' ? (
                        <span className="text-[14px] text-muted">
                          {STRINGS.command.statusTransported}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => markTransported(patient.id)}
                          className="h-8 cursor-pointer border border-line2 px-2.5 text-[13px] font-bold hover:bg-raise"
                          aria-label={STRINGS.command.markTransported(patient.tagNumber)}
                        >
                          {STRINGS.command.statusOnScene} → {STRINGS.command.transportAction}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenHandoff(patient.id)}
                        className="h-8 cursor-pointer border border-line2 px-2.5 text-[13px] font-bold hover:bg-raise"
                        aria-label={STRINGS.command.handoffFor(patient.tagNumber)}
                      >
                        {STRINGS.command.handoffAction}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[14px] text-muted">
                    {patient.hospitalId ?? '—'}
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
