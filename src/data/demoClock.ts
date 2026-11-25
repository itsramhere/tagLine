import { refreshDemoIncident } from './demoSeed.ts'
import { subscribePatients } from './localStore.ts'

// Subscribe once at startup: the immediate callback covers local-only loads,
// and later callbacks cover Firestore snapshots and cross-tab storage loads.
let refreshing = false
subscribePatients(() => {
  if (refreshing) return
  refreshing = true
  try {
    refreshDemoIncident()
  } finally {
    // Each patch emits another notification; do not re-enter mid-refresh.
    refreshing = false
  }
})
