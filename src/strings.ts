import type { Category, InferenceRoute } from './triage/types.ts'

/**
 * Every user-facing string. Components import from here — no inline English.
 *
 * Wording follows the Calm Ops preview: plain, operational, no marketing tone.
 */
export const STRINGS = {
  app: {
    name: 'Tagline',
  },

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
  categorySub: {
    RED: 'Red. Treat and transport first.',
    YELLOW: 'Yellow. Can wait for transport.',
    GREEN: 'Green. Walking wounded.',
    BLACK: 'Black. Expectant.',
  } as Record<Category, string>,
  protocols: {
    START: 'START protocol',
    JUMPSTART: 'JumpSTART protocol',
  },

  // Top bar
  topBar: {
    medic: (id: string) => `Medic ${id}`,
    command: 'Command',
    tagPatient: 'Tag patient',
    cancel: 'Cancel',
    back: 'Back',
    backToDashboard: 'Back to Tagline',
    day: 'Day',
    night: 'Night',
  },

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
    synced: 'Online · synced',
    offline: 'Offline',
    offlineWaiting: (n: number) => `Offline · ${n} waiting to sync`,
    backOnline: 'Back online — tags saved on this device are syncing.',
    offlineNotice: 'Offline — tags are saved on this device and sync when the network returns.',
  },

  // Service worker update
  update: {
    available: 'New version available.',
    reload: 'Reload',
  },

  // Routes
  routes: {
    device: 'On this device (Gemini Nano)',
    cloud: 'Cloud (Gemini)',
    rules: 'Rules only, no AI',
    withLatency: (label: string, sec: string | number) => `${label} · ${sec} s`,
    readOnDevice: (sec: string | number) => `Read on this device in ${sec} s`,
    readInCloud: (sec: string | number) => `Read in the cloud in ${sec} s`,
    plannedInCloud: (sec: string | number) => `Planned in the cloud (Gemini) in ${sec} s`,
    protocolDisclaimer: 'The AI only reads the note. The protocol decides.',
    legendDevice: 'This device',
    legendCloud: 'Cloud',
    legendRules: 'Rules only',
    readBy: {
      ON_DEVICE: 'This device',
      CLOUD: 'Cloud',
      RULES_ONLY: 'Rules only',
    } as Record<InferenceRoute, string>,
    model: {
      ON_DEVICE: 'Gemini Nano',
      CLOUD: 'Gemini',
      RULES_ONLY: '—',
    } as Record<InferenceRoute, string>,
  },

  // Route labels by InferenceRoute
  routeLabels: {
    ON_DEVICE: 'On this device (Gemini Nano)',
    CLOUD: 'Cloud (Gemini)',
    RULES_ONLY: 'Rules only, no AI',
  } as Record<InferenceRoute, string>,

  // Medic Tag Flow
  tagFlow: {
    steps: ['1 Describe', '2 Missing details', '3 Result'] as readonly string[],
    stepsLabel: 'Tag steps',
    noQuestion: 'No question pending.',
    noPath: 'No protocol path recorded',
    resultStatus: (word: string) => `Triage result: ${word}`,
    resultAnnouncement: (word: string, sub: string) => `${word}. ${sub}`,
    stepOf: (current: number, total: number) => `Step ${current} of ${total}`,
    tagStepOf: (tag: string, current: number, total: number) =>
      `Tag ${tag} · Step ${current} of ${total}`,
    describeLabel: 'What do you see?',
    describePlaceholder:
      "Adult male, can't walk, breathing about 34 a minute, radial pulse present",
    hint: 'Mention: walking, breathing, breaths per minute, pulse at the wrist, follows commands, age.',
    startRecording: 'Start recording',
    stopRecording: 'Stop recording',
    startDictation: 'Start dictation',
    stopDictation: 'Stop dictation',
    listening: 'Listening. You can also type.',
    example1: 'Male, ~40, unconscious, breathing rapidly ~35/min, weak radial pulse.',
    example2: 'Female, walking, laceration on forehead, alert and oriented.',
    triageButton: 'Triage',
    skipQuestions: 'Skip to yes/no questions',
    factSheet: 'Fact sheet',
    factSheetEmpty: 'Filled from your note when you press Triage.',
    asking: 'Asking',
    notAssessed: 'Not assessed',
    notAssessedTitle: 'Skipped answers',
    answeredTitle: 'Your answers',
    edit: 'Edit',
    editFor: (label: string) => `Edit: ${label}`,
    assessNow: 'Assess now',
    assessNowFor: (label: string) => `Assess now: ${label}`,
    handsFree: {
      speaking: 'Reading the question…',
      listening: 'Listening…',
      hintBoolean: 'Say yes or no.',
      hintNumber: 'Say a number.',
      hintAvpu: 'Say alert, voice, pain or unresponsive.',
      hintSkip: ` Or say "can't assess".`,
      heard: (what: string) => `Heard: ${what}`,
      cancel: 'Cancel',
      unclear: "Didn't catch that. Asking again.",
      idle: 'No answer heard. Use the buttons, or listen again.',
      listenAgain: 'Listen again',
      unavailable: 'Voice answers need a network here. Use the buttons',
      spokenAvpu: 'Mental status. Alert, voice, pain, or unresponsive?',
      spokenAgeYears: 'Age in years?',
      spokenSeconds: (label: string) => `${label}, in seconds?`,
    },
    cantAssess: "Can't assess this",
    cantAssessHint:
      'Skip it if you have no way to measure it. The protocol then assumes the worse case and tags up.',
    missingIntro: (n: number) => `Your note didn't say. ${n} question${n === 1 ? '' : 's'}.`,
    decided: {
      categorySetBy: 'Category set by',
      noteReadBy: 'Note read by',
      model: 'Model',
      time: 'Time',
      aiAgrees: 'AI agrees',
      location: 'Location',
      saved: 'Saved',
      yes: 'Yes',
      no: 'No',
    },
    whyTitle: 'Why',
    whereAiRanTitle: 'Where the AI ran',
    howDecided: 'How this was decided',
    flaggedForReview: (aiCategory: string) => `Flagged for review: the AI read ${aiCategory}.`,
    reviewFlagTitle: 'Sent for review',
    reviewFlagBody: (aiCategory: string) =>
      `The AI's own reading was ${aiCategory}. Command will check this patient.`,
    confirmTag: 'Confirm tag',
    changeAnswers: 'Change answers',
    readAloud: 'Read the question aloud',
    taggedAnnouncement: (tag: string, word: string, route: string) =>
      `Patient ${tag} tagged ${word}, ${route}`,
    undoMessage: (tag: string, word: string) => `${tag} tagged ${word}`,
    factLabels: {
      canWalk: 'Walking',
      breathing: 'Breathing',
      respRate: 'Breaths per minute',
      radialPulse: 'Pulse at wrist',
      followsCommands: 'Follows commands',
      ageYears: 'Age',
    },
    factValues: {
      yes: 'Yes',
      no: 'No',
      adult: 'Adult',
      child: 'Child',
    },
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
    title: 'Your patients',
    subtitle: 'Highest priority first',
    offlineAiTitle: 'Offline AI',
    offlineAiDesc: 'Download once so tagging works with no signal.',
    offlineAiReady: 'Offline AI ready',
    offlineAiDownloading: 'Downloading Gemini Nano',
    offlineAiHint:
      'Finish this before you lose signal. Until then, notes are read in the cloud or you answer yes/no questions.',
    protocolName: (protocol: string) =>
      protocol === 'START' ? 'START' : 'START + JumpSTART',
    downloading: (pct: number) => `Downloading ${pct}%`,
    prepareOfflineAi: 'Prepare offline AI',
    myPatients: 'Your patients',
    filterAll: 'All',
    tagPatient: 'Tag a patient',
    allPatients: 'All patients',
    emptyTitle: 'No patients yet.',
    emptyBody: 'Tag the first patient.',
    download: 'Download',
    emptyPatients: 'No patients yet. Press N or Tag a patient.',
    dueForRecheck: (n: number) => `Due for re-check (${n})`,
    handsFreeTitle: 'Hands-free',
    handsFreeDesc:
      'The app reads each question aloud and listens for yes, no, a number, or a mental-status word.',
    handsFreeOn: 'On',
    handsFreeOff: 'Off',
    thisShift: 'This shift',
    shiftTagged: 'Tagged',
    shiftWaiting: 'Waiting to sync',
    shiftProtocol: 'Protocol',
    shiftSignedIn: 'Signed in as',
    syncWaiting: 'Waiting',
    syncSynced: 'Synced',
    colCategory: 'Category',
    colTag: 'Tag',
    colNote: 'Note',
    colTime: 'Time',
    colSync: 'Sync',
  },

  command: {
    total: (n: number) => `${n} total`,
    transported: (n: number) => `${n} transported`,
    waitingToSync: (n: number) => `${n} waiting to sync`,
    transportedAndWaiting: (transported: number, waiting: number) =>
      waiting > 0
        ? `${transported} transported · ${waiting} waiting to sync`
        : `${transported} transported`,
    scoreboard: 'Casualty scoreboard',
    totalPatients: (n: number) => `${n} patients`,
    transportedCount: (n: number) => `${n} transported`,
    stillOffline: (n: number) => `${n} still offline`,
    mapTab: 'Map',
    tableTab: 'Table',
    skipToPatients: 'Skip to patients',
    needsAttention: 'Needs attention',
    aiDisagrees: 'AI disagrees',
    notAssessedCount: (n: number) => `${n} not assessed`,
    injuries: (items: string[]) => `Injuries: ${items.join(', ')}`,
    overdueRecheckLabel: 'Overdue re-check',
    overdueRecheckCount: (n: number) => `${n} overdue re-check${n === 1 ? '' : 's'}`,
    overdueRecheckHint: 'Re-check now',
    recheckOverdue: (min: number) => `Re-check overdue ${min} min`,
    notAssessedShort: (n: number) => `${n} n/a`,
    overdueLegend: 'Dashed ring: re-check overdue',
    acceptRules: 'Accept rules',
    overrideEllipsis: 'Override…',
    allClear: 'All clear. No items need review.',
    waitingForTransport: (n: number) => `${n} waiting for transport`,
    boardSummary: (total: number, transported: number) =>
      `${total} patient${total === 1 ? '' : 's'} · ${transported} transported`,
    boardTitle: 'Command board',
    noPatients: 'No patients recorded yet.',
    transportAction: 'Transport',
    markTransported: (tag: string) => `Mark patient ${tag} transported`,
    mapEmpty: 'No patients yet — tag one on the medic view and it appears here.',
    needsDecision: 'Needs a decision',
    allMedics: (n: number) => `All medics (${n})`,
    medics: 'Medics',
    medicQuiet: (id: string, min: number) => `Medic ${id} quiet for ${min} min`,
    noContact: (id: string, min: number) => `Medic ${id} · no contact ${min} min`,
    lastTagAt: (time: string) => `Last tag at ${time}.`,
    patientNeedsReview: (tag: string) => `${tag} needs review`,
    review: 'review',
    aiDisagreement: (aiCat: string, protocolCat: string) =>
      `AI read ${aiCat}; protocol said ${protocolCat}.`,
    protocolSaidAiRead: (protocolCat: string, aiCat: string) =>
      `Protocol said ${protocolCat}, the AI read ${aiCat}.`,
    accept: 'Accept',
    override: 'Override',
    keepCategory: (word: string) => `Keep ${word}`,
    makeCategory: (word: string) => `Make ${word}`,
    immediateUnassigned: (n: number) => `${n} Immediate not assigned`,
    noHospitalYet: 'No hospital yet.',
    openTransportPlan: 'Open transport plan',
    routeBarText: (devicePct: number, cloudPct: number, rulesPct: number, total: number) =>
      `On-device ${devicePct}% · Cloud ${cloudPct}% · Rules only ${rulesPct}% (${total} tags)`,
    whereAiRan: 'Where the AI ran',
    transportPlan: 'Transport plan',
    generateTransportPlan: 'Generate transport plan',
    generateSitrep: 'Generate SITREP',
    writeSitrep: 'Write SITREP',
    planningInCloud: 'Planning in the cloud…',
    applyAssignments: 'Apply to patients',
    assignmentsApplied: 'Assignments applied',
    assignmentsLabel: (n: number) => `Assignments (${n})`,
    promptLabel: 'Prompt sent to cloud model',
    appliedAssignments: 'Assignments applied',
    demoControls: 'Demo controls',
    demo: 'Demo',
    demoSeed: 'Seed demo incident',
    demoReset: 'Reset all',
    tableCaption: 'Mass-casualty incident patients',
    colOrder: 'Order',
    colPatient: 'Patient',
    colTag: 'Tag',
    colCategory: 'Category',
    colMedic: 'Medic',
    colSynced: 'Synced',
    colStatus: 'Status',
    colHospital: 'Hospital',
    statusTransported: 'Transported',
    statusOnScene: 'On scene',
    statusReview: 'Review',
    syncedJustNow: 'Just now',
    syncedSecAgo: (s: number) => `${s}s ago`,
    syncedMinAgo: (m: number) => `${m}m ago`,
    newPatientsBatched: (count: number, breakdown: string) =>
      `${count} new patient${count === 1 ? '' : 's'} synced: ${breakdown}`,
  },

  // Landing
  landing: {
    headline: 'Mass-casualty triage without a network.',
    lede: 'Medics tag patients on their laptop with on-device AI. Command sees every patient as soon as any connection returns.',
    flow: [
      { title: 'Tag offline', body: 'START and JumpSTART' },
      { title: 'Sync later', body: 'Queued on the device' },
      { title: 'See everything', body: 'Live map at command' },
    ],
    chooseRole: 'Choose a role',
    medicTitle: 'Medic',
    medicBody: 'Tag patients at the scene',
    commandTitle: 'Command',
    commandBody: 'Run the incident board',
    incidentCode: 'Incident code',
    continueAs: (role: 'medic' | 'command') =>
      role === 'medic' ? 'Continue as Medic' : 'Continue as Command',
    loadDemo: 'Load Route 9 demo (25 patients)',
    demoCodeNote: (code: string) => `Demo build: one incident, code ${code}.`,
    signedIn: 'Signed in',
    offlineAiMissing: 'Offline AI not downloaded',
    footnote:
      'Decision support only. The START/JumpSTART rules engine assigns every category; the medic confirms it.',
  },

  // States & Errors
  common: {
    loading: 'Loading…',
    next: 'Next',
    retry: 'Retry',
    tryAgain: 'Try again',
    needsConnection: 'Needs a connection',
    close: 'Close',
    errorTitle: 'Something went wrong',
    errorBody: "Couldn't load patients.",
    skipToContent: 'Skip to content',
  },
} as const
