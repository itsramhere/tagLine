import type { Category, InferenceRoute } from './triage/types.ts'

export const STRINGS = {
  // Categories & words
  categories: {
    RED: 'Immediate',
    YELLOW: 'Delayed',
    GREEN: 'Minor',
    BLACK: 'Expectant',
  } as Record<Category, string>,
  categoryColors: {
    RED: 'Red',
    YELLOW: 'Yellow',
    GREEN: 'Green',
    BLACK: 'Black',
  } as Record<Category, string>,
  priorities: {
    RED: 'Priority 1',
    YELLOW: 'Priority 2',
    GREEN: 'Priority 3',
    BLACK: 'Priority 0',
  } as Record<Category, string>,
  categoryPriority: (color: string, priority: string) => `${color} · ${priority}`,

  // Themes
  theme: {
    day: 'Day',
    night: 'Night',
    switchToDay: 'Switch to day mode',
    switchToNight: 'Switch to night mode',
  },

  // Status Bar
  status: {
    online: 'Online',
    offline: 'Offline',
    offlineWaiting: (n: number) => `Offline · ${n} waiting to sync`,
    backOnline: 'Back online — tags saved on this device are syncing.',
    offlineNotice: 'Offline — tags are saved on this device and sync when the network returns.',
  },

  // Routes
  routes: {
    device: 'On-device · Gemini Nano',
    cloud: 'Cloud · Gemini',
    rules: 'Rules only',
    deviceWithLatency: (sec: string | number) => `⚡ On-device · Gemini Nano · ${sec} s`,
    cloudWithLatency: (sec: string | number) => `☁ Cloud · Gemini · ${sec} s`,
    rulesBadge: '⚙ Rules only',
    protocolDisclaimer: 'The protocol decided. The AI only read your note.',
  } as Record<string, unknown> & {
    device: string
    cloud: string
    rules: string
    deviceWithLatency: (sec: string | number) => string
    cloudWithLatency: (sec: string | number) => string
    rulesBadge: string
    protocolDisclaimer: string
  },

  // Route labels by InferenceRoute
  routeLabels: {
    ON_DEVICE: '⚡ On-device · Gemini Nano',
    CLOUD: '☁ Cloud · Gemini',
    RULES_ONLY: '⚙ Rules only',
  } as Record<InferenceRoute, string>,

  // Medic Tag Flow
  tagFlow: {
    stepOf: (current: number, total: number) => `Step ${current} of ${total}`,
    tagStepOf: (tag: string, current: number, total: number) =>
      `Tag ${tag} · Step ${current} of ${total}`,
    describeLabel: 'Describe the patient',
    describePlaceholder:
      'e.g. Male, approx 40, unconscious, breathing rapidly ~35/min, weak radial pulse.',
    startDictation: 'Start dictation',
    stopDictation: 'Stop dictation',
    example1: 'Male, ~40, unconscious, breathing rapidly ~35/min, weak radial pulse.',
    example2: 'Female, walking, laceration on forehead, alert and oriented.',
    triageButton: 'Triage',
    skipQuestions: 'Skip, answer questions',
    whyTitle: 'Why',
    whereAiRanTitle: 'Where the AI ran',
    flaggedForReview: (aiCategory: string) => `Flagged for review: the AI read ${aiCategory}.`,
    confirmTag: 'Confirm tag',
    changeAnswers: 'Change answers',
    readAloud: 'Read aloud',
    taggedAnnouncement: (tag: string, word: string, route: string) =>
      `Patient ${tag} tagged ${word}, ${route}`,
  },

  // Yes / No
  yesNo: {
    yes: 'Yes',
    no: 'No',
  },

  // Undo Toast
  undo: {
    undoButton: 'Undo',
  },

  // Medic Home
  medicHome: {
    offlineAiTitle: 'Offline AI',
    offlineAiDesc: 'Download once so tagging works with no signal.',
    offlineAiReady: 'Offline AI ready ✓',
    downloading: (pct: number) => `Downloading ${pct}%`,
    prepareOfflineAi: 'Prepare offline AI',
    myPatients: 'My patients',
    filterAll: 'All',
    tagPatient: 'Tag patient',
    emptyPatients: 'No patients tagged yet. Tap Tag patient to start.',
  },

  // Command Board
  command: {
    total: (n: number) => `${n} total`,
    transported: (n: number) => `${n} transported`,
    waitingToSync: (n: number) => `${n} waiting to sync`,
    transportedAndWaiting: (transported: number, waiting: number) =>
      waiting > 0
        ? `${transported} transported · ${waiting} waiting to sync`
        : `${transported} transported`,
    mapTab: 'Map',
    tableTab: 'Table',
    skipToPatients: 'Skip to patients',
    needsAttention: 'Needs attention',
    allMedics: (n: number) => `All medics (${n})`,
    medicQuiet: (id: string, min: number) => `Medic ${id} quiet for ${min} min`,
    lastTagAt: (time: string) => `Last tag at ${time}.`,
    patientNeedsReview: (tag: string) => `${tag} needs review`,
    aiDisagreement: (aiCat: string, protocolCat: string) =>
      `AI read ${aiCat}; protocol said ${protocolCat}.`,
    accept: 'Accept',
    override: 'Override',
    routeBarText: (devicePct: number, cloudPct: number, rulesPct: number, total: number) =>
      `On-device ${devicePct}% · Cloud ${cloudPct}% · Rules only ${rulesPct}% (${total} tags)`,
    transportPlan: 'Transport plan',
    generateTransportPlan: 'Generate transport plan',
    generateSitrep: 'Generate SITREP',
    planningInCloud: 'Planning in the cloud…',
    applyAssignments: 'Apply assignments',
    demoControls: 'Demo controls',
    demoSeed: 'Seed demo incident',
    demoReset: 'Reset all',
    tableCaption: 'Mass-casualty incident patients',
    colTag: 'Tag',
    colCategory: 'Category',
    colMedic: 'Medic',
    colSynced: 'Synced',
    colStatus: 'Status',
    colHospital: 'Hospital',
    statusTransported: 'Transported',
    statusOnScene: 'On scene',
    syncedJustNow: 'Just now',
    syncedSecAgo: (s: number) => `${s}s ago`,
    syncedMinAgo: (m: number) => `${m}m ago`,
    newPatientsBatched: (count: number, breakdown: string) =>
      `${count} new patient${count === 1 ? '' : 's'} synced: ${breakdown}`,
  },

  // Landing
  landing: {
    title: 'Tagline',
    subtitle: 'Offline-first triage for mass-casualty incidents.',
    medicCardTitle: "I'm a medic",
    medicCardDesc: 'Tag patients, even with no signal.',
    commandCardTitle: "I'm running command",
    commandCardDesc: 'See every patient as tags sync.',
    incidentCodeLabel: 'Incident code',
    joinIncident: 'Join incident',
    createIncident: 'Create incident',
    howItWorks1: 'Tag offline',
    howItWorks2: 'Syncs when signal returns',
    howItWorks3: 'Command sees everything',
    signedIn: 'Signed in ✓',
    signingIn: 'Signing in…',
    offlineAiReady: 'Offline AI: ready ✓',
    offlineAiNotDownloaded: 'Offline AI: not downloaded',
  },

  // States & Errors
  common: {
    loading: 'Loading…',
    retry: 'Retry',
    needsConnection: 'Needs a connection',
    close: 'Close',
    errorTitle: 'Something went wrong',
  },
} as const
