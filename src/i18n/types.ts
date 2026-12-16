// The shape every locale file in ./locales must implement. Adding a string
// here means adding it to *every* locale file — TypeScript will point at
// each one that's missing it.

import type { BodyZone, COARSE_ZONES, FlareFactor, HeadacheDuration, JointKey, JointRegion, LegPain, MorningStiffness, PeriodFlow, Refreshed, SensoryStimulus, SymptomTag } from '../db/types'
import type { BodyGroupId, BodyRegion } from '../lib/bodyZones'
import type { ChildTone } from '../lib/childView'
import type { SettingId } from '../lib/settingsSearch'

interface FactorText {
  label: string
  helper: string
}

/** A tuple type keeps `weekdaysFull`/`weekdaysShort` exactly 7 entries long. */
export type Week<T> = [T, T, T, T, T, T, T]

export interface Translations {
  meta: {
    htmlTitle: string
    metaDescription: string
  }

  /** The PDF buttons while the file is made. */
  pdf: {
    progress: string
  }

  tabs: {
    /** The tab bar's name for screen readers. */
    navLabel: string
    today: string
    journal: string
    trendsNew: string
    /** « Mon médecin »'s dot in the « Version simple », the last days before the appointment. */
    appointmentSoon: string
    kids: string
    settings: string
    soulager: string
    consultation: string
  }

  welcome: {
    title: string
  }

  /** Taking one's journal back from the welcome screen (a backup file or the Dropbox copies), then what is left to do on the phone. */
  restore: {
    doorsLabel: string
    /** The welcome screen's one button: on to the screen of the doors. */
    toDoors: string
    /** The screen of the doors, after the welcome: its title and the line under it. */
    doorsTitle: string
    doorsIntro: string
    startTitle: string
    startHint: string
    resumeTitle: string
    resumeHint: string
    title: string
    intro: string
    sourceLabel: string
    fromFile: string
    fromFileHint: string
    fromDropbox: string
    fromDropboxHint: string
    chooseFile: string
    removeFile: string
    passwordLabel: string
    connectDropbox: string
    connectHint: string
    dropboxDenied: string
    dropboxFailed: string
    dropboxLoading: string
    dropboxEmpty: string
    dropboxLatest: string
    submit: string
    busy: string
    back: string
    doneTitle: string
    doneTitleNamed: string
    doneIntro: string
    doneIntroSteps: string
    journalTitle: string
    journalDays: string
    lockTitle: string
    lockHint: string
    notificationsTitle: string
    notificationsHint: string
    notificationsHintTime: string
    backupDropboxTitle: string
    backupDropboxHint: string
    backupDropboxImageHint: string
    backupWebdavTitle: string
    backupWebdavHint: string
    imageTitle: string
    imageHint: string
    doIt: string
    done: string
    leavesApp: string
    toToday: string
  }

  setup: {
    byDoctorTitle: string
    /** The welcome doors, opened from the doctor's card (which has a « Version simple » box to tick). */
    byDoctorStartHint: string
    byDoctorSimpleHint: string
    byDoctorBody: string
    byDoctorDate: string
    byDoctorHint: string
    /** "Step {{n}} of {{total}}" */
    progress: string
    skipAll: string
    begin: string
    next: string
    back: string
    finish: string
    finishRerun: string
    welcomeIntro: string
    illnessTitle: string
    illnessIntro: string
    illnessOther: string
    checkIllness: string
    checkNoIllness: string
    profileTitle: string
    kidsTitle: string
    kidsHelper: string
    kidsYes: string
    kidsNo: string
    profileIntro: string
    profileHelper: string
    trackingTitle: string
    trackingIntro: string
    changeLater: string
    /** The three levels of the tracking step. */
    indicators: {
      recommendedTitle: string
      /** With illnesses declared */
      recommendedHelper: string
      /** With none: a simple starting point */
      baseHelper: string
      /** Under the recommended ones: nothing is compulsory */
      optional: string
      suggestedTitle: string
      /** « Doucement »: the first pass ticks fewer questions; the others are the ones OUCH offers after the first week. */
      gentleHelper: string
      laterTitle: string
      laterHelper: string
      /** Under the suggestions that appeared because the illnesses changed */
      addedNote: string
      othersSummary: string
      /** Rerun from Settings: nothing is changed for the person */
      rerunHelper: string
    }
    medicationsTitle: string
    medicationsIntro: string
    medicationsLater: string
    reminderTime: string
    reminderDenied: string
    doneTitle: string
    doneIntro: string
    checkName: string
    checkNoName: string
    checkParent: string
    checkFactors: string
    checkMedications: string
    checkNoMedications: string
    checkNotInstalled: string
    reportTitle: string
    reportBody: string
    sourcesTitle: string
    sourcesBody: string
    backupTitle: string
    backupBody: string
    /** Settings: button that reopens the setup */
    rerunTitle: string
    rerunHelper: string
    rerunButton: string
  }

  about: {
    title: string
    intro: string
    points: Record<'track' | 'share' | 'kids' | 'relief' | 'private', { title: string; body: string }>
    note: string
  }

  support: {
    title: string
    /** The sentence is cut around its link */
    before: string
    link: string
    after: string
    /** Read out after the link; `{{service}}` */
    opens: string
    /** `{{service}}` */
    note: string
  }

  sources: {
    title: string
    toggle: string
    intro: string
    inOuch: string
    pubmed: string
    note: string
    /** One per entry of REFERENCES, in the same order. */
    items: { summary: string; usage: string }[]
  }

  today: {
    /** The title of the day's page is a small menu: today, yesterday, and the way to an older day. */
    dayLabel: string
    /** The title's button, read out: `{{day}}` is the day shown */
    dayMenuLabel: string
    yesterday: string
    olderDay: string
    share: string
    openSettings: string
    /** One soft line under the title, by time of day, until the pain is noted */
    greeting: Record<'morning' | 'afternoon' | 'evening' | 'night', string>
    /** The same, with the first name given in the settings ({{name}}). */
    greetingNamed: Record<'morning' | 'afternoon' | 'evening' | 'night', string>
    /** Under today's title once the pain is noted, only when a first name is given ({{name}}). */
    thanksNamed: string
    backToToday: string
    shareTitle: string
    shareWeather: string
    shareWeatherHint: string
    /** The tile's hint once the day's image went to Dropbox on its own. */
    shareWeatherAutoHint: string
    kidsTile: string
    kidsTileHint: string
  }

  /** The invitation to follow new indicators, for someone who already uses the app. */
  indicatorInvite: {
    /** Accessible name of the banner */
    region: string
    /** `{{list}}`: the illnesses declared */
    banner: string
    see: string
    /** The cross: "later" */
    later: string
    sheetTitle: string
    sheetHint: string
    /** `{{n}}` ticked */
    add: string
    /** The quiet link under the button */
    notNow: string
    /** `{{list}}`: what is followed already */
    footer: string
    closeSheet: string
  }

  journal: {
    title: string
    empty: string
    share: string
    deleteConfirm: string
    delete: string
  }

  trends: {
    rangeLabel: string
    briefMean: string
    briefFlares: string
    moreTitle: string
    moreZones: string
    moreZonesHint: string
    moreTreatments: string
    moreTreatmentsHint: string
    moreHabits: string
    moreHabitsHint: string
    moreCompare: string
    moreCompareHint: string
    range7: string
    range30: string
    range90: string
    rangeAll: string
    noData: string
    /** Nothing logged at all yet */
    /** Fewer than two weeks logged; `{{n}}` days so far */
    emptyEarly: string
    notEnoughData: string
    painEvolution: string
    /** The card of what else the person noted (stiffness, wakings, joints…), over the range */
    indicatorsTitle: string
    dailyRating: string
    /** The weather look: the legend of the strip of daily weathers under the chart */
    weatherStrip: string
    weeklyMean: string
    weeklyMeanLegend: string
    flaresTitle: string
    flaresNone: string
    flaresHelper: string
    flareRange: string
    flareOngoing: string
    /** In the chart's legend and tooltip */
    flareBand: string
    /** The chips that switch what the curve shows. */
    layersLabel: string
    layerFlares: string
    layerTreatment: string
    layerTrials: string
    /** In the chart's legend. */
    trialBand: string
    /** The list under the curve. */
    timelineTitle: string
    /** `{{n}} {{n:day|days}}` */
    timelineFlare: string
    /** `{{peak}}`/10, `{{usual}}` */
    timelineFlarePeak: string
    timelineStarted: string
    /** `{{name}}`, `{{dose}}` */
    timelineDose: string
    timelineStopped: string
    /** `{{action}}` */
    timelineTrial: string
    timelineTrialRunning: string
    timelineTrialDone: string
    timelineAppointmentGp: string
    timelineAppointmentCetd: string
    timelineAppointmentKine: string
    timelineAppointmentPsy: string
    timelineAppointmentOpen: string
    zonesTitle: string
    zonesLess: string
    zonesMore: string
    /** `{{k}}` days of `{{n}}` */
    zonesDaysOf: string
    zonesNote: string
    zonesFlareTitle: string
    /** `{{n}}`, with a plural */
    zonesFlareDays: string
    zonesFlareDaysLabel: string
    zonesOtherDaysLabel: string
    zonesFlareIntro: string
    zonesFlareNone: string
    /** `{{flare}}`, `{{other}}`: the days needed */
    zonesFlareWaiting: string
    zonesFlareColFlare: string
    zonesFlareColOther: string
    /** `{{k}}` of `{{n}}` days */
    zonesFlareCell: string
    zonesFlareNote: string
    zonesWeeksTitle: string
    zonesWeeksIntro: string
    zonesWeeksFlareRow: string
    zonesWeeksNone: string
    zonesWeeksAll: string
    zonesWeeksUnlogged: string
    /** `{{date}}`, `{{k}}` days of `{{n}}` */
    zonesWeeksCell: string
    zonesWeeksNote: string
    notLogged: string
    weekdayTitle: string
    weekdayBest: string
    weekdayWorst: string
    /** `{{v}}` the day's mean */
    weekdayValue: string
    /** `{{n}}` days, `{{days}}` the weekday in the plural: "sur 12 samedis" */
    weekdayBasis: string
    /** `{{gap}}` shown, `{{n}}` the same as a number for the plural, `{{mean}}` */
    weekdayNote: string
    /** `{{n}}` days with a pain level */
    weekdayCalm: string
    /** Before every weekday has enough days: when the card will appear */
    weekdayWaiting: string
    leadsTitle: string
    /** Under the title: what the two big numbers are */
    leadsCaption: string
    leadsPrevious: string
    leadsNext: string
    /** `{{i}}` of `{{n}}` leads */
    leadsCount: string
    leadsNone: string
    leadTitleSleep: string
    leadTitleStress: string
    leadTitleActivity: string
    /** `{{action}}` as the person wrote it */
    leadTitleAction: string
    /** What each of the two numbers is about, high side then low side */
    leadSleepHigh: string
    leadSleepLow: string
    leadStressHigh: string
    leadStressLow: string
    leadActivityHigh: string
    leadActivityLow: string
    /** `{{action}}` as the person wrote it */
    leadActionHigh: string
    leadActionLow: string
    /** `{{when}}` the high side, capitalised; `{{gap}}` shown, `{{n}}` the same as a number for the plural */
    leadSentenceLower: string
    leadSentenceHigher: string
    /** An action noted on harder days: it says what is seen, not that the action does it. `{{action}}` as written, `{{gap}}`, `{{n}}` as above */
    leadActionSentenceHigher: string
    /** The same on the day's page, with the reserve in the card itself */
    leadActionSentenceHigherDay: string
    /** On the day's page, after an action that goes with a lower pain */
    leadActionLowerDayNote: string
    /** What an action that goes with a higher pain does not say */
    leadNoteActionHigher: string
    /** `{{n}}` days noted */
    leadBasisScale: string
    /** `{{n}}` days noted, `{{a}}` with the action, `{{b}}` without */
    leadBasisAction: string
    leadNoteSleep: string
    leadNoteStress: string
    leadNoteActivity: string
    leadNoteAction: string
    leadKeep: string
    leadDismiss: string
    leadKept: string
    leadUndo: string
    /** `{{n}}` leads set aside */
    leadsDismissedTitle: string
    leadsDismissedHint: string
    leadReopen: string
    leadTrialTitle: string
    /** `{{action}}` as the person wrote it */
    leadTrialBody: string
    leadTrialStart: string
    leadTrialLater: string
    leadTrialRunning: string
    trialsTitle: string
    trialsCaption: string
    /** `{{start}}` and `{{end}}` as dates */
    trialsRange: string
    /** `{{mean}}` pain, `{{n}}` days, `{{action}}` as written */
    trialsWith: string
    trialsWithout: string
    trialsFew: string
    trialsHarder: string
    trialsAgain: string
    trialsDrawn: string
    trialsNext: string
    /** In Mes traitements: the trials are in Soulager now */
    trialsMoved: string
    trialsMovedLink: string
    medicationsTitle: string
    medicationsCaption: string
    daysOne: string
    daysOther: string
    dosesOne: string
    dosesOther: string
    takenScheduled: string
    takenAsNeeded: string
    takenAsNeededWithDoses: string
    reliefShare: string
    sideEffects: string
    posologyChangeMarker: string
    reviewTitle: string
    reviewCaption: string
    reviewPickerLabel: string
    /** `{{name}}`, `{{date}}` */
    reviewStarted: string
    reviewStopped: string
    /** `{{name}}`, `{{from}}`, `{{to}}`, `{{date}}` */
    reviewDoseChanged: string
    reviewPick: string
    reviewBefore: string
    reviewAfter: string
    reviewPain: string
    reviewFlareDays: string
    reviewRescue: string
    reviewSleep: string
    reviewSideEffects: string
    reviewPerDay: string
    /** `{{h}}`, `{{m}}` */
    reviewHours: string
    reviewMinutes: string
    reviewNoSideEffects: string
    /** `{{effect}}`, `{{n}}` days */
    reviewSideEffect: string
    /** `{{before}}`, `{{after}}`: logged days */
    reviewLogged: string
    reviewNotCause: string
    reviewAlsoChanged: string
    reviewDuringFlare: string
    /** When the treatment has its own settling-in time: `{{n}}` days */
    reviewSettleNote: string
    /** `{{done}}` days passed of 28, `{{n}}` logged */
    reviewInProgress: string
    /** `{{n}}` logged so far */
    reviewNeedDays: string
    reviewSeeCurve: string
    reviewHideCurve: string
    reviewSettle: string
    reviewMeanLegend: string
    reviewUsualTitle: string
    reviewUsualHelper: string
    /** `{{gap}}` */
    reviewBeyond: string
    reviewWithin: string
    reviewUsualNote: string
    reviewLess: string
    reviewMore: string
  }

  /** Sunday-first, matching Date#getDay(). */
  weekdaysFull: Week<string>

  factors: {
    fatigue: FactorText
    sleep: FactorText
    stress: FactorText
    brainFog: FactorText
    mood: FactorText
    activity: FactorText
    weather: FactorText
    medications: FactorText
    positiveActions: FactorText
    painLocations: FactorText
    notes: FactorText
    morningStiffness: FactorText
    nightWaking: FactorText
    dailyInterference: FactorText
    unrefreshedWaking: FactorText
    swollenJoints: FactorText
    periodFlow: FactorText
    bowelBladder: FactorText
    headacheEpisode: FactorText
    legPain: FactorText
    symptomTags: FactorText
    spasms: FactorText
    feverInfection: FactorText
    newSymptomMarker: FactorText
    sensorySensitivity: FactorText
    painWords: FactorText
  }

  /** Full label of every zone identifier ("Épaule gauche"); the old coarse zones say they are old. */
  bodyZones: Record<BodyZone, string>

  /** The silhouette input: "Where does it hurt?" */
  bodyMap: {
    front: string
    back: string
    viewFront: string
    viewBack: string
    yourRight: string
    yourLeft: string
    hint: string
    left: string
    right: string
    yes: string
    /** The person says it hurts everywhere (the 'generalized' zone). */
    everywhere: string
    legacyTitle: string
    legacyHint: string
    removeLegacy: string
    none: string
    /** `{{list}}`: the chosen areas */
    chosen: string
    mapLabel: string
    groups: Record<BodyGroupId, string>
    regions: Record<BodyRegion, string>
  }

  /** Said once, in a sheet, to a journal that holds zones of the first versions; read again from Settings. */
  zonesNotice: {
    title: string
    intro: string
    before: string
    now: string
    silhouetteAlt: string
    doctorTitle: string
    doctorBody: string
    keptTitle: string
    keptBody: string
    /** `{{list}}`: the old zones the journal holds */
    mine: string
    /** When the journal holds none (read again from Settings). */
    minePlain: string
    gotIt: string
    tryIt: string
    close: string
    cardTitle: string
    cardText: string
    cardButton: string
    /** The chips of the old input, in the picture. */
    chips: string[]
    /** The old zones, without "(old)". */
    names: Record<(typeof COARSE_ZONES)[number], string>
  }

  /** « Nouveautés »: the button next to the settings, the sheet it opens, and the word of thanks. */
  news: {
    /** The button's name, and the sheet's title. */
    title: string
    /** `{{n}}`: how many items are unread (the button's name for a screen reader). */
    unreadLabel: string
    intro: string
    close: string
    /** Said beside an unread item, for a screen reader. */
    unread: string
    thanksRow: string
    thanksRowHint: string
    zonesRowHint: string
    duoRowHint: string
    simplerRowHint: string
    /** The « Version simple » and the tools « au fil des jours »: what each is, where it is switched, a button to switch it now. */

    /** The « Nouveautés » note on making OUCH simpler: one question first (what weighs on the person), then the way that answers it, with what changes, what is kept and, for the simple version, what is no longer asked. `{{list}}`: the person's own questions. */
    simpler: {
      title: string
      ask: string
      askIntro: string
      askLabel: string
      tooMuch: string
      tooMuchHint: string
      hard: string
      hardHint: string
      fine: string
      safe: string
      back: string
      changes: string
      keeps: string
      paceTitle: string
      paceScreen: string
      paceScreenShared: string
      paceOneByOne: string
      paceBell: string
      paceKeeps: string
      paceDo: string
      paceOn: string
      paceUndo: string
      simpleTitle: string
      simpleChanges: string
      notAsked: string
      notAskedOthers: string
      notAskedPain: string
      notAskedAsNeeded: string
      notAskedJournal: string
      simpleKeeps: string
      simpleDo: string
      simpleUndo: string
      toOther: string
      later: string
    }
    /** Dropbox backup and OUCH Duo, open to everyone. `ready`: said instead of the button when the backup already goes to Dropbox. */
    duo: { title: string; intro: string; backup: string; relative: string; free: string; ready: string; setUp: string; later: string; ok: string }
    thanks: {
      title: string
      /** `{{n}}`: days since the first logged day */
      days: string
      pace: string
      say: string
      kept: string
      signature: string
      ok: string
    }
  }

  weatherConditions: {
    ensoleille: string
    variable: string
    nuageux: string
    pluvieux: string
    orageux: string
    neige: string
  }

  /** « Avec tes mots »: the person's own indicators (lib/ownIndicators.ts). */
  ownIndicators: {
    tag: string
    settingsTitle: string
    settingsHelper: string
    add: string
    full: string
    edit: string
    retire: string
    /** {{name}} */
    retireConfirm: string
    sheetAdd: string
    /** {{name}} */
    sheetEdit: string
    close: string
    nameLabel: string
    nameHint: string
    namePlaceholder: string
    nameTaken: string
    formLabel: string
    formLocked: string
    forms: Record<'scale' | 'presence' | 'count', string>
    endsLabel: string
    lowPlaceholder: string
    highPlaceholder: string
    save: string
    saveEdit: string
    sheetNote: string
    /** A scale's end words when the person gave none. */
    defaultLow: string
    defaultHigh: string
    /** No, a little, yes. */
    presence: [string, string, string]
    /** 0, 1, 2, 3 or more. */
    count: [string, string, string, string]
    inlineAsk: string
    inlineLink: string
    inlineTitle: string
    inlineAdd: string
    inlineCancel: string
    inlineHint: string
    /** Journal › Mes habitudes: the card of the person's own indicators over the range. */
    journalTitle: string
    /** `{{v}}` mean, `{{n}}` days noted */
    journalScale: string
    /** `{{d}}` days present of `{{n}}` noted, `{{a}}` a little, `{{b}}` yes */
    journalPresence: string
    /** `{{d}}` days with at least one of `{{n}}` noted, `{{total}}` in all */
    journalCount: string
    journalNone: string
    journalPain: string
    retired: string
    journalNote: string
  }

  /** « Ta première semaine »: a new journal's first seven days, in « Pour toi » (in the weather) and in the Journal (in bars). */
  firstWeek: {
    caption: string
    title: string
    skyTitle: string
    /** The weather seen most often in the week, by level. */
    mostly: Record<1 | 2 | 3 | 4 | 5, string>
    /** {{day}}: the day's name. */
    clearest: string
    spread: string
    same: string
    softest: string
    next: string
    see: string
    /** For screen readers, one per day: {{day}}, {{weather}}. */
    dayWeather: string
    /** For screen readers, one per day: {{day}}, {{n}}. */
    dayPain: string
  }

  painWeatherLevels: Record<1 | 2 | 3 | 4 | 5, string>

  /** Four words for a 0–10 factor score, low to high (e.g. brainFog: ['Low', 'Moderate', 'High', 'Very high']). */
  factorIntensity: {
    fatigue: [string, string, string, string]
    stress: [string, string, string, string]
    brainFog: [string, string, string, string]
  }

  entryForm: {
    saving: string
    saved: string
    weatherOfDay: string
    painWeatherOfDay: string
    /** Shown in the weather banner before any pain level is set. */
    painWeatherEmpty: string
    /** The weather look's sky on today's page: before the pain is noted, then the pain it comes from */
    skyEmpty: string
    skyPain: string
    pain: string
    /** Under the pain title: the scale is about the whole day, not the moment. */
    painWindowToday: string
    painWindowPast: string
    painEndNone: string
    painEndExtreme: string
    /** Lighter form: under the empty counter */
    painTouch: string
    painOutOf: string
    painLess: string
    painMore: string
    whereHurts: string
    fatigueEndFine: string
    fatigueEndExhausted: string
    sleepQuality: string
    sleepEndBad: string
    sleepEndExcellent: string
    sleepDuration: string
    /** Choice of the stiffness on waking, by band. */
    morningStiffnessBands: Record<MorningStiffness, string>
    morningStiffnessSeverity: string
    morningStiffnessEndNone: string
    morningStiffnessEndStrong: string
    /** The choices 0, 1, 2 and 3 or more, in that order. */
    nightWakingOptions: [string, string, string, string]
    dailyInterferenceEndNone: string
    dailyInterferenceEndMax: string
    /** Waking rested or not, by level. */
    refreshedOptions: Record<Refreshed, string>
    /** The joints the person feels, by region ("Poignet"); the side comes from `bodyMap.left`/`right`. */
    joints: {
      no: string
      yes: string
      which: string
      regions: Record<JointRegion, string>
    }
    periodFlowOptions: Record<PeriodFlow, string>
    legPainOptions: Record<LegPain, string>
    symptomTagLabels: Record<SymptomTag, string>
    sensoryStimulusLabels: Record<SensoryStimulus, string>
    spasmsEndNone: string
    spasmsEndStrong: string
    offCycleBleeding: string
    bowelPain: string
    urinary: string
    headache: {
      question: string
      yes: string
      no: string
      duration: string
      durations: Record<HeadacheDuration, string>
      /** Heading of the signs that go with the attack */
      with: string
      aura: string
      nausea: string
      sensitivity: string
      triggers: string
      triggersPlaceholder: string
      acuteMed: string
    }
    stressEndCalm: string
    stressEndTense: string
    brainFogEndClear: string
    brainFogEndConfused: string
    moodEndHard: string
    moodEndGreat: string
    activityEndRest: string
    activityEndIntense: string
    medicationsTaken: string
    addMedicationPlaceholder: string
    removeTag: string
    addTag: string
    positiveActionsTitle: string
    addPositiveActionPlaceholder: string
    positiveActionsSuggestions: string[]
    periodToday: string
    periodHelper: string
    notes: string
    notesPlaceholder: string
    /** Shown on touch screens, where the keyboard has a microphone */
    dictateHint: string
    measuresTitle: string
    /** Under the pain on the day's page, once it is noted: the rest of the form can wait. */
    painNotedRest: string
    /** A folded part of the day's form with nothing in it yet. */
    foldNothingYet: string
    loggedAt: string
    /** Written after the day: `{{day}}` the weekday (within a week), `{{time}}` */
    loggedLateDay: string
    /** Same, a week or more later: `{{date}}` short date, `{{time}}` */
    loggedLateDate: string
    vsAverageBelow: string
    vsAverageAbove: string
    vsAverageSame: string
  }

  medications: {
    // Daily form
    taken: string
    missedHint: string
    fewerIntakes: string
    moreIntakes: string
    doseCount: string
    reliefFor: string
    sideEffectsFor: string
    editItem: string
    reliefQuestion: string
    relief: [string, string, string, string]
    reportSideEffect: string
    sideEffectsTitle: string
    sideEffectsPlaceholder: string
    sideEffectsSuggestions: string[]
    unspecifiedHint: string
    // Registry (Settings)
    title: string
    helper: string
    empty: string
    add: string
    name: string
    namePlaceholder: string
    nameTaken: string
    regimenTitle: string
    regimens: Record<'scheduled' | 'asNeeded' | 'unspecified', string>
    regimenHelpers: Record<'scheduled' | 'asNeeded' | 'unspecified', string>
    dose: string
    doseAmountPlaceholder: string
    unit: string
    /** Unit picker labels */
    units: Record<'mg' | 'g' | 'µg' | 'ml' | 'drop' | 'puff' | 'patch', string>
    /** Units after an amount: singular, plural */
    unitWords: Record<'mg' | 'g' | 'µg' | 'ml' | 'drop' | 'puff' | 'patch', [string, string]>
    perDayScheduled: string
    perDayAsNeeded: string
    reason: string
    reasonPlaceholder: string
    /** The settling-in time of a scheduled treatment (see lib/treatmentReview.ts) */
    settleTitle: string
    settleHelper: string
    /** `{{n}}` days, as an option */
    settleOption: string
    settleOther: string
    settleCustom: string
    since: string
    edit: string
    save: string
    cancel: string
    changePosology: string
    changeFrom: string
    stop: string
    stopDate: string
    stopReasonTitle: string
    stopReasons: Record<'ineffective' | 'sideEffects' | 'improved' | 'other', string>
    resume: string
    delete: string
    deleteConfirm: string
    stoppedSection: string
    stoppedOn: string
    perDayShort: string
    maxPerDayShort: string
    history: string
  }

  /** Export page (in the app's language). */
  doctorReport: {
    sendTitle: string
    sendDms: string
    sendDmsHint: string
    sendBooking: string
    sendBookingHint: string
    sendHand: string
    sendHandHint: string
    entryTitle: string
    title: string
    back: string
    recipientTitle: string
    recipients: Record<'gp' | 'painClinic', { label: string; helper: string }>
    consultationTitle: string
    consultationHelper: string
    compareTitle: string
    compareDefault: string
    compareCustom: string
    compareInvalid: string
    periodSummary: string
    fewDaysWarning: string
    noData: string
    languageTitle: string
    patientTitle: string
    patientName: string
    patientNamePlaceholder: string
    birthDate: string
    optional: string
    privacyNote: string
    agendaTitle: string
    agendaHelper: string
    agendaPlaceholder: string
    optionsTitle: string
    includeNotes: string
    includeCycle: string
    includeGuide: string
    includeGuideHint: string
    guideMissing: string
    exportPdf: string
    exporting: string
    exportHelper: string
    exportFailed: string
    fileName: string
    print: string
    preview: string
    previewLabel: string
  }

  /** The report itself (in the language chosen for the report). */
  report: {
    titleGp: string
    titlePainClinic: string
    subtitle: string
    runningGp: string
    runningPainClinic: string
    continued: string
    patient: string
    bornOn: string
    /** Illness(es) as declared by the patient in the app */
    declaredIllness: string
    declaredIllnesses: string
    period: string
    /** The period's label when it starts at the last appointment */
    periodSince: string
    periodDays: string
    comparedTo: string
    logged: string
    loggedPrev: string
    caveat: string
    footer: string
    page: string
    keyPoints: string
    painChange: string
    painChangeAbove: string
    painChangeBelow: string
    painOnly: string
    severeDays: string
    severeDaysNoPrev: string
    flaresNone: string
    flares: string
    flareRange: string
    flaresNotAssessable: string
    flaresPrev: string
    flareLongest: string
    flareOngoing: string
    markedTitle: string
    markedNote: string
    colMarkedDates: string
    colMarkedLength: string
    colMarkedFactors: string
    colMarkedNote: string
    markedOngoing: string
    markedFactors: Record<FlareFactor, string>
    /** In the flares tile: `{{n}} {{n:thing|things}}` marked by the patient */
    tileMarked: string
    /** The flares tile when only the marked periods can be counted: its name, and what stands under the number */
    tileMarkedLabel: string
    tileMarkedBy: string
    markedTimeline: string
    compareTitle: string
    compareDiffLower: string
    compareDiffHigher: string
    compareDiffSame: string
    /** `{{gap}}` is the usual gap, `{{days}}` the length of the windows */
    compareWithin: string
    compareOutside: string
    compareNoUsual: string
    compareNote: string
    colCompareGap: string
    trendUp: string
    trendDown: string
    trendFlat: string
    /** In the method: what the arrows say */
    trendNote: string
    /** The count before, when the period before is not as long as the period: `{{v}}` days out of `{{days}}` */
    beforeOfDays: string
    flaresTitle: string
    flaresTableNote: string
    flareContextTitle: string
    flareContextNote: string
    reviewTitle: string
    reviewNote: string
    /** `{{gap}}` as shown, `{{n}}` as a number for the plural */
    reviewUsual: string
    /** Band on every page of a report made in the demo */
    demoBand: string
    weekdaysTitle: string
    decisionsColDecision: string
    decisionsColJournal: string
    oneMinChanged: string
    oneMinAsNeeded: string
    oneMinAsNeededCol: string
    /** `{{n}}` days */
    oneMinNow: string
    /** `{{n}}` days */
    oneMinBefore: string
    /** `{{n}}` doses */
    oneMinDoses: string
    /** `{{n}}` days */
    oneMinDays: string
    weekdaysColDay: string
    weekdaysColMean: string
    weekdaysColGap: string
    weekdaysColDays: string
    /** `{{overall}}`, `{{min}}` days of the least represented weekday, `{{band}}` */
    weekdaysNote: string
    weekdaysLegend: string
    /** "Before the good days": lib/beforeGoodDays.ts over the whole diary */
    goodDaysTitle: string
    goodDaysColMeasure: string
    goodDaysColSeen: string
    goodDaysColChance: string
    /** `{{n}}` rows of good days */
    goodDaysNote: string
    goodDaysMeasures: Record<'sleepHours' | 'sleepQuality' | 'stressLevel' | 'fatigueLevel' | 'brainFog' | 'moodLevel', string>
    colReviewChange: string
    colReviewPain: string
    colReviewFlares: string
    colReviewRescue: string
    colReviewDays: string
    colReviewNotes: string
    /** `{{n}}` days passed of 28 */
    reviewInProgress: string
    /** `{{before}}`, `{{after}}` logged days */
    reviewTooFew: string
    /** `{{list}}` */
    reviewAlsoChanged: string
    reviewDuringFlare: string
    reviewSettle: string
    /** `{{list}}` */
    reviewSideEffects: string
    reviewSideEffect: string
    reviewPerDay: string
    colFlareStart: string
    colFlareTreatment: string
    /** `{{v}}`: the usual figure, under the one before the flare */
    flareContextUsual: string
    colFlareDates: string
    colFlareLength: string
    colFlarePeak: string
    colFlareUsual: string
    colFlareRescue: string
    flareDays: string
    /** The length of a flare still under way, and of one followed by days without an entry. */
    flareLengthOngoing: string
    flareLengthAtLeast: string
    flareRescue: string
    chartHintFlares: string
    chartSummaryFlares: string
    doseChange: string
    medStarted: string
    medStopped: string
    sideEffectReported: string
    sideEffectReportedOnce: string
    missedDoses: string
    rescueDays: string
    rescueItem: string
    rescueItemNoCount: string
    tileMeanPain: string
    tileSevere: string
    tileMild: string
    tileSleep: string
    briefTitle: string
    briefMean: string
    briefDown: string
    briefUp: string
    briefFlat: string
    briefSevere: string
    briefNoSevere: string
    briefFlares: string
    briefAnd: string
    tocTitle: string
    tocPage: string
    partSummary: string
    partRange: string
    partPain: string
    partPainHint: string
    partTreatments: string
    partTreatmentsHint: string
    partSymptoms: string
    partSymptomsHint: string
    partContext: string
    partContextHint: string
    partNotes: string
    partNotesHint: string
    partMethod: string
    partMethodHint: string
    mixThis: string
    mixPts: string
    tileMedian: string
    tileVariability: string
    dayMix: string
    mixMild: string
    mixModerate: string
    mixSevere: string
    before: string
    range: string
    sleepQuality: string
    hours: string
    painChart: string
    chartHint: string
    previousPeriod: string
    sinceConsultation: string
    severeThreshold: string
    treatments: string
    treatmentsSince: string
    noTreatments: string
    colTreatment: string
    colPosology: string
    colUse: string
    colRelief: string
    colSideEffects: string
    regimens: Record<'scheduled' | 'asNeeded' | 'unspecified', string>
    takenDays: string
    adherence: string
    prnUse: string
    usedDays: string
    maxUsed: string
    aboveMax: string
    withoutCount: string
    notAsked: string
    reliefModStrong: string
    ofIntakes: string
    none: string
    perIntake: string
    maxPrescribed: string
    until: string
    notDescribed: string
    reliefLevels: [string, string, string, string]
    reliefLegend: string
    symptoms: string
    colSymptom: string
    colBefore: string
    colPeriod: string
    colDiff: string
    colTrend: string
    trendStable: string
    trendBetter: string
    trendWorse: string
    symptomsNote: string
    symptomLabels: Record<'fatigueLevel' | 'sleepQuality' | 'sleepHours' | 'brainFog' | 'moodLevel' | 'stressLevel' | 'activityLevel' | 'dailyInterference' | 'spasms' | 'sensorySensitivity', [string, string]>
    /** Morning stiffness, as the patient noted it (not validated): the days in each band, described. */
    stiffness: {
      title: string
      /** `{{n}}` days noted over the period */
      noted: string
      /** `{{band}}` */
      commonest: string
      /** `{{v}}` mean 0–10, `{{n}}` days */
      severity: string
      note: string
      bands: Record<MorningStiffness, string>
      /** `{{n}}` days, the band follows */
      band: string
    }
    /** Wakings because of pain, as the patient noted them (not validated), described. */
    /** The person's own indicators (lib/ownSummary.ts). */
    own: {
      title: string
      /** `{{name}}`, `{{ends}}` (scaleEnds or empty), `{{v}}` mean, `{{n}}` days noted */
      scale: string
      /** `{{low}}`, `{{high}}`: the person's words at both ends */
      scaleEnds: string
      /** `{{v}}` mean over the period before */
      scalePrevious: string
      /** `{{name}}`, `{{d}}` days present of `{{n}}` noted, `{{a}}` a little, `{{b}}` yes */
      presence: string
      /** `{{name}}`, `{{d}}` days with at least one of `{{n}}` noted, `{{total}}` in all */
      count: string
      note: string
    }
    nightWakings: {
      title: string
      /** `{{n}}` days noted, `{{w}}` of them with at least one waking */
      noted: string
      /** `{{v}}` mean per day noted */
      mean: string
      note: string
    }
    /** The other indicators the patient noted (waking, joints, cycle, headaches), described over the period. */
    indicators: {
      title: string
      /** `{{list}}`, `{{n}}` days noted */
      refreshed: string
      /** `{{yes}}` days with a yes, `{{n}}` days noted */
      joints: string
      /** `{{list}}` */
      jointsTop: string
      /** `{{list}}` */
      flow: string
      /** `{{label}}`, `{{n}}` days with a yes, `{{k}}` days noted */
      yesDays: string
      /** `{{n}}` days with a headache, `{{k}}` days noted, `{{m}}` with an attack medication */
      headache: string
      /** `{{a}}` aura, `{{b}}` nausea, `{{c}}` light or noise */
      headacheDetails: string
      /** `{{list}}` */
      headacheDurations: string
      /** `{{list}}` */
      headacheTriggers: string
      /** One sentence of reference points for medication overuse headache, with `{{ref}}` the number of its source; only in the report */
      headacheReference: string
      /** `{{label}}`, `{{n}}` days */
      item: string
      note: string
      refreshedLevels: Record<Refreshed, string>
      flowLevels: Record<PeriodFlow, string>
      durations: Record<HeadacheDuration, string>
      jointNames: Record<JointKey, string>
      offCycle: string
      bowelPain: string
      urinary: string
      legPainLevels: Record<LegPain, string>
      /** `{{label}}` the leg pain level */
      leg: string
      tagLabels: Record<SymptomTag, string>
      /** `{{n}}` days with a sign, `{{k}}` days noted */
      stimuliLine: string
      stimuliTop: string
      stimulusLabels: Record<SensoryStimulus, string>
      tagsLine: string
      /** `{{list}}` */
      tagsTop: string
      feverInfection: string
      /** The patient's own marker: said as theirs */
      newSymptom: string
    }
    zones: string
    zonesNote: string
    zonesWpi: string
    zonesFigureAlt: string
    zonesFront: string
    zonesBack: string
    zonesScale: string
    /** `{{n}}` */
    zonesAreas: string
    /** `{{mean}}`, `{{days}}` */
    zonesMean: string
    /** `{{n}}`, with a plural */
    zonesWidespread: string
    /** `{{n}}`, with a plural */
    zonesOld: string
    agenda: string
    /** `{{date}}`: the day of the last appointment */
    lastNoteTitle: string
    noticed: string
    noticedNote: string
    /** `{{name}}`, then each side: `{{a}}` pain with `{{aLabel}}`, `{{aN}}` days; `{{b}}`… the other side */
    noticedLine: string
    noticedSleep: string
    noticedStress: string
    noticedActivity: string
    noticedSleepHigh: string
    noticedSleepLow: string
    noticedStressHigh: string
    noticedStressLow: string
    noticedActivityHigh: string
    noticedActivityLow: string
    /** `{{action}}` as the patient wrote it */
    noticedActionHigh: string
    noticedActionLow: string
    /** `{{action}}`, the week `{{from}}` to `{{to}}`, then pain `{{a}}` on `{{aN}}` days with it and `{{b}}` on `{{bN}}` days without */
    noticedTrialLine: string
    noticedTrialNote: string
    noticedTrialDrawnLine: string
    noticedTrialNext: string
    noticedTrialDrawnNote: string
    /** Added when a week's days with the action were the harder ones */
    noticedTrialHarder: string
    notes: string
    notesHintGp: string
    notesHintAll: string
    method: string
    methodGp: string
    methodCollect: string
    methodCalc: string
    methodLimits: string
    references: string
    referenceUsesLabel: string
    /** One per entry of REFERENCES, in the same order: how the report uses it. */
    referenceUses: string[]
    completeness: string
    /** `{{late}}` days written two days or more after, out of `{{total}}` logged days */
    lateEntries: string
    /** The days-by-pain chart's title when its bars are the five bands of the weather (most days noted with the faces) */
    distributionBands: string
    /** `{{n}}` days noted in the « Version simple » (five faces for the pain, three for the sleep), out of `{{total}}` logged days */
    simpleDays: string
    /** `{{list}}`: the labels the patient noted on days, each as `contributorDays` */
    contributors: string
    /** `{{label}}` (lower case), `{{n}}` days */
    contributorDays: string
    /** `{{n}}` quiet days the patient chose in the period */
    restDays: string
    intensity: string
    distribution: string
    distPrev: string
    distCur: string
    colMeanSd: string
    colMedianIqr: string
    colMinMax: string
    colFlares: string
    categoriesNote: string
    evolution: string
    timelineScheduled: string
    timelineAsNeeded: string
    weekly: string
    colWeek: string
    colDays: string
    colMeanPain: string
    nonDrug: string
    nonDrugHint: string
    calendar: string
    notLogged: string
    consultation: string
    weekdayInitials: [string, string, string, string, string, string, string]
    associations: string
    colFactor: string
    colStrength: string
    strengths: [string, string, string, string]
    factorLabels: Record<'sleepQuality' | 'sleepHours' | 'stress' | 'activityPrev' | 'positiveActions' | 'pressure' | 'fatigue', string>
    factorNotes: Record<'sleepQuality' | 'sleepHours' | 'activityPrev' | 'positiveActions' | 'pressure' | 'fatigue', string>
    contexts: string
    yes: string
    otherwise: string
    contextLabels: Record<'afterActive' | 'actions' | 'period', string>
    associationsNote: string
  }

  weatherField: {
    label: string
    autoFill: string
    fetching: string
    unknownError: string
    temperatureLabel: string
    temperaturePlaceholder: string
  }

  calendar: {
    prevMonth: string
    /** The way back to the current month, shown when another month is open */
    today: string
    /** Its accessible name: the tab bar has an "Aujourd'hui" too */
    todayLabel: string
    nextMonth: string
    legend: string
    /** Added to a day's name for a screen reader, and the legend's entry */
    flareDay: string
    /** A day with something noted but no pain level; a screen reader's label and the legend's entry */
    noPain: string
    /** The weather look: the band above the mosaic, and for a screen reader the days of each weather */
    monthSky: string
    monthSkyDays: string
    weekdaysShort: Week<string>
  }

  backup: {
    exportTitle: string
    exportHelper: string
    passwordPlaceholder: string
    exportButton: string
    exporting: string
    exportPasswordTooShort: string
    exportSuccess: string
    exportError: string
    importTitle: string
    importHelper: string
    chooseFile: string
    removeFile: string
    importButton: string
    importing: string
    importSuccessOne: string
    importSuccessOther: string
    importGenericError: string
    invalidFile: string
    invalidBackup: string
    fileTooLarge: string
    lastBackup: string
    neverBackedUp: string
    /** On a phone: the button opens the share sheet */
    shareButton: string
    shareHelper: string
    shareSuccess: string
    whereTitle: string
    whereFiles: string
    whereFolder: string
    whereDropbox: string
    whereAlways: string
  }

  lock: {
    dialogLabel: string
    title: string
    hint: string
    /** `{{n}}` digits typed, for a screen reader */
    typed: string
    show: string
    hide: string
    showLabel: string
    hideLabel: string
    erase: string
    forgot: string
    forgotTitle: string
    forgotText: string
    forgotAfter: string
    forgotAction: string
    wrong: string
    /** `{{n}}` seconds */
    waitSeconds: string
    /** `{{n}}` minutes */
    waitMinutes: string
  }

  lockSettings: {
    title: string
    helper: string
    delayTitle: string
    /** In the order of the delays: right away, 1, 5, 15 minutes */
    delays: [string, string, string, string]
    lockNow: string
    change: string
    cancel: string
    close: string
    finish: string
    activateTitle: string
    backupText: string
    /** `{{date}}` */
    lastBackup: string
    noBackup: string
    backupFirst: string
    continueWithout: string
    continue: string
    chooseTitle: string
    chooseText: string
    confirmTitle: string
    confirmText: string
    different: string
    doneTitle: string
    /** After changing or removing the code */
    doneOtherTitle: string
    doneText: string
    currentTitle: string
    changeTitle: string
    removeTitle: string
    removeText: string
    changed: string
    removed: string
    saveFailed: string
    /** On iPhone the app switcher's picture can show the last screen */
    previewNote: string
  }

  autoBackup: {
    title: string
    intro: string
    choose: string
    active: string
    /** `{{date}}`, `{{size}}` */
    lastCopy: string
    noCopyYet: string
    backupNow: string
    backingUp: string
    restore: string
    stop: string
    /** `{{provider}}` */
    stopNote: string
    /** `{{provider}}` in the third line */
    trust: [string, string, string]
    /** Replaces the third trust line while the daily weather image is on. */
    trustWithImage: string
    /** `{{provider}}` in `auth` and `quota` */
    failure: { auth: string; network: string; quota: string; other: string; mismatch: string; unreadable: string }
    /** `{{detail}}` */
    failureDetail: string
    /** `{{date}}` */
    lastGood: string
    /** `{{n}}` */
    kb: string
    providers: { dropbox: string; drive: string; webdav: string; memory: string }
    wizard: {
      /** `{{n}}`, `{{total}}` */
      step: string
      cancel: string
      back: string
      next: string
      finish: string
      whereTitle: string
      whereText: string
      /** Stands for the provider in the trust lines, before one is chosen */
      anyProvider: string
      soon: string
      passwordTitle: string
      passwordText: string
      passwordLabel: string
      confirmLabel: string
      tooShort: string
      different: string
      doneTitle: string
      sending: string
      /** `{{provider}}` */
      done: string
      sendFailed: string
      /** `{{provider}}` */
      toProvider: string
      /** `{{provider}}` */
      redirectNote: string
      /** `{{provider}}` */
      denied: string
      /** `{{provider}}` */
      linkFailed: string
      /** The form for a server of one's own (WebDAV). Shown on the password step. */
      server: {
        title: string
        text: string
        urlLabel: string
        urlPlaceholder: string
        userLabel: string
        passwordLabel: string
        passwordNote: string
        test: string
        testing: string
        ok: string
        /** What the test found, by problem. `{{detail}}` is the technical detail. */
        problems: { invalid: string; insecure: string; unreachable: string; auth: string; notfound: string; refused: string }
        helpTitle: string
        helpIntro: string
        /** `{{origin}}` */
        helpSteps: string
        helpApache: string
        helpNginx: string
        helpNote: string
      }
    }
    restorePanel: {
      title: string
      hint: string
      empty: string
      verify: string
      /** `{{n}}` */
      verifyOk: string
      verifyBad: string
      restoreThis: string
      passwordLabel: string
      /** `{{n}}` */
      restored: string
      close: string
      loadError: string
    }
  }

  backupReminder: {
    title: string
    never: string
    stale: string
    backup: string
    later: string
  }

  leadHints: {
    promptLabel: string
    promptSee: string
    promptLater: string
    close: string
    trialLabel: string
    /** `{{action}}` as the person wrote it, `{{n}}` days with it out of seven */
    trialTitle: string
    /** `{{day}}` of seven */
    trialDay: string
    /** `{{action}}` in the middle of a sentence, `{{where}}` the title of the "what helped" field */
    trialNote: string
    trialStop: string
    trialDoneLabel: string
    /** After a trial whose days with the action were the harder ones */
    trialHarder: string
    trialSmall: string
    trialFew: string
    trialSame: string
    trialOther: string
    trialKept: string
    trialWords: string
    calmLabel: string
    calmBody: string
    calmThanks: string
    monthLabel: string
    monthIntro: string
    monthTrials: string
    monthSoftest: string
    monthBack: string
    /** The same, for a single flare (no average). */
    monthBackOne: string
    monthThanks: string
    trialKeep: string
    trialAgain: string
    trialDidIt: string
    trialDidItNoted: string
    trialNeedIt: string
    trialRescueTitle: string
    trialRescueUndo: string
    trialRescues: string
    trialEnd: string
    trialBannerLabel: string
    trialBannerEyebrow: string
    /** Banner line before its word in colour: « Ton essai commence » + « demain » */
    trialBannerStart: string
    trialBannerStartWord: string
    /** + trialWordWith / trialWordWithout */
    trialBannerToday: string
    trialBannerTomorrow: string
    trialBannerWaiting: string
    trialBannerWaitingWord: string
    trialBannerReady: string
    trialBannerReadyWord: string
    trialWordWith: string
    trialWordWithout: string
    /** The card's title: « Chaleur : est-ce que ça » + « t’aide » + « ? » (the action as the person wrote it, capitalised) */
    trialQuestion: string
    trialQuestionWord: string
    trialQuestionEnd: string
    trialCardToday: string
    trialCardTomorrow: string
    trialCardAfter: string
    trialCardADay: string
    trialCardHidden: string
    trialCardHiddenLater: string
    trialCardHiddenSub: string
    trialCardReady: string
    trialCardTurn: string
    trialCardTurnLabel: string
    trialCardAnswer: string
    trialCardAnswerSub: string
    trialCardCaption: string
    trialCardCaptionStart: string
    trialReadyNote: string
    trialNothingMore: string
    trialRescueKept: string
    trialChipWith: string
    trialChipWithout: string
    trialResultEyebrow: string
    trialResultLabel: string
    /** The result's sentence, then its word in colour, then a full stop */
    trialOutcomeLower: string
    trialOutcomeLowerWord: string
    trialOutcomeSame: string
    trialOutcomeSameWord: string
    trialOutcomeHigher: string
    trialOutcomeHigherWord: string
    trialOutcomeFew: string
    trialResultWith: string
    trialResultWithout: string
    trialNextSame: string
    trialNextOpposite: string
    trialNextPlain: string
    trialFirstAnswer: string
    trialFewAgain: string
    weeklyLabel: string
    /** `{{action}}` in the middle of a sentence */
    weeklyAction: string
    weeklySleep: string
    weeklySee: string
  }
  /** The quiet line under the title of the day's page, and the sheet it opens. */
  /** « Ce qu'on a décidé »: decisions noted after an appointment and what the journal shows since (lib/decisions.ts). Shared by the app and the report. */
  decisions: {
    title: string
    hint: string
    kinds: Record<'treatment' | 'habit' | 'trial' | 'exam' | 'other', string>
    placeholders: Record<'treatment' | 'habit' | 'trial' | 'exam' | 'other', string>
    trialActionLabel: string
    trialHint: string
    trialBusy: string
    trialNotStarted: string
    /** `{{day}}`, `{{length}}` */
    trialRunning: string
    /** `{{with}}`, `{{nWith}}`, `{{without}}`, `{{nWithout}}` */
    trialResult: string
    /** `{{with}}`, `{{without}}` */
    trialNext: string
    trialTooFew: string
    byDoctor: string
    medLabel: string
    medNone: string
    actionLabel: string
    perWeekLabel: string
    /** The physio's exercises: the gentle version for a bad day. */
    gentleLabel: string
    gentlePlaceholder: string
    gentleHint: string
    /** `{{text}}`: the gentle version, under the decision */
    gentleShown: string
    /** `{{n}}` times a week */
    perWeek: string
    everyDay: string
    add: string
    remove: string
    /** `{{date}}` */
    sinceTitle: string
    /** `{{before}}`, `{{after}}`, `{{n}}` logged days after, `{{settle}}` */
    treatment: string
    /** `{{settle}}` */
    treatmentWait: string
    treatmentNoBefore: string
    /** `{{n}}` days, `{{list}}` */
    effects: string
    noEffects: string
    /** `{{done}}`, `{{action}}` */
    habitDone: string
    /** `{{planned}}` */
    habitPlanned: string
    /** `{{n}}`: days of physio exercises done in part */
    habitPartial: string
    /** `{{with}}`, `{{without}}` */
    habitPain: string
    caveat: string
    declared: string
  }
  /** « Mes traitements », in Consultations: the list and the prescription, and the ways to and from it. */
  treatments: {
    kicker: string
    rowCount: string
    rowNone: string
    rowPrescription: string
    notTracked: string
    startTracking: string
    effectsRow: string
    effectsHint: string
    settingsMoved: string
    settingsOpen: string
    journalLine: string
    journalLink: string
  }
  consultation: {
    /** Card on the day's page, a few days before: `{{date}}` and `{{n}} {{n:day|days}}` */
    cardLabel: string
    cardSoon: string
    cardAfter: string
    prepare: string
    note: string
    later: string
    sheetTitle: string
    close: string
    dateLabel: string
    questionsTitle: string
    questionPlaceholder: string
    addQuestion: string
    /** `{{q}}` is the question */
    removeQuestion: string
    noQuestions: string
    goalTitle: string
    goalPlaceholder: string
    /** `{{date}}`: the day of the last appointment */
    sinceTitle: string
    /** `{{now}}` and `{{before}}`: mean pain since, and over the same length before */
    sinceBody: string
    sinceBodyNoPrev: string
    /** `{{n}} {{n:thing|things}}` since the last appointment */
    keptTitle: string
    keptNone: string
    sinceDetected: string
    sinceMarked: string
    sinceNote: string
    reportNoteToggle: string
    seeReport: string
    afterTitle: string
    afterHint: string
    happened: string
    notesPlaceholder: string
    save: string
    remove: string
    /** Prefix of the goal line in the report's list */
    goalPrefix: string
    pageKicker: string
    /** « Montrer à… »: one row for every carer who has a screen made for them, opening a sheet that asks who the person is seeing */
    showToSection: string
    showToRow: string
    /** Who the row's hint names, in lower case, joined as a list (« ton médecin, ton kiné ou quelqu’un qui ne te connaît pas ») */
    showToWho: { doctor: string; physio: string; pharmacy: string; psy: string; stranger: string }
    showToTitle: string
    showToIntro: string
    showToDoctor: string
    showToDoctorHint: string
    showToPhysio: string
    showToPharmacy: string
    showToPsy: string
    showToStranger: string
    showToClose: string
    /** The MDPH file, under its own small title */
    papersTitle: string
    pastTitle: string
    pastHint: string
    pastSheetTitle: string
    pastQuestions: string
    pastGoal: string
    pastNote: string
    pastNoNote: string
    pastDelete: string
    pastDeleteConfirm: string
    pastSave: string
    nextTitle: string
    noneTitle: string
    noneHint: string
    inDays: string
    todayLabel: string
    passedLabel: string
    prepareReport: string
    addAppointment: string
    questionsRow: string
    questionsCount: string
    questionsNone: string
    afterRow: string
    afterRowHint: string
    prescriptionRow: string
    reportNote: string
    settingsTitle: string
    settingsNone: string
    /** Report form: the list is filled from the preparation */
    reportFilled: string
    kindTitle: string
    kindGp: string
    kindCetd: string
    kindKine: string
    kindPsy: string
    pastNoteKine: string
    doctorLabel: string
    doctorPlaceholder: string
    /** Card on the day's page, with the professional's name: `{{name}}` */
    cardSoonWith: string
    cardAfterWith: string
  }
  /** « Mon année »: the story of the year, told by the journal (lib/yearReview.ts). {{year}}, {{next}}, {{n}}… as named */
  year: {
    entryKicker: string
    entryTitle: string
    entryBody: string
    open: string
    later: string
    tileTitle: string
    tileHint: string
    close: string
    next: string
    previous: string
    tapHint: string
    coverBody: string
    coverBodySince: string
    skyKicker: string
    skyTitle: string
    skyGentleBefore: string
    skyGentleMarked: string
    skyGentleAfter: string
    skyNoGentle: string
    flaresKicker: string
    flaresTitle: string
    days: string
    calm: string
    calmKicker: string
    calmTitle: string
    calmDates: string
    helpedKicker: string
    helpedTitle: string
    helpedRow: string
    helpedNote: string
    didKicker: string
    didTitle: string
    didDays: string
    didTrial: string
    didTrials: string
    /** `{{n}}` trials, all of `{{action}}` */
    didTrialsSame: string
    /** One action of the list tried `{{n}}` times */
    trialTimes: string
    didNote: string
    didAppointments: string
    endTitle: string
    endBody: string
    keep: string
    cardKicker: string
    cardKickerNamed: string
    cardTitle: string
    cardTitleNoGentle: string
    tileFlares: string
    tileFlaresSub: string
    tileCalm: string
    tileCalmSub: string
    tileHelpedSub: string
    tileTrials: string
    tileNote: string
    tileNoteSub: string
    wishLabel: string
    wishPlaceholder: string
    wishHint: string
    share: string
    making: string
    failed: string
    back: string
    progress: string
  }
  /** « Les mots de ma douleur »: our own palette of everyday words (lib/painWords.ts); not a questionnaire, no score */
  painWords: {
    title: string
    /** {{list}} the usual words */
    usual: string
    asUsual: string
    /** {{list}} the words of the last day with words, while there are too few days for usual ones */
    lastTime: string
    asLast: string
    different: string
    todayLike: string
    firstTime: string
    other: string
    otherLabel: string
    add: string
    /** Said when three words are already chosen */
    max: string
    words: Record<'burning' | 'shocks' | 'shooting' | 'tingling' | 'numbness' | 'tightness' | 'crushing' | 'pulling' | 'cramps' | 'throbbing' | 'dull' | 'tender', string>
    /** On the lighter form of a flare day */
    lightLabel: string
    trendsTitle: string
    /** {{n}} days with words */
    trendsIntro: string
    trendsIntroNoFlare: string
    /** {{word}}, {{f}} flare days among its {{n}} days */
    trendsFlare: string
    /** {{n}} */
    days: string
    /** {{n}} days with words */
    reportLine: string
    /** {{list}} */
    reportTop: string
    /** {{word}} {{n}} */
    reportItem: string
    /** {{word}} {{n}} {{f}} */
    reportItemFlare: string
    reportNote: string
  }
  /** « Mon dossier MDPH »: the journal for the request form (cerfa 15692*01) and the medical certificate (cerfa 15695*01). See lib/mdph.ts */
  mdph: {
    /** The medical certificate: page 1's patient box (lib/mdphCertificate.ts) and the notes for the doctor */
    cert: {
      title: string
      intro: string
      open: string
      sheetTitle: string
      sheetIntro: string
      birth: string
      dossier: string
      needs: string
      /** `{{n}}` characters of `{{max}}` */
      needsHint: string
      needsEmpty: string
      needsReset: string
      byHand: string
      make: string
      failed: string
      fileName: string
      notesTitle: string
      notesIntro: string
    }
    /** « Mon formulaire pré-rempli »: the review before OUCH writes into the official form (lib/mdphForm.ts) */
    form: {
      title: string
      intro: string
      open: string
      sheetTitle: string
      close: string
      lastName: string
      firstNames: string
      namesHint: string
      birth: string
      birthSub: string
      kindSub: string
      /** `{{n}}` needs */
      b2: string
      b2Sub: string
      /** `{{n}}` months */
      b3Sub: string
      d1Sub: string
      asksSub: string
      cmiNote: string
      under20: string
      byHandTitle: string
      byHand: string
      reread: string
      make: string
      making: string
      failed: string
      fileName: string
    }
    /** « Ton parcours »: which parts of the request form to fill in (lib/mdphParcours.ts) */
    parcours: {
      title: string
      intro: string
      kindLabel: string
      kinds: Record<'first' | 'changed' | 'review' | 'renewal', string>
      /** The box of page 1, in the form's own French words (the form exists in French only) */
      formKinds: Record<'first' | 'changed' | 'review' | 'renewal', string>
      asksLabel: string
      asksHint: string
      asks: Record<'aah' | 'rqth' | 'orientation' | 'cmi' | 'pch' | 'unsure', string>
      studying: string
      partsTitle: string
      /** `{{n}}` parts to fill in */
      partsCount: string
      /** `{{from}}`–`{{to}}` pages */
      pages: string
      partNames: Record<'A' | 'B' | 'C' | 'D' | 'E' | 'F', string>
      reasons: Record<'always' | 'needs' | 'renewalSkip' | 'studying' | 'notStudying' | 'askWork' | 'askAah' | 'workMaybe' | 'carer', string>
      /** What to do in parts A and E, which depends on the answers: `{{kind}}`, the box to tick on page 1 */
      partA: string
      /** `{{list}}` the requests to tick in part E */
      partE: string
      partENone: string
      /** `{{boxes}}` the boxes OUCH has cards for */
      helped: string
      seeCard: string
      fill: Record<'yes' | 'maybe' | 'no', string>
      attachTitle: string
      attach: Record<'certificate' | 'reports' | 'identity' | 'address' | 'protection', string>
      attachNote: string
      boxesTitle: string
    }
    row: string
    rowHint: string
    title: string
    back: string
    intro: string
    periodLabel: string
    /** {{n}} months */
    periodOption: string
    /** {{from}}, {{logged}}, {{span}} */
    span: string
    /** {{from}}, {{logged}}, {{span}}: the journal began inside the period */
    spanShorter: string
    tooFew: string
    /** {{box}}, a box of the request form, and {{page}}, its page on cerfa 15692*01 */
    refForm: string
    /** {{box}}, a part of the medical certificate */
    refCert: string
    b3Title: string
    d1Title: string
    d1Hint: string
    b2Title: string
    b2Intro: string
    b2Kept: string
    c3Title: string
    c3Intro: string
    c3None: string
    c5Title: string
    c5None: string
    copy: string
    copied: string
    copyFailed: string
    /** The parts of the sentence for the form, each said only when the journal supports it */
    s: {
      journal: string
      flaresOne: string
      flaresMany: string
      strong: string
      interference: string
      nights: string
      stiffness: string
      rest: string
      d1Flares: string
      d1Strong: string
      d1Todo: string
    }
    gestures: Record<'hygiene' | 'dressing' | 'shopping' | 'meals' | 'eating' | 'housework' | 'health' | 'moveHome' | 'goOut' | 'moveOut' | 'vehicle' | 'transport' | 'leisure' | 'social' | 'family', string>
    answers: Record<'often' | 'sometimes' | 'no', string>
    docPreview: string
    exportPdf: string
    exporting: string
    exportHelper: string
    exportFailed: string
    print: string
    /** The page for the doctor */
    doc: {
      pathology: string
      /** `{{list}}` illnesses as declared */
      pathologyLine: string
      pathologyNote: string
      /** Part 3, months sorted as the certificate asks */
      classesIntro: string
      over15: string
      upTo15: string
      noneMonth: string
      /** `{{n}}` months */
      monthsCount: string
      certRubric: string
      answer: string
      otherGestures: string
      certGestures: Record<'hygiene' | 'dressing' | 'eating' | 'moveHome' | 'moveOut', string>
      heading: string
      title: string
      /** {{name}} */
      titleNamed: string
      /** {{from}}, {{to}}, {{logged}}, {{span}} */
      meta: string
      frequency: string
      evolution: string
      treatments: string
      nights: string
      gestures: string
      /** {{n}}, a part of the certificate */
      certPart: string
      /** The nights and mornings: clinical signs (part 3) and their impact (part 6) */
      nightsPart: string
      month: string
      logged: string
      flareDays: string
      strongDays: string
      /** {{n}} days in that month inside the period */
      partialMonth: string
      chartLabel: string
      /** {{n}} */
      lineLabel: string
      /** {{n}} flares, {{total}} days */
      flaresSummary: string
      /** {{from}}, {{to}}, {{days}} */
      flare: string
      ongoing: string
      noFlare: string
      nightsRow: string
      sleepRow: string
      stiffnessRow: string
      interferenceRow: string
      /** {{n}} of {{tracked}} */
      ofTracked: string
      /** {{h}} */
      hours: string
      asNeeded: string
      effectsNoted: string
      stoppedForEffects: string
      /** {{n}} */
      careRow: string
      /** {{list}} */
      often: string
      /** {{list}} */
      sometimes: string
      declared: string
      foot: string
    }
  }
  careSheet: {
    /** Row on the Consultation tab */
    row: string
    rowHint: string
    title: string
    back: string
    intro: string
    languageLabel: string
    edit: string
    exportPdf: string
    exporting: string
    print: string
    exportHelper: string
    exportFailed: string
    /** A pointer to the phone's own medical ID, readable on a locked phone */
    lockedTitle: string
    lockedText: string
    /** Prompts on the preview, for what only the person can say */
    addAllergies: string
    addContacts: string
    addNote: string
    /** The form */
    formTitle: string
    allergiesTitle: string
    allergyPlaceholder: string
    /** `{{name}}` */
    removeAllergy: string
    addAllergy: string
    contactsTitle: string
    contactLabelPlaceholder: string
    contactPhonePlaceholder: string
    addContact: string
    /** `{{n}}` */
    removeContact: string
    noteTitle: string
    notePlaceholder: string
    formHelper: string
    close: string
    /** The sheet itself, read in the language chosen for it */
    doc: {
      heading: string
      /** `{{n}}` */
      age: string
      /** `{{date}}` */
      filledOn: string
      illnesses: string
      treatments: string
      allergies: string
      pain: string
      helps: string
      note: string
      contacts: string
      diagnosed: string
      /** `{{year}}` */
      diagnosedIn: string
      suspected: string
      asNeeded: string
      /** `{{range}}` */
      painUsual: string
      painUsualNote: string
      rangeTo: string
      /** `{{list}}` */
      painZones: string
      sideEffects: string
      effectStopped: string
      disclaimer: string
    }
  }
  prescription: {
    cardLabel: string
    /** `{{date}}`: the day it ends */
    cardSoon: string
    cardEnded: string
    done: string
    later: string
    sheetTitle: string
    close: string
    durationTitle: string
    /** `{{n}} {{n:month|months}}` */
    months: string
    other: string
    otherMonths: string
    startLabel: string
    remindTitle: string
    remind7: string
    remind14: string
    labelLabel: string
    labelPlaceholder: string
    /** `{{end}}` and `{{remind}}`: the day it ends and the day the reminder comes */
    summary: string
    renewableHint: string
    save: string
    remove: string
    settingsTitle: string
    settingsNone: string
    /** `{{end}}` */
    settingsCurrent: string
    /** In the appointment sheet: what to remember, and the prescription given at it */
    prepTitle: string
    prepNone: string
    prepCurrent: string
    prepAsk: string
    prepAskQuestion: string
    afterTitle: string
    afterHint: string
  }
  /** « Une journée à part ? »: the one link under the day's pain that offers a quiet day or a harder stretch */
  dayApart: {
    link: string
    title: string
    intro: string
    close: string
    restTitle: string
    restBody: string
    markedTitle: string
    markedBody: string
  }
  /** "Journée tranquille": a day the person chooses to take gently (see lib/restDay.ts) */
  restDay: {
    /** The quiet link under the day's pain */
    link: string
    title: string
    body: string
    /** Takes the day back as an ordinary one */
    resume: string
    /** On a past day that was chosen as a quiet one */
    past: string
  }
  markedFlare: {
    link: string
    /** `{{date}}`: the day it began, as "10 nov." */
    ongoing: string
    finished: string
    remove: string
    /** Removing a period already closed, from the Trends list: asked once */
    removePrompt: string
    removeYes: string
    removeNo: string
    sheetTitle: string
    close: string
    startedTitle: string
    today: string
    yesterday: string
    otherDay: string
    factorsTitle: string
    factors: Record<FlareFactor, string>
    notePlaceholder: string
    save: string
    hint: string
    /** On the calendar and the pain curve: what the mark stands for */
    dayLabel: string
    legend: string
    /** Trends timeline: `{{n}} {{n:day|days}}` */
    timeline: string
    timelineFactors: string
    /** Under the curve of Trends, the helper line about the periods marked */
    helper: string
  }
  compare: {
    title: string
    helper: string
    presetDays30: string
    presetSinceVisit: string
    presetFree: string
    periodA: string
    periodB: string
    from: string
    to: string
    colPain: string
    colSevere: string
    colFlares: string
    colStiffness: string
    colLogged: string
    /** `{{from}}` to `{{to}}`, as "3 sept. – 2 oct." */
    range: string
    overlap: string
    /** `{{a}}` and `{{b}}`: the logged days on each side */
    tooFew: string
    /** `{{diff}}`: the gap in points; `{{gap}}`: the usual one */
    lower: string
    higher: string
    same: string
    within: string
    outside: string
    noUsual: string
    note: string
  }
  forecast: {
    label: string
    /** `{{fall}}` hPa tomorrow, `{{drop}}` the threshold, `{{observed}}` of `{{k}}` falls with a harder day, `{{band}}` what chance gives */
    text: string
    /** `{{low}}` and `{{high}}` */
    band: string
    thanks: string
    settingsTitle: string
    settingsHelper: string
    settingsPrivacy: string
  }
  activity: {
    label: string
    intro: string
    showMore: string
    hideMore: string
    /** A short line per illness, and the fuller sentence with its source behind "see the detail" */
    items: Record<'fibromyalgie' | 'arthrite' | 'spondylarthrite' | 'lombalgie' | 'migraine' | 'myofasciale', { short: string; more: string }>
    pace: string
    thanks: string
  }
  regularity: {
    label: string
    text: string
    thanks: string
  }
  soulager: {
    kicker: string
    title: string
    group: string
    breathHint: string
  }
  gestures: {
    title: string
    none: string
    choose: string
    chooseFirst: string
    minutes: string
    intro: string
    empty: string
    noted: string
    keep: string
    unkeep: string
    length: string
    shorter: string
    longer: string
    add: string
    addPlaceholder: string
    full: string
    note: string
    calm: string
    outOf: string
    started: string
    start: string
    stop: string
    screenOn: string
    trialQuestion: string
    trialPitch: string
    trialLaunch: string
    trialRunning: string
    trialDay: string
    trialStartsTomorrow: string
    trialTomorrowWith: string
    trialTomorrowWithout: string
    trialOver: string
    trialOne: string
    trialStop: string
    trialStopTitle: string
    trialStopBody: string
    trialStopKeep: string
    trialStopConfirm: string
    sheetTitle: string
    sheetClose: string
    sheetIntroBefore: string
    sheetIntroMarked: string
    sheetIntroAfter: string
    sheetChoose: string
    sheetOther: string
    sheetOtherLabel: string
    sheetOtherHint: string
    sheetOne: string
    sheetCancel: string
  }
  plan: {
    title: string
    shortTitle: string
    cardEmpty: string
    open: string
    write: string
    edit: string
    intro: string
    empty: string
    formTitle: string
    formIntro: string
    save: string
    cancel: string
    fields: Record<'allow' | 'helps' | 'who' | 'remember', { label: string; placeholder: string }>
  }
  /** « Le mot des bons jours »: a note written on a calmer day, given back during a flare (see lib/goodDayNote.ts) */
  goodDayNote: {
    /** {{n}} earlier flares, from {{min}} to {{max}} days */
    proofSpan: string
    /** {{n}} earlier flares, all of {{days}} days */
    proofSame: string
    /** Said after the sentence, in bold */
    proofEnd: string
    /** {{n}} days, under a bar */
    days: string
    /** Under « Mon plan » on the hard days card, when the note is there */
    waitingShort: string
    /** {{date}} */
    letterTitle: string
    inviteLabel: string
    inviteTitle: string
    inviteBody: string
    write: string
    later: string
    sheetTitle: string
    sheetIntro: string
    fieldLabel: string
    placeholder: string
    startersLabel: string
    starters: string[]
    emptyHint: string
    save: string
    cancel: string
    close: string
    edit: string
    writeFromPlan: string
  }
  relief: {
    link: string
    cardButton: string
    /** The same, in two words, on the side-by-side buttons of the weather look */
    cardButtonShort: string
    title: string
    intro: string
    breathTitle: string
    breathHint: string
    durationLabel: string
    minutes: string
    action: string
    addHelped: string
    added: string
    music: string
    musicHelper: string
    timeLeft: string
    autoLabel: string
    /** The chip once on: the seconds left before the next step. */
    autoLeft: string
    autoPause: string
    autoResume: string
    autoHelper: string
    vibrate: string
    vibrateHelper: string
    screenOn: string
    start: string
    stop: string
    again: string
    breatheIn: string
    breatheOut: string
    ready: string
    startedAnnounce: string
    next: string
    previous: string
    close: string
    step: string
    helpedTitle: string
    helpedNote: string
    /** What closes an exercise: one of three words, picked at random, then a line saying what was done. */
    end: {
      variants: { title: string; note: string }[]
      breathInfo: string
      stepsInfo: string
      gestureInfo: string
      nothingAdded: string
    }
    relax: { title: string; hint: string; steps: { title: string; text: string; cue: string }[] }
    gentle: { title: string; hint: string; steps: { title: string; text: string; cue: string }[] }
  }
  /** "Qu'est-ce qui a pu jouer ?": labels on a day out of the ordinary (see lib/contributors.ts); the labels themselves are `markedFlare.factors` */
  contributors: {
    title: string
    optional: string
    note: string
  }
  pacing: {
    title: string
    /** `{{k}}` busy days, `{{x}}` of them followed by a harder day, `{{e}}` what chance gives, `{{lo}}` and `{{hi}}` its band */
    within: string
    above: string
    below: string
    chartLabel: string
    chance: string
    you: string
    note: string
    restLabel: string
    restText: string
    restThanks: string
  }
  /** "Avant tes poussées": what the three days before the flares looked like, against chance (see lib/beforeFlares.ts) */
  beforeFlares: {
    title: string
    /** `{{n}}` flares compared */
    nothing: string
    /** `{{k}}` flares of `{{n}}`, `{{what}}` what the three days held (one of `measures.*.what`), `{{chance}}` what chance gives (`chanceOne` or `chanceRange`) */
    found: string
    /** The same when chance gives almost none (the band is 0 to 0) */
    foundNone: string
    chanceNone: string
    chanceOne: string
    chanceRange: string
    notCause: string
    several: string
    showAll: string
    hideAll: string
    /** `{{k}}` of `{{n}}` */
    count: string
    chartLabel: string
    chance: string
    you: string
    measures: Record<'sleepHours' | 'sleepQuality' | 'stressLevel' | 'fatigueLevel' | 'brainFog' | 'moodLevel', { row: string; what: string }>
  }
  /** "Avant tes bons jours": what the eve of the good days looked like, against chance (see lib/beforeGoodDays.ts); the hint on the day's page too */
  beforeGoodDays: {
    title: string
    /** `{{n}}` rows of good days compared */
    nothing: string
    /** `{{k}}` of `{{n}}` good days, `{{what}}` (one of `measures.*.what`), `{{chance}}` what chance gives */
    found: string
    foundNone: string
    /** What a good day is, and that a row counts once */
    whatIsGood: string
    notCause: string
    /** `{{k}}` of `{{n}}` */
    count: string
    measures: Record<'sleepHours' | 'sleepQuality' | 'stressLevel' | 'fatigueLevel' | 'brainFog' | 'moodLevel', { row: string; what: string; short: string }>
    /** The hint on the day's page, on the first good day of a row */
    hintLabel: string
    /** `{{what}}` one of `measures.*.short`, `{{k}}` of `{{n}}`, `{{chance}}` */
    hintText: string
    hintNote: string
    hintSee: string
    hintThanks: string
  }
  /** « Un petit rappel ? » in « Pour toi », once, instead of a step of the first opening */
  /** « Premiers pas »: three steps brought one at a time in « Pour toi » to a new journal (lib/firstSteps). */
  firstSteps: {
    step: string
    reminderNext: string
    soulagerLabel: string
    soulagerText: string
    soulagerDo: string
    soulagerNext: string
    curveLabel: string
    curveText: string
    curveDo: string
    curveNext: string
    later: string
  }
  reminderOffer: {
    label: string
    body: string
    choose: string
    later: string
    title: string
    intro: string
    close: string
  }
  /** On the day's page, right after the pain: « À ne pas oublier », one short row for each thing that is due (appointment, prescription, year). */
  reminders: {
    title: string
    aptSoonTitle: string
    aptAfterTitle: string
    aptInDays: string
    aptAfterSub: string
    prescriptionSoonSub: string
    prescriptionEndedSub: string
    /** The small ✕ of a row, read out with the row's name: `{{what}}` */
    laterOf: string
  }
  todayList: {
    /** `{{n}} {{n:thing|things}}`: how many things wait. */
    line: string
    /** The line when only a trial under way is in the list (nothing waits for an answer). */
    trialLine: string
    see: string
    sheetTitle: string
    close: string
    /** The offer to write yesterday, for someone who writes most days. */
    yesterdayLabel: string
    yesterdayText: string
    yesterdayDo: string
    yesterdaySkip: string
  }
  hardDays: {
    label: string
    lead: string
    body: string
    /** `{{list}}` is replaced by the ideas, each highlighted */
    helped: string
    close: string
    /** The lighter form: the line under the title, then what follows the pain */
    lightNotice: string
    fullForm: string
    lightNoted: string
    lightZones: string
    lightMeds: string
    lightNote: string
  }

  clinician: {
    /** Link under the setup's main button, and title of the page it opens */
    link: string
    title: string
    back: string
    intro: string
    points: {
      report: { title: string; body: string }
      describes: { title: string; body: string }
      sources: { title: string; body: string }
    }
    docsTitle: string
    docsHelper: string
    docs: {
      guide: { title: string; meta: string }
      leaflet: { title: string; meta: string }
      note: { title: string; meta: string }
    }
    /** "Also in English:" */
    otherLanguage: string
    demoTitle: string
    demoText: string
    demoButton: string
    note: string
  }

  demo: {
    /** Read by screen readers on the tag on the tab bar */
    pill: string
    /** The small tag on the tab bar's edge */
    tag: string
    /** In the bubble the tag opens */
    tagText: string
    /** Link under the setup's main button */
    startLink: string
    cardTitle: string
    cardText: string
    cardButton: string
    /** In Settings while in the demo, in place of backups and deletion */
    settingsTitle: string
    settingsText: string
    tourStep: string
    tourSkip: string
    tourNext: string
    tourDone: string
    tourExit: string
    tourReplay: string
    tourSteps: { title: string; text: string }[]
    /** At the top of Aujourd'hui while in the demo: what this is, and the way back. */
    lineText: string
    lineExit: string
  }

  sensitive: {
    title: string
    exportLine: string
    exportEmpty: string
    deleteLine: string
  }

  deleteData: {
    title: string
    helper: string
    button: string
    dialogTitle: string
    /** `{{days}}` days of journal, `{{meds}}` treatments */
    willLose: string
    irreversible: string
    backupsKept: string
    backupFirst: string
    /** `{{word}}` is the word to type */
    typeLabel: string
    /** Typed to confirm; compared without regard to case */
    word: string
    confirm: string
    deleting: string
    cancel: string
    close: string
    error: string
    /** Shown once at the next start, in both languages: the language is erased too */
    wiped: string
  }

  install: {
    title: string
    /** Under the title when folded */
    teaser: string
    /** Safari on iPhone, where the data clean-up is the reason */
    reasonSafari: string
    reason: string
    button: string
    steps: { menu: string; share: string; more: string; home: string; add: string }
    /** What is written on the small drawings of each step */
    pictures: { address: string; share: string; more: string; home: string; add: string }
    iosOther: string
    other: string
  }

  storage: {
    title: string
    protected: string
    notProtected: string
    unsupported: string
    refused: string
    request: string
  }

  crash: {
    title: string
    body: string
    reload: string
    erase: string
    eraseConfirm: string
    /** The folded technical details under the buttons, to send to the developer */
    details: string
    /** The small button under the details: the share sheet on a phone, the clipboard elsewhere, then a word that it is done */
    shareDetails: string
    copyDetails: string
    copied: string
  }

  shareSheet: {
    title: string
    close: string
    /** Accessible summary of the card preview. */
    previewLabel: string
    messageLabel: string
    messagePlaceholder: string
    download: string
    send: string
    sending: string
    footer: string
    nativeShareTitle: string
    cardNotFound: string
    /** The image kept up to date at Dropbox for a relative. */
    auto: {
      title: string
      hintOff: string
      /** Without the Dropbox backup: what the daily image needs first, and the link to it. */
      needsBackup: string
      setUpBackup: string
      /** What turning it on means, said before it is on. */
      facts: [string, string, string]
      turnOn: string
      cancel: string
      going: string
      sending: string
      sentToday: string
      sentBefore: string
      permission: string
      allow: string
      failed: string
      auth: string
      sendLink: string
      linkCopied: string
      linkShareText: string
      /** The button that shows the code a relative scans with OUCH Duo, and hides it. */
      showCode: string
      hideCode: string
      /** Under the code. */
      codeHint: string
      codeAlt: string
      offNote: string
      stopFailed: string
      ready: string
      denied: string
      returnFailed: string
      footerOn: string
    }
  }

  weatherCard: {
    /** The weather look's card: the label over the last 14 days (two rows of tiles, a week each). */
    weekLabel: string
    /** The two rows of the last 14 days. */
    weekBefore: string
    thisWeek: string
    /** Under the gauges: they all read the same way. */
    gaugeHint: string
    /** The week against the week before, under the tiles. */
    weekLower: string
    weekSame: string
    weekHigher: string
    /** Under the level name on the health card, e.g. "Level 2 of 5". */
    levelOf: string
    /** Text sent along with the shared image, for people who can't see it. */
    shareSummary: string
    /** Pain in words: none, mild, moderate, severe, very severe. */
    painWords: [string, string, string, string, string]
    /** Mood in words, low to high (a high mood score is a good day). */
    moodWords: [string, string, string, string]
    /** Pain compared with the previous days. */
    trendLower: string
    trendSame: string
    trendHigher: string
    weatherOfName: string
    weatherOfDay: string
    /** Ends of the 5-step weather rule, worded as pain. */
    scaleLow: string
    scaleHigh: string
    painLabel: string
    outside: string
    /** What the image says of a flare (early access, lib/sharedFlare.ts). */
    flare: {
      harder: string
      day: string
      easing: string
      /** A flare over and still on the image's 14 days: {{from}} and {{to}} (the month left out of {{from}} when it is the same), or {{range}} (Intl's own range). */
      past: string
      /** Under the curve, beside a swatch of the flare's tint. */
      legend: string
      bracket: string
      date: string
      noteTitle: string
    }
  }

  settings: {
    title: string
    firstNameTitle: string
    firstNameHelper: string
    firstNamePlaceholder: string
    factorsTitle: string
    factorsHelper: string
    /** The tracked indicators, ordered by the illnesses the person follows. */
    indicators: {
      recommendedTitle: string
      recommendedHelper: string
      suggestedTitle: string
      othersSummary: string
      /** Under "Morning stiffness": also ask how strong it was */
      severityLabel: string
      severityHelper: string
      /** Opens the setup's choice again, as a sheet */
      reviewButton: string
      reviewTitle: string
      reviewClose: string
    }
    cycleTracking: string
    cycleTrackingHelper: string
    weatherLocationTitle: string
    weatherLocationSet: string
    weatherLocationUnset: string
    weatherLocationCredit: string
    locating: string
    updateLocation: string
    reminderTitle: string
    reminderHelper: string
    reminderNote: string
    reminderCardHelper: string
    reminderInAppTitle: string
    agendaTitle: string
    agendaHelper: string
    agendaAdd: string
    agendaUpdate: string
    /** `{{time}}`: the time the file was made for. */
    agendaSent: string
    /** `{{time}}`: the time still in the calendar. */
    agendaStale: string
    agendaNote: string
    /** Android: the button opens Google Calendar's filled-in « new event » page instead of the file. */
    agendaAddGoogle: string
    /** Android, `{{time}}`: a new time adds a second event in Google Calendar, so the old one is deleted by hand. */
    agendaStaleGoogle: string
    /** Neutral: it shows on the lock screen and in a shared calendar. */
    agendaIcsTitle: string
    agendaIcsDescription: string
    hardDaysTitle: string
    hardDaysHelper: string
    suggestionsTitle: string
    suggestionsHelper: string
    suggestionsDetail: string
    suggestionsItems: readonly string[]
    suggestionsPrivacy: string
    kidsTabTitle: string
    kidsTabHelper: string
    audienceTitle: string
    audienceHelper: string
    /** The detail of the weekly signal, in About: one sentence per point. */
    audienceDetail: { title: string; items: readonly string[] }
    /** Early access: the flare on the shared image (lib/sharedFlare.ts). */
    flareImage: {
      title: string
      helper: string
      noteLabel: string
      notePlaceholder: string
      noteHint: string
    }
    appearanceTitle: string
    /** Accessible name of the light/dark choice (no visible title). */
    themeTitle: string
    themeAuto: string
    themeLight: string
    themeDark: string
    /** The look of the app: "meteo" (default) or "leger" (lighter) */
    lookLabel: string
    lookMeteo: string
    lookLeger: string
    lookMeteoHelper: string
    lookLegerHelper: string
    languageTitle: string
    languageHelper: string
    parentGenderTitle: string
    parentGenderHelper: string
    parentGenderMaman: string
    parentGenderPapa: string
    illnessesTitle: string
    csvTitle: string
    csvDialogTitle: string
    csvHelper: string
    /** Said before the export button: the files are plain text */
    csvWarning: string
    csvNotes: string
    csvExport: string
    /** `{{files}}`: the two file names */
    csvDone: string
    csvError: string
    illnessesHelper: string
    illnessStatusTitle: string
    illnessStatusHelper: string
    illnessStatusDiagnosed: string
    illnessStatusSuspected: string
    /** Names a group of two buttons; `{{illness}}` */
    illnessStatusFor: string
    illnessYearLabel: string
    illnessYearPlaceholder: string
    /** `{{year}}` is this year */
    illnessYearError: string
    otherNameLabel: string
    otherNamePlaceholder: string
    otherNameHelper: string
    backupTitle: string
    privacyNote: string
    notMedicalDevice: string
    /** Titles of the collapsible groups of the settings page, by what people come to do. */
    groups: { trial: string; profile: string; tracking: string; help: string; hardDays: string; appearance: string; data: string; about: string }
    /** The weather look: the names of the cards that gather the groups */
    clusterTrial: string
    clusterYou: string
    clusterApp: string
    /** Each setting's short name: a folded group lists those of its settings, and search looks at them (lib/settingsSearch.ts). */
    short: Record<SettingId, string>
    /** Extra words search finds each setting by, separated by spaces. */
    keywords: Record<SettingId, string>
    search: { label: string; placeholder: string; clear: string; resultsOne: string; resultsOther: string; none: string }
    /** The early-access group: what is on trial on this device. */
    trial: { webdavTitle: string; webdavText: string; webdavOpen: string; others: string; note: string; leave: string }
    privacyTitle: string
  }

  childView: {
    pageTitle: string
    ageToggleLabel: string
    /** Accessible name of the 5-step weather scale, e.g. "Sunny, level 1 of 5". */
    scaleLevel: string
    scaleLow: string
    scaleHigh: string
    ages: Record<ChildTone, string>
    howToHelp: string
    aboutIllness: string
    noEntry: string
  }

  reminder: {
    title: string
    body: string
  }

  errors: {
    geolocationUnavailable: string
    weatherFetchFailed: string
  }

  footer: {
    credit: string
    sourceCode: string
    updateAvailable: string
    reload: string
    /** After the tap on "reload": what is going on, and that nothing is lost */
    /** After « Recharger », when the new version has not taken over yet: the link comes back after it. */
    notReady: string
    updating: string
    updatingNote: string
    /** The pill after the update: `{{version}}` is "v0.12.3" or "0.12.3+abc1234" */
    updated: string
    whatsNew: string
    /** Label of the cross that closes the pill */
    closeUpdated: string
    earlyOn: string
    earlyOff: string
  }
  physio: {
    settingTitle: string
    settingHelper: string
    sessionsTitle: string
    sessionsHint: string
    sessionsUnsure: string
    sessionsOther: string
    sessionsFewer: string
    sessionsMore: string
    sessionsCount: string
    sessionsNone: string
    /** `{{date}}` */
    seriesRestart: string
    seriesTitle: string
    /** `{{done}}`, `{{total}}` */
    seriesCount: string
    /** `{{date}}` */
    seriesSince: string
    seriesToday: string
    seriesDone: string
    screenHint: string
    pastHint: string
    screenButton: string
    /** `{{date}}` */
    screenSince: string
    screenSinceDays: string
    painTitle: string
    sessionMark: string
    /** `{{v}}` */
    painNextDay: string
    /** `{{v}}` */
    painMedian: string
    exercisesTitle: string
    /** `{{done}}`, `{{planned}}` */
    exercisesDone: string
    /** `{{done}}` */
    exercisesDoneNoPlan: string
    /** `{{n}}` */
    exercisesPart: string
    /** `{{text}}`, `{{date}}` */
    exercisesGiven: string
    exercisesNone: string
    aroundTitle: string
    aroundCols: [string, string, string, string]
    aroundHint: string
    aroundNone: string
    questionsTitle: string
    cardTitle: string
    /** `{{text}}`, `{{n}}` */
    cardPlan: string
    /** « Faits » carries the feeling: « ça allait » or « ça a tiré » (both stored as done). */
    answers: { ok: string; strain: string; part: string; no: string }
    /** After « Pas aujourd'hui » for pain or tiredness, when the physio planned a gentle version. */
    gentleTitle: string
    /** « Ton objectif » (what the person would like to do again), in the appointment sheet */
    goalsLabel: string
    goalsPlaceholder: string
    goalsMore: string
    goalsHint: string
    goalRemove: string
    /** On the card, on session days: `{{n}}` goals */
    goalEyebrow: string
    goalQuestion: string
    goalEnds: [string, string]
    goalNoted: string
    /** After « Ton objectif » during the programme at home */
    homeGoalEyebrow: string
    /** `{{v}}`: the last rating */
    homeGoalLast: string
    homeGoalSkip: string
    /** `{{text}}`: the goal; `{{list}}`: its ratings, joined */
    homeGoalLine: string
    /** `{{v}}` */
    homeGoalEnd: string
    /** `{{v}}`: the last session's rating, when the series had no end rating */
    homeGoalSession: string
    /** `{{v}}`, `{{date}}` */
    homeGoalPoint: string
    homeGoalScale: string
    /** After « En partie », for the programme at home with several exercises */
    partWhich: string
    /** `{{days}}`: days « en partie » detailed; `{{list}}`: the exercises left aside */
    partRead: string
    /** `{{text}}`, `{{n}}` */
    partReadItem: string
    checkWeeks: string
    checkTitle: string
    checkKeep: string
    checkLighter: string
    checkStop: string
    checkHow: string
    checkGentle: string
    /** `{{text}}`: the gentle version */
    checkGentleText: string
    checkPhysio: string
    /** `{{n}}`: the new rhythm, for `perWeek` */
    checkDone: { keep: string; perWeek: string; gentle: string; stop: string }
    /** In the end-of-series result */
    goalEndQuestion: string
    /** Under the end-of-series result: a question for the doctor */
    questionTitle: string
    /** `{{goal}}`: the person's first goal, lower-cased first letter */
    questionOptions: { lower: string; same: string; higher: string; newSeries: string; goal: string }
    questionOwn: string
    /** `{{date}}`: the doctor's appointment noted */
    questionWithAppointment: string
    questionKept: string
    /** In the doctor report: `{{q}}` */
    reportQuestion: string
    goalFirst: string
    goalNow: string
    /** On « Pour ton kiné »: `{{list}}` the ratings, session after session */
    goalSessions: string
    goalScale: string
    /** On the sheet and in the report (about the patient): `{{n}}` goals */
    docGoals: string
    docGoalsScale: string
    docGoalEnd: string
    /** In the doctor report: `{{text}}`, `{{first}}`, `{{last}}`, `{{when}}` */
    reportGoal: string
    reportGoalWhen: { end: string; last: string }
    gentleDo: string
    gentleNoted: string
    /** `{{n}}`: days of the gentle version, among those in part */
    exercisesGentle: string
    /** `{{n}}`: days where « ça a tiré », `{{m}}`: days fully done — on the screen for the physio */
    exercisesStrain: string
    /** `{{done}}` */
    cardWeek: string
    /** `{{n}}` */
    cardWeekPart: string
    cardNote: string
    /** After « Pas aujourd’hui »: the invitation to say why (optional). */
    cardWhy: string
    reasons: { pain: string; tired: string; time: string; forgot: string; advised: string }
    /** `{{reason}}`: the reason, as in `reasons`, first letter lowered */
    cardWhyNoted: string
    /** On the lighter form of a hard day, under the three answers. */
    cardHard: string
    sessionRow: string
    sessionAsk: string
    /** Under a session noted today, while sessions are under way: the person says the series is over. */
    lastSession: string
    lastTitle: string
    /** `{{n}}` sessions, `{{from}}` and `{{to}}` short dates */
    lastCount: string
    /** `{{to}}` short date: a single session */
    lastCountOne: string
    lastNext: string
    /** For a session before today (from the appointment sheet): the result is ready now. */
    lastNextNow: string
    lastYes: string
    lastNo: string
    lastDone: string
    lastDoneNow: string
    lastUndo: string
    /** On the day's page, three weeks after the last session under way. */
    endAskTitle: string
    /** `{{date}}` long date of the last session */
    endAskText: string
    endAskYes: string
    endAskNo: string
    endAskHint: string
    /** « Ton programme à la maison » (Réglages, the evening card, the end-of-series result). */
    homeEyebrow: string
    homeTitle: string
    homeHint: string
    homeExercises: string
    homePlaceholder: string
    homeMore: string
    homeGentle: string
    homeGentlePlaceholder: string
    /** `{{date}}` */
    homeSince: string
    homeStop: string
    /** `{{date}}` the appointment where they were given */
    homeGiven: string
    homeKeep: string
    homeStopGiven: string
    /** `{{date}}` */
    homeStopped: string
    homeResume: string
    homeAskTitle: string
    homeAskText: string
    homeAskGentle: string
    /** `{{n}}` */
    homePerWeek: string
    homeAskYes: string
    homeAskNo: string
    homeAskNote: string
    homeAskDone: string
    /** « Ton programme à la maison » on « Pour ton kiné ». `{{date}}` */
    homeReadSince: string
    /** The pain since, against the end of the series. */
    homeReadWay: { lower: string; same: string; higher: string }
    /** `{{v}}` */
    homeReadPain: string
    homeReadFirst: string
    /** `{{v}}` times a week on average, `{{n}}` planned */
    homeReadExercises: string
    /** `{{v}}` */
    homeReadExercisesNoPlan: string
    /** `{{n}}` */
    homeReadColPlanned: string
    homeReadCol: string
    homeReadColPain: string
    homeReadRef: string
    /** `{{date}}`, `{{pain}}` */
    homeReadRefLabel: string
    /** `{{date}}` */
    homeReadWeek: string
    homeReadCurrent: string
    /** `{{week}}`, `{{done}}`, `{{n}}`, `{{pain}}` */
    homeReadRowLabel: string
    /** `{{week}}`, `{{done}}`, `{{pain}}` */
    homeReadRowLabelNoPlan: string
    homeReadHint: string
    bannerEyebrow: string
    /** `{{name}}` */
    bannerEyebrowWith: string
    /** Each line: the start, then the words in the dawn colours. `{{done}}`, `{{total}}` where the series is said. */
    bannerLines: {
      done: [string, string]
      session: [string, string]
      sessionNoted: [string, string]
      sessionNotedSeries: [string, string]
      hard: [string, string]
      hardNoted: [string, string]
      waiting: [string, string]
      noted: [string, string]
      skipped: [string, string]
      series: [string, string]
    }
    bannerOpen: string
    bannerResult: string
    /** `{{total}}`, `{{from}}`, `{{to}}` */
    resultEyebrow: string
    /** The sentence: its start, then the words in the dawn colours. */
    resultLines: { lower: [string, string]; same: [string, string]; higher: [string, string]; few: [string, string] }
    resultShortLines: Record<'lower' | 'same' | 'higher' | 'few', [string, string]>
    resultShortPain: string
    resultShortEnd: string
    resultShortTodo: string
    resultShortGoals: string
    resultShortQuestion: string
    resultHigher: string
    resultFew: string
    resultPain: string
    /** `{{n}}` */
    resultFirst: string
    /** `{{n}}` */
    resultLast: string
    resultExercises: string
    resultWithout: string
    resultCaveat: string
    resultKeep: string
    resultKept: string
    resultSession: string
    /** `{{n}}` */
    resultMean: string
    /** `{{first}}`, `{{last}}`: for screen readers */
    resultCurve: string
    resultUnknown: string
    reportResultTitle: string
    /** `{{first}}`, `{{n}}`, `{{nFirst}}`, `{{last}}`, `{{nLast}}`, `{{way}}` */
    reportResult: string
    reportResultWays: { lower: string; same: string; higher: string; few: string }
    /** `{{list}}` */
    reportReasons: string
    reportResultCaveat: string
    /** `{{done}}`, `{{total}}`: for screen readers */
    bannerSeries: string
    /** `{{list}}`: the reasons given, on the screen for the physio */
    exercisesReasons: string
    /** `{{reason}}`, `{{n}}` */
    exercisesReason: string
    sheetTitle: string
    sheetHint: string
    sheetName: string
    sheetQuestions: string
    sheetGuide: string
    sheetGuideHint: string
    sheetGuideMissing: string
    sheetShare: string
    sheetSharing: string
    sheetPrint: string
    sheetFailed: string
    /** The paper, in the app's language. `{{name}}` */
    docRunning: string
    docFor: string
    docForAnon: string
    /** `{{date}}` */
    docSince: string
    docDays: string
    /** `{{n}}`, `{{total}}` */
    docSessionToday: string
    /** `{{date}}` */
    docGiven: string
    /** `{{n}}` */
    docAge: string
    docPain: string
    docPainDays: string
    /** `{{text}}`, `{{n}}`, `{{date}}` */
    docExercises: string
    docExDoneNoPlan: string
    docExNone: string
    docMedian: string
    docQuestions: string
    docExPlan: string
    /** `{{text}}`, `{{date}}` */
    docExGiven: string
    /** `{{list}}` */
    docWithout: string
    /** `{{n}}`, `{{m}}`: as exercisesStrain, on the sheet (about the patient) */
    docStrain: string
    docNotes: string
    docSeries: string
    /** `{{done}}`, `{{total}}`, `{{date}}` */
    docSeriesLine: string
    docSeriesToday: string
    /** `{{done}}`, `{{planned}}` */
    docSeriesEx: string
    /** `{{done}}` */
    docSeriesExNoPlan: string
    docFoot: string
    reportTitle: string
    /** `{{n}}` */
    reportSessions: string
    /** `{{total}}`, `{{date}}`, `{{done}}` */
    reportSeries: string
    /** `{{name}}` */
    reportTherapist: string
    /** `{{text}}`, `{{done}}`, `{{date}}` */
    reportExercises: string
    /** `{{planned}}` */
    reportPlanned: string
    /** `{{with}}`, `{{without}}` */
    reportPain: string
    reportCaveat: string
    /** Family doctor report: no pain with and without exercises there */
    reportCaveatShort: string
    reportExercisesTitle: string
    /** Under that title: `{{text}}`, `{{done}}`, `{{date}}` */
    reportExercisesShort: string
    /** Pain clinic report, right column without a kept result */
    reportPainGoalTitle: string
    reportAroundTitle: string
    /** `{{n}}`: sessions in the period */
    reportAroundHint: string
    reportAroundCols: [string, string, string, string]
    /** `{{n}}`: days noted */
    reportAroundN: string
    reportHomeTitle: string
    /** `{{date}}`: the programme's first day */
    reportHomeSince: string
    /** `{{v}}`: mean pain since; `{{ref}}`: mean pain at the end of the series; `{{way}}` */
    reportHomePainRef: string
    reportHomeWays: { lower: string; same: string; higher: string }
    /** `{{v}}` */
    reportHomePain: string
    /** `{{v}}`: times a week on average; `{{n}}`: planned */
    reportHomeExercises: string
    /** `{{v}}` */
    reportHomeExercisesNoPlan: string
    reportHomeRef: string
    reportHomeCurrent: string
    /** `{{date}}`: a week's first day */
    reportHomeWeek: string
    reportHomeRowExercises: string
    reportHomeRowPain: string
    /** `{{date}}`: the programme's first day, on the A4 sheet for the physio */
    docHomeSince: string
    /** Under « Approches non médicamenteuses » when the physio actions moved to their block */
    reportNonDrugMoved: string
    reportTile: string
    reportTileHint: string
    afterRow: string
    afterRowHint: string
  }

  /** « Pour ton pharmacien »: the pill organiser shown at the counter (see lib/pharmacy.ts). */
  pharmacy: {
    /** Réglages › À l'essai */
    settingTitle: string
    settingHelper: string
    row: string
    rowHint: string
    since: string
    questionsTitle: string
    questionsNone: string
    questionPlaceholder: string
    addQuestion: string
    removeQuestion: string
    scheduled: string
    asNeeded: string
    takenLabel: string
    asNeededFigure: string
    asNeededLabel: string
    missedOn: string
    legendTaken: string
    legendMissed: string
    legendNone: string
    legendBlank: string
    legendEffect: string
    effectsTitle: string
    effectDays: string
    stoppedTitle: string
    stoppedLine: string
    showDetail: string
    reliefTitle: string
    reliefNone: string
    painWith: string
    empty: string
    footer: string
  }

  /** « Pour ta séance »: the screen for the psychologist (see lib/psySession.ts). */
  psySession: {
    /** Réglages › À l'essai */
    settingTitle: string
    settingHelper: string
    row: string
    rowHint: string
    title: string
    prepareTitle: string
    prepareIntro: string
    sinceSession: string
    sinceDays: string
    withWho: string
    showButton: string
    changeLink: string
    nothing: string
    sectionDays: string
    sectionDaysHint: string
    sectionCompare: string
    sectionCompareHint: string
    sectionWords: string
    sectionHelped: string
    notesTitle: string
    notesHint: string
    talkTitle: string
    talkPlaceholder: string
    talkNoAppointment: string
    chartLegendPain: string
    chartLegendHard: string
    chartSleepScale: string
    chartSession: string
    chartTapHint: string
    dayPain: string
    dayNothing: string
    dayFactor: Record<'mood' | 'stress' | 'sleep', string>
    compareTitle: string
    compareMean: string
    compareNotEnough: string
    compareNoGap: string
    caveat: string
    helpedTimes: string
    none: string
    footer: string
    factor: Record<'mood' | 'stress' | 'sleep', string>
    factorInSentence: Record<'mood' | 'stress' | 'sleep', string>
    chartTitle: Record<'mood' | 'stress' | 'sleep', string>
    worse: Record<'mood' | 'stress' | 'sleep', string>
    better: Record<'mood' | 'stress' | 'sleep', string>
  }

  /** « Mon tableau de bord » (early access): the journal's period in small pictures, one tile per measure. */
  dashboard: {
    row: string
    rowHint: string
    title: string
    pain: string
    painLabel: string
    painMean: string
    good: string
    goodLabel: string
    daysUnit: string
    goodOf: string
    goodHint: string
    sleep: string
    mood: string
    stress: string
    hours: string
    hoursWhole: string
    sleepLabel: string
    levelLabel: string
    measureHint: string
    meds: string
    medsLabel: string
    asNeededLabel: string
    medsEveryDay: string
    physio: string
    physioLabel: string
    physioHint: string
    trial: string
    trialLabel: string
    trialDay: string
    flares: string
    tapHint: string
    empty: string
    moreJournal: string
    moreTreatments: string
    moreHabits: string
    painBefore: string
    today: string
    usualShort: string
    usualLegend: string
    usualLegendPain: string
    range: string
    hoursRange: string
    beforeShort: string
    cellRange: string
    flareDaysUnit: string
    flareDaysLabel: string
    flareCount: string
    flareSince: string
    flareSpan: string
    flareLast: string
    flareSpanLine: string
    scrubLabel: string
    scrubHint: string
    dayPain: string
    daySleep: string
    dayMood: string
    dayStress: string
    dayFlare: string
    dayNothing: string
    dayMean: string
    dayPrev: string
    dayNext: string
    dayClose: string
    foundTitle: string
    foundCalm: string
    foundCaveat: string
    foundSee: string
    foundLead: string
    foundTry: string
    foundTrialOn: string
    foundAsNeeded: string
    foundMissed: string
    found: Record<'pain' | 'sleep' | 'mood' | 'stress', Record<'up' | 'down', string>>
    keepLine: string
    keepMean: string
    keepHours: string
    keepBefore: string
    keepMeds: string
    keepAsNeeded: string
    keepMissed: string
    keepGood: string
    keepFlares: string
    keep: string
    kept: string
    ask: string
    asked: string
    askSuffix: string
    trayTitle: string
    trayHint: string
    trayReport: string
    /** « Montrer à… »: the link on the board and its sheet, one row per carer with a page in Consultations. */
    showTo: string
    trayRemove: string
  }
  /** « Version simple »: three questions a day, one per screen, with pictures (see lib/simpleVersion.ts). Short sentences, everyday words, one idea each. */
  /** « Ce qu'OUCH peut faire d'autre » and the pace of its tools (lib/toolsPace.ts). */
  tools: {
    title: string
    intro: string
    groups: Record<'understand' | 'note' | 'care' | 'close', string>
    items: Record<'leads' | 'medications' | 'zones' | 'cycle' | 'physio' | 'kids' | 'share' | 'month' | 'report' | 'mdph' | 'breath', { title: string; text: string }>
    /** Where a tool always there is found. */
    where: Record<'month' | 'report' | 'mdph' | 'breath', string>
    try: string
    tryLabel: string
    on: string
    close: string
    settingTitle: string
    paceLabel: string
    paceGradual: string
    paceAll: string
    paceGradualHint: string
    paceAllHint: string
    open: string
    setupTitle: string
    setupGradual: string
    /** Under « Comment veux-tu commencer ? », now its own setup step. */
    setupIntro: string
    setupGradualHint: string
    setupAll: string
    setupAllHint: string
    /** « Doucement »: a tool brought in the day's list, and « Ce qui vient ensuite » in the sheet. */
    paced: {
      label: string
      later: string
      items: Record<'share' | 'leads', { name: string; text: string; do: string }>
      nextTitle: string
      nextIntro: string
      taken: string
      now: string
      daysLeft: string
      soon: string
    }
  }
  simple: {
    listen: string
    stopListening: string
    /** `{{n}}` of `{{total}}` */
    question: string
    step: string
    next: string
    back: string
    finish: string
    painTitle: string
    painHint: string
    painGroup: string
    /** From « no pain » to « very very bad », one per face */
    painFaces: [string, string, string, string, string]
    medTitle: string
    /** `{{n}}` doses a day */
    medPerDay: string
    /** The moments said on the question, joined into « Le matin et le soir ». */
    medWhenWords: Record<'morning' | 'noon' | 'evening', string>
    medsMore: string
    yes: string
    no: string
    sleepTitle: string
    sleepGroup: string
    sleepFaces: [string, string, string]
    doneTitle: string
    doneIntro: string
    /** `{{face}}`: the face's word, as in `painFaces` */
    donePain: string
    doneMedTaken: string
    doneMedMissed: string
    /** `{{word}}`: one of `sleepWords` */
    doneSleep: string
    sleepWords: [string, string, string]
    change: string
    more: string
    zones: string
    note: string
    breathe: string
    zonesTitle: string
    noteTitle: string
    noteLabel: string
    close: string
    settings: string
    leave: string
    leaveTitle: string
    leaveBody: string
    leaveConfirm: string
    leaveCancel: string
    /** The `?version=simple` link opened in an app already set up. */
    offerTitle: string
    offerBody: string
    offerConfirm: string
    offerCancel: string
    tabDoctor: string
    doctorTitle: string
    doctorBody: string
    doctorOpen: string
    door: string
    doorHint: string
    /** The day's page of the « Version simple », before an appointment. `{{date}}`: its day in words; `{{when}}`: aptIn or aptToday. */
    aptLine: string
    aptIn: string
    aptToday: string
    nameTitle: string
    nameHint: string
    nameLabel: string
    namePrivate: string
    medsTitle: string
    medsHelp: string
    medsNotHere: string
    medDetailTitle: string
    medName: string
    medWhen: string
    medWhenHint: string
    moments: Record<'morning' | 'noon' | 'evening', string>
    medAdd: string
    medList: string
    medRemove: string
    readyTitle: string
    readyTitleName: string
    readyIntro: string
    readyPrivate: string
    start: string
    settingTitle: string
    settingFull: string
    settingFullHint: string
    settingLight: string
    settingLightHint: string
    settingSimple: string
    settingSimpleHint: string
    /** The choices' names in the segmented control: `settingLight` and `settingSimple` in one word */
    settingLightShort: string
    settingSimpleShort: string
  }
}
