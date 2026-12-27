<script setup lang="ts">
import type { Ref } from 'vue'
import type { BadgeContent } from '~/logic/badge'
import type { FamiliarityCriterionId, FamiliaritySettings } from '~/logic/familiarity'
import type { HistoryImportState, ImportHealth } from '~/logic/history-import'
import type { InterceptSettings, Settings, SiteVisitData } from '~/logic/storage'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useModalDialog } from '~/composables/useModalDialog'
import { useTheme } from '~/composables/useTheme'
import { familiarSilencedHosts } from '~/logic/auto-unsilence'
import { resolveBadgeContent } from '~/logic/badge'
import { fetchRemoteDomainLists, parseListUrls, STORAGE_KEY_CUSTOM_DISPOSABLE, STORAGE_KEY_CUSTOM_FORWARDING, STORAGE_KEY_CUSTOM_PUBLIC, STORAGE_KEY_REMOTE_DISPOSABLE, STORAGE_KEY_REMOTE_PUBLIC, updateDisposableList, updatePublicList } from '~/logic/email-providers'
import { enabledCriteria, FAMILIARITY_CRITERIA, normalizeFamiliarity, requiredMatches } from '~/logic/familiarity'
import { describeImportHealth, HISTORY_IMPORT_STATE_KEY, readHistoryImportState } from '~/logic/history-import'
import { languages } from '~/logic/languages'
import { fetchRemoteMailSiteLists, STORAGE_KEY_CUSTOM_MAIL_SITES, STORAGE_KEY_REMOTE_MAIL_SITES, updateRemoteMailSites } from '~/logic/mail-sites'
import { isolatePageZoom } from '~/logic/page-zoom'
import { hasContextMenus, hasHistoryApi, isAndroidBrowser, supportsHover } from '~/logic/platform'
import { shareList } from '~/logic/shared-list'
import { fetchRemoteShortenerLists, STORAGE_KEY_REMOTE_SHORTENERS } from '~/logic/shortener-lists'
import { defaultInterceptSettings, defaultSettings, editSettingsThroughBackground, MAX_RED_FLAG_THRESHOLD, normalizeLinkSafety, settings, settingsReady, settingsWriteError } from '~/logic/storage'
import { storageErrorKind, storageErrorText } from '~/logic/storage-error'
import { planSilenceChanges, silencedHosts } from '~/logic/visit-reset'
import SectionNav from './SectionNav.vue'
import SectionReset from './SectionReset.vue'

const { t, languageTag, currentLanguage, isLoaded } = useI18n()
useTheme()

// Edits are sent to the background rather than written here. This page and the
// popup can both be open, and each writing the whole blob is how one of them
// puts back a setting the other had just changed.
editSettingsThroughBackground()

/**
 * Whether the stored settings have arrived.
 *
 * The page is bound straight to the settings ref, which starts on the shipped
 * defaults and fills in a moment later. Drawing the controls before then shows
 * values nobody chose, and a switch flipped in that moment is overwritten by the
 * value that was still on its way.
 */
const settingsLoaded = ref(false)
settingsReady().then(() => {
  settingsLoaded.value = true
})

// Reactive translations
const translations = ref<Record<string, string>>({})

// Function to update translations
function updateTranslations() {
  if (!isLoaded.value)
    return

  const translationKeys = [
    'extensionName',
    'settings',
    'generalSettings',
    'onThisPage',
    'languageSettings',
    'selectLanguage',
    'familiaritySettings',
    'familiarityIntro',
    'familiarityVisits',
    'familiarityVisitsDesc',
    'familiarityActiveDays',
    'familiarityActiveDaysDesc',
    'familiarityAge',
    'familiarityAgeDesc',
    'familiarityVisitsCompact',
    'familiarityActiveDaysCompact',
    'familiarityAgeCompact',
    'familiarityAtLeastLabel',
    'familiarityVisitsUnit',
    'familiarityDaysUnit',
    'familiarityModeLabel',
    'familiarityModeAll',
    'familiarityModeAny',
    'familiarityModeAtLeast',
    'familiarityModeAtLeastLabel',
    'familiarityKeepOne',
    'familiarityShowThresholds',
    'familiarityShowThresholdsDesc',
    'familiarityNeedsImportTitle',
    'familiarityNoDatesTitle',
    'familiarityNoDatesText',
    'familiarityNoImportTitle',
    'familiarityNoImportText',
    'familiarityNeedsImportText',
    'familiarityNeedsImportLink',
    'settingsNotSaved',
    'linkInterceptShortLinksOwnSite',
    'linkInterceptShortLinksOwnSiteDesc',
    'settingsNotSavedFull',
    'settingsNotSavedTooOften',
    'settingsNotSavedNoAnswer',
    'settingsNotSavedUnexplained',
    'displaySettings',
    'displaySettingsPinNote',
    'displaySettingsPinNoteAndroid',
    'dynamicIcon',
    'dynamicIconDesc',
    'showBadge',
    'badgeContentLabel',
    'badgeContentDesc',
    'badgeContentVisits',
    'badgeContentActiveDays',
    'badgeContentAge',
    'badgeContentChecks',
    'showBadgeDesc',
    'notificationSettings',
    'showWarningNotification',
    'showWarningNotificationDesc',
    'showInputWarning',
    'showInputWarningDesc',
    'showCopyWarning',
    'showCopyWarningDesc',
    'notificationStyle',
    'browserNotifications',
    'browserNotificationsDesc',
    'inPageNotifications',
    'inPageNotificationsDesc',
    'bothNotifications',
    'notificationStylePinNote',
    'silencedSitesTitle',
    'silencedSitesDesc',
    'silencedSitesRejected',
    'silencedFamiliarNote',
    'silencedFamiliarClear',
    'autoUnsilenceFamiliar',
    'autoUnsilenceFamiliarDesc',
    'databaseManagement',
    'importHistoryIntro',
    'importStatusNever',
    'importStatusRunning',
    'importStatusComplete',
    'importStatusPartial',
    'importStatusInterrupted',
    'importStatusCancelled',
    'importStatusFailed',
    'importStatusUnsupported',
    'importLastRun',
    'importSitesStored',
    'importHistoryRun',
    'importHistoryFirstRun',
    'importHistoryRunDesc',
    'externalLookupsTitle',
    'lookupServicesDesc',
    'lookupServicesNote',
    'sectionReset',
    'optionsVerbose',
    'optionsVerboseDesc',
    'emailDisposableSources',
    'emailDisposableSourcesFailed',
    'importing',
    'resetData',
    'visitsInfo',
    'allSettings',
    'resetSelectedData',
    'confirmReset',
    'confirmResetMessage',
    'cannotBeUndone',
    'cancel',
    'reset',
    'warningTriggerEventsTitle',
    'bothWarningTriggers',
    'blockPasteOnUnfamiliar',
    'blockPasteOnUnfamiliarDesc',
    'linkSafetySettings',
    'linkSafetySettingsDesc',
    'linkSafetyEnabled',
    'linkTooltipTrigger',
    'linkTooltipTriggerHover',
    'linkTooltipTriggerHoverDesc',
    'linkHoverDelay',
    'linkHoverDelayDesc',
    'linkHoverDelaySeconds',
    'linkHoverDelayInstant',
    'linkTooltipTriggerClickRight',
    'linkTooltipTriggerClickRightDesc',
    'linkInterceptHeading',
    'linkInterceptHeadingDesc',
    'linkInterceptRedFlags',
    'linkInterceptRedFlagsDesc',
    'linkInterceptShortLinks',
    'linkInterceptShortLinksDesc',
    'linkInterceptUnfamiliar',
    'linkInterceptUnfamiliarDesc',
    'linkTooltipTriggerTouchNote',
    'linkTooltipTriggerNoMenusNote',
    'linkTooltipTriggerHoverUnavailable',
    'linkTooltipTriggerClickRightUnavailable',
    'linkShowVisitCount',
    'linkShowVisitCountDesc',
    'linkShowVisitCountAlways',
    'linkShowVisitCountNever',
    'linkShowVisitCountUnfamiliar',
    'linkShowVisitCountFamiliar',
    'linkShortUrlSection',
    'linkShortUrlSectionWarning',
    'linkShortUrlModeOff',
    'linkShortUrlModeButton',
    'linkShortUrlModeButtonDesc',
    'linkShortUrlModeAuto',
    'linkShortUrlModeAutoDesc',
    'linkShortUrlShowFullUrl',
    'linkShortUrlTraceChain',
    'linkShortUrlResolveAny',
    'linkShortUrlResolveAnyDesc',
    'linkShortUrlListUpdateUrl',
    'linkShortUrlListUpdateUrlDesc',
    'linkScopeMode',
    'linkScopeModeDesc',
    'linkScopeEverywhere',
    'linkScopeWhitelist',
    'linkScopeBlacklist',
    'linkScopeDomains',
    'linkScopeDomainsNote',
    'antiTamperingSettings',
    'antiTamperingSettingsDesc',
    'antiTamperingExcludedDomains',
    'antiTamperingExcludedDomainsDesc',
    'linkShortUrlCustomDomains',
    'linkShortUrlCustomDomainsDesc',
    'themeSettings',
    'themeSystem',
    'themeLight',
    'themeDark',
    'emailListsTitle',
    'emailListsDesc',
    'emailCustomPublicLabel',
    'emailCustomPublicDesc',
    'emailCustomDisposableLabel',
    'emailCustomDisposableDesc',
    'emailCustomForwardingLabel',
    'emailCustomForwardingDesc',
    'emailDisposableUpdateUrlLabel',
    'emailDisposableUpdateUrlDesc',
    'emailPublicUpdateUrlLabel',
    'emailPublicUpdateUrlDesc',
    'emailDisposableUpdateNow',
    'emailDisposableUpdateSuccess',
    'emailDisposableUpdateError',
    'emailMailSitesLabel',
    'emailMailSitesDesc',
    'emailMailSitesUpdateUrlLabel',
    'emailMailSitesUpdateUrlDesc',
  ]

  const newTranslations: Record<string, string> = {}
  for (const key of translationKeys) {
    newTranslations[key] = t.value(key)
  }
  translations.value = newTranslations
  document.title = `Visilant - ${newTranslations.settings}`
}

// Update translations when language changes or when translations are loaded
watch([currentLanguage, isLoaded], () => {
  updateTranslations()
}, { immediate: true })

// Browser notifications need no request here: `notifications` is a required
// permission, granted at install. Asking again for it, as this page once did,
// could fail in Firefox, which only grants at runtime what the manifest lists as
// optional, and the failure then overwrote the user's choice of style.

// Custom shorteners (stored in browser.storage.local as string[])
const customShortenersText = ref('')

// Custom email domain lists (stored in browser.storage.local as string[])
const customPublicProvidersText = ref('')
const customDisposableText = ref('')
const customForwardingText = ref('')

// Extra `address-domain = site` lines, on top of the built-in table
const customMailSitesText = ref('')

// Both the dynamic icon and the counter work on Firefox for Android – they are
// drawn in the browser's own menu, under Extensions – so this decides wording
// and nothing else. Asked of the browser rather than of the pointer, and once.
const isAndroid = ref(false)

/**
 * Which settings each section owns.
 *
 * Keyed by the section ids the table of contents already uses, so a card, its
 * entry in the contents and its reset button all name the same thing. A reset
 * cannot reach past the card it was pressed in, which is the whole point of
 * having one per section rather than a single button for the page. "Your data"
 * is absent on purpose: it holds no settings, and what it does hold – visits,
 * lists, the wholesale reset – is already spelled out there.
 */
const SECTION_SETTINGS: Record<string, (keyof Settings)[]> = {
  'general': ['theme', 'addressFrames', 'verboseOptions'],
  'familiarity': ['familiarity', 'showFamiliarityThresholds'],
  'display': ['showBadge', 'badgeContent', 'changeIcon'],
  'notifications': ['showWarningNotification', 'notificationStyle', 'showInputWarning', 'showCopyWarning', 'blockPasteOnUnfamiliar', 'autoUnsilenceFamiliar'],
  'tampering': ['antiTamperingExcludedDomains'],
  'link-safety': ['linkSafety'],
  'lookups': ['lookupServices'],
  'email-lists': ['disposableEmailListUrl', 'publicEmailListUrl', 'mailSiteListUrl'],
}

/**
 * The rest of what a section owns – lists kept in `storage.local` rather than in
 * the settings, edited on this page as one domain per line. Empty is their
 * default, and the watchers above write that through.
 */
const SECTION_TEXTS: Record<string, Ref<string>[]> = {
  'link-safety': [customShortenersText],
  'email-lists': [customPublicProvidersText, customDisposableText, customForwardingText, customMailSitesText],
}

type UpdateStatus = 'idle' | 'loading' | 'success' | 'error'
interface RemoteListInfo { count: number, updatedAt: number, sources?: number, failed?: number }

const publicUpdateStatus = ref<UpdateStatus>('idle')
const publicRemoteInfo = ref<RemoteListInfo | null>(null)
const disposableUpdateStatus = ref<UpdateStatus>('idle')
const disposableRemoteInfo = ref<RemoteListInfo | null>(null)
const shortenerUpdateStatus = ref<UpdateStatus>('idle')
const shortenerRemoteInfo = ref<RemoteListInfo | null>(null)
const mailSiteUpdateStatus = ref<UpdateStatus>('idle')
const mailSiteRemoteInfo = ref<RemoteListInfo | null>(null)

/**
 * The last thing each section owns: the lists fetched from a source, cached in
 * `storage.local` for every context to read.
 *
 * A reset that put the source URL back to its default and emptied the custom
 * list used to leave the downloaded list untouched, still classifying links and
 * addresses by whatever the old URL had answered – while the reset button went
 * dead, reporting a section that stood at its defaults. Resetting a section
 * means what it says, so the cache goes with it.
 */
const SECTION_REMOTE: Record<string, { key: string, info: Ref<RemoteListInfo | null>, status: Ref<UpdateStatus>, clear?: () => void }[]> = {
  'link-safety': [
    // No `clear` on purpose: the settings page does not import the shortener
    // module, and the other contexts pick the removal up from storage
    { key: STORAGE_KEY_REMOTE_SHORTENERS, info: shortenerRemoteInfo, status: shortenerUpdateStatus },
  ],
  'email-lists': [
    { key: STORAGE_KEY_REMOTE_PUBLIC, info: publicRemoteInfo, status: publicUpdateStatus, clear: () => updatePublicList([]) },
    { key: STORAGE_KEY_REMOTE_DISPOSABLE, info: disposableRemoteInfo, status: disposableUpdateStatus, clear: () => updateDisposableList([]) },
    { key: STORAGE_KEY_REMOTE_MAIL_SITES, info: mailSiteRemoteInfo, status: mailSiteUpdateStatus, clear: () => updateRemoteMailSites([]) },
  ],
}

/**
 * A setting as it is read, for comparing with its default. The link settings
 * are read through `normalizeLinkSafety`, so a profile stored before a field
 * existed, which is missing that field, stands at its default all the same.
 * Keys are sorted, since the order an object was written in means nothing.
 */
function comparable(key: keyof Settings, value: unknown): string {
  const read = key === 'linkSafety' ? normalizeLinkSafety(value) : value
  return JSON.stringify(read, (_name, inner) => inner && typeof inner === 'object' && !Array.isArray(inner)
    ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b)))
    : inner)
}

/** Whether a section already stands at its defaults, in which case its reset does nothing. */
function sectionIsDefault(id: string): boolean {
  const keys = SECTION_SETTINGS[id] || []
  const stored = settings.value
  return keys.every(key => comparable(key, stored[key]) === comparable(key, defaultSettings[key]))
    && (SECTION_TEXTS[id] || []).every(text => text.value.trim() === '')
    && (SECTION_REMOTE[id] || []).every(cache => cache.info.value === null)
}

/** Counts the resets of each fetched list, so an answer on its way knows it is late. */
const listRuns = new Map<string, number>()
const listRun = (key: string) => listRuns.get(key) ?? 0

/** Throw away what a list's source answered, an answer still on its way included. */
async function dropRemoteList(cache: typeof SECTION_REMOTE[string][number]) {
  listRuns.set(cache.key, listRun(cache.key) + 1)
  await browser.storage.local.remove(cache.key)
  // This page holds its own copy of some of these lists, and the other
  // contexts are watching the same keys – so the removal above is what
  // reaches them, and this is only about the page doing the removing.
  cache.clear?.()
  cache.info.value = null
  cache.status.value = 'idle'
}

/** Put one section back to how it ships, and nothing outside it. */
async function resetSection(id: string) {
  const patch: Record<string, unknown> = {}
  for (const key of SECTION_SETTINGS[id] || [])
    patch[key] = structuredClone(defaultSettings[key])

  settings.value = { ...settings.value, ...patch }

  for (const text of SECTION_TEXTS[id] || [])
    text.value = ''

  await Promise.all((SECTION_REMOTE[id] || []).map(dropRemoteList))
}

// Last import of any kind, including the automatic one at install
const lastImport = ref<HistoryImportState | null>(null)
/** Cancel was pressed and the import has not stopped yet, so it is not pressed twice */
const importCancelled = ref(false)

/** How far the running import has got, read off the state it publishes. */
const importProgress = computed(() => lastImport.value?.status === 'running'
  ? { current: lastImport.value.current, total: lastImport.value.total }
  : { current: 0, total: 0 })

/**
 * A clock the import status can depend on.
 *
 * `describeImportHealth` needs the time to tell a run that is still ticking from
 * one that was killed, and a computed that reads `Date.now()` never recomputes –
 * so a run that died stayed on screen as "running" until the page was reloaded.
 */
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | null = null
// The batched re-read of the silenced list – see watchSilences
let silencedReread: ReturnType<typeof setTimeout> | null = null

/**
 * Follow the import wherever it is running.
 *
 * The automatic import runs in the background, and this page used to read its
 * state once on mount. A user who opened the settings while an import was going
 * saw a frozen number, and one who opened them just before it finished was told
 * it had never run.
 */
function watchImportState(changes: Record<string, { newValue?: unknown }>) {
  if (!(HISTORY_IMPORT_STATE_KEY in changes))
    return

  const state = (changes[HISTORY_IMPORT_STATE_KEY].newValue as HistoryImportState | undefined) ?? null
  // The progress bar reads this too, see importProgress: the import runs in the
  // background, and this page is a watcher of it like any other
  lastImport.value = state
  if (state?.status !== 'running')
    importCancelled.value = false
}
const lastImportLabel = computed(() => {
  const state = lastImport.value
  if (!state || !state.finishedAt || !state.domains)
    return null
  return `${new Date(state.finishedAt).toLocaleDateString(languageTag.value)} · ${state.domains.toLocaleString(languageTag.value)}`
})

const asDomainLines = (raw: string) => raw.split(/\n/).map(d => d.trim().toLowerCase()).filter(Boolean)

/** The last list that was not saved, shown in the same place as a setting that was not */
const listWriteError = ref<unknown>(null)
function listWritten(error: unknown) {
  listWriteError.value = error
}

const sharedLists = [
  shareList(customShortenersText, 'customShorteners', asDomainLines, listWritten),
  shareList(customPublicProvidersText, STORAGE_KEY_CUSTOM_PUBLIC, asDomainLines, listWritten),
  shareList(customDisposableText, STORAGE_KEY_CUSTOM_DISPOSABLE, asDomainLines, listWritten),
  shareList(customForwardingText, STORAGE_KEY_CUSTOM_FORWARDING, asDomainLines, listWritten),
  // Mapping lines are stored as typed, separator and all – the parser is the one
  // place that decides what a line means
  shareList(customMailSitesText, STORAGE_KEY_CUSTOM_MAIL_SITES, raw =>
    raw.split(/\n/).map(line => line.trim()).filter(Boolean), listWritten),
]

function watchSharedLists(changes: Record<string, { newValue?: unknown }>, area: string) {
  if (area !== 'local')
    return
  for (const list of sharedLists) {
    if (list.key in changes)
      list.changed(changes[list.key].newValue)
  }
}

// A line typed just before the page is reloaded or closed is still waiting for
// its write, and the timer goes with the page
function flushSharedLists() {
  for (const list of sharedLists)
    list.flush()
}
window.addEventListener('pagehide', flushSharedLists)
document.addEventListener('visibilitychange', flushSharedLists)

onMounted(async () => {
  // Zoom set on this page belongs to this page. Extension pages share one
  // origin, so without this the popup inherits whatever is chosen here.
  isolatePageZoom()

  isAndroid.value = await isAndroidBrowser()

  const stored = await browser.storage.local.get([
    'customShorteners',
    STORAGE_KEY_CUSTOM_PUBLIC,
    STORAGE_KEY_CUSTOM_DISPOSABLE,
    STORAGE_KEY_CUSTOM_FORWARDING,
    STORAGE_KEY_REMOTE_PUBLIC,
    STORAGE_KEY_REMOTE_DISPOSABLE,
    STORAGE_KEY_REMOTE_SHORTENERS,
    STORAGE_KEY_CUSTOM_MAIL_SITES,
    STORAGE_KEY_REMOTE_MAIL_SITES,
  ])
  // Followed from the moment they are read, so no change falls in between
  for (const list of sharedLists)
    list.load(stored[list.key])
  browser.storage.onChanged.addListener(watchSharedLists)

  // What a previous update fetched, so the page opens showing the current state
  for (const [key, info] of [
    [STORAGE_KEY_REMOTE_PUBLIC, publicRemoteInfo],
    [STORAGE_KEY_REMOTE_DISPOSABLE, disposableRemoteInfo],
    [STORAGE_KEY_REMOTE_SHORTENERS, shortenerRemoteInfo],
    [STORAGE_KEY_REMOTE_MAIL_SITES, mailSiteRemoteInfo],
  ] as const) {
    const remote = stored[key] as { domains?: string[], updatedAt?: number } | undefined
    if (remote?.domains?.length)
      info.value = { count: remote.domains.length, updatedAt: remote.updatedAt || 0 }
  }

  lastImport.value = await readHistoryImportState()
  await readStatsCoverage()
  await readSilencedSites()

  browser.storage.onChanged.addListener(watchImportState)
  browser.storage.onChanged.addListener(watchSilences)
  clock = setInterval(() => {
    now.value = Date.now()
  }, 5000)
})

onUnmounted(() => {
  window.removeEventListener('pagehide', flushSharedLists)
  document.removeEventListener('visibilitychange', flushSharedLists)
  flushSharedLists()
  browser.storage.onChanged.removeListener(watchSharedLists)
  browser.storage.onChanged.removeListener(watchImportState)
  browser.storage.onChanged.removeListener(watchSilences)
  if (silencedReread !== null)
    clearTimeout(silencedReread)
  if (clock !== null) {
    clearInterval(clock)
    clock = null
  }
})

const publicListUrls = computed(() => parseListUrls(settings.value.publicEmailListUrl || ''))
const disposableListUrls = computed(() => parseListUrls(settings.value.disposableEmailListUrl || ''))
const shortenerListUrls = computed(() => parseListUrls(settings.value.linkSafety?.shortUrlListUpdateUrl || ''))
const mailSiteListUrls = computed(() => parseListUrls(settings.value.mailSiteListUrl || ''))

/**
 * Fetch every source for one list, merge, persist for all contexts.
 *
 * Every source failing is an error, and anything less is a partial success worth
 * keeping, with the failure count shown rather than swallowed.
 */
async function updateRemoteList(options: {
  urls: string[]
  /** The sources as they stand now, which may have changed while one was answering */
  current: () => string[]
  status: Ref<UpdateStatus>
  info: Ref<RemoteListInfo | null>
  storageKey: string
  fetchLists: (urls: string[]) => Promise<{ domains: string[], ok: number, failed: number }>
  /** Applies the result to this page's own runtime sets, where it has them */
  apply?: (domains: string[]) => void
}) {
  const { urls, current, status, info, storageKey, fetchLists, apply } = options
  if (!urls.length || status.value === 'loading')
    return

  status.value = 'loading'
  const run = listRun(storageKey)

  // Anything thrown past the fetcher's own handling – a storage quota, a source
  // that answered with a gigabyte – has to land on the button. Without this the
  // status stayed on `loading`, which also disables the button, so one unlucky
  // update left the section unable to try again until the page was reloaded.
  try {
    const { domains, ok, failed } = await fetchLists(urls)
    // Reset while the source was answering: what came back is the list the
    // user has just thrown away
    if (run !== listRun(storageKey))
      return
    // Or the source was changed, here or in another settings tab
    if (current().join('\n') !== urls.join('\n')) {
      status.value = 'idle'
      return
    }
    if (!ok) {
      status.value = 'error'
      return
    }

    const updatedAt = Date.now()
    await browser.storage.local.set({ [storageKey]: { domains, updatedAt, urls } })
    // The removal was queued behind the write, so it has the last word there
    if (run !== listRun(storageKey))
      return
    apply?.(domains)

    info.value = { count: domains.length, updatedAt, sources: ok, failed }
    status.value = 'success'
  }
  catch {
    if (run === listRun(storageKey))
      status.value = 'error'
  }
}

function updatePublicListNow() {
  return updateRemoteList({
    urls: publicListUrls.value,
    current: () => publicListUrls.value,
    status: publicUpdateStatus,
    info: publicRemoteInfo,
    storageKey: STORAGE_KEY_REMOTE_PUBLIC,
    fetchLists: fetchRemoteDomainLists,
    apply: updatePublicList,
  })
}

function updateDisposableListNow() {
  return updateRemoteList({
    urls: disposableListUrls.value,
    current: () => disposableListUrls.value,
    status: disposableUpdateStatus,
    info: disposableRemoteInfo,
    storageKey: STORAGE_KEY_REMOTE_DISPOSABLE,
    fetchLists: fetchRemoteDomainLists,
    apply: updateDisposableList,
  })
}

function updateMailSiteListNow() {
  return updateRemoteList({
    urls: mailSiteListUrls.value,
    current: () => mailSiteListUrls.value,
    status: mailSiteUpdateStatus,
    info: mailSiteRemoteInfo,
    storageKey: STORAGE_KEY_REMOTE_MAIL_SITES,
    fetchLists: fetchRemoteMailSiteLists,
    apply: updateRemoteMailSites,
  })
}

// No `apply` here: the settings page deliberately does not import the shortener
// module, which carries the built-in list as a ~100 kB string
function updateShortenerListNow() {
  return updateRemoteList({
    urls: shortenerListUrls.value,
    current: () => shortenerListUrls.value,
    status: shortenerUpdateStatus,
    info: shortenerRemoteInfo,
    storageKey: STORAGE_KEY_REMOTE_SHORTENERS,
    fetchLists: fetchRemoteShortenerLists,
  })
}

// Loading states
const isImporting = ref(false)
const showResetConfirm = ref(false)

// Said out loud rather than left to be inferred from a date, because the whole
// point of this line is that nobody has to guess whether the import worked
// Firefox for Android has no history API, so there is nothing to import and no
// state to report – the browser is the answer, before any stored state is read
const canImportHistory = hasHistoryApi()

// A phone has no hovering and no right click, which decides what the link-check
// trigger below can actually do
const pointerCanHover = supportsHover()

// Two questions, not one. Right-clicking needs somewhere to put the menu item,
// and Firefox for Android has no menus API however good the pointer is – so a
// phone with a Bluetooth mouse can hover and still never fire a right-click
// check. Read here rather than in the content script, which is not given the
// menus namespace on any platform.
const canRightClick = pointerCanHover && hasContextMenus()

const importHealth = computed<ImportHealth>(() => canImportHistory
  ? describeImportHealth(lastImport.value, now.value, isImporting.value)
  : 'unsupported')

/**
 * Whether an import is going, whoever started it.
 *
 * The button, its progress and Cancel used to hang off `isImporting`, which
 * only this page sets. Opened while the import at install was running, the page
 * said "An import is running right now" over a live "Re-import history" button,
 * with no progress and no way to stop it. `isImporting` still covers the moment
 * between the press and the first published state.
 */
const importRunning = computed(() => importHealth.value === 'running')
/** Why the last change was not saved, in the words that say what to do about it. */
const saveErrorText = computed(() => {
  const error = settingsWriteError.value ?? listWriteError.value
  switch (storageErrorKind(error)) {
    case 'full':
      return translations.value.settingsNotSavedFull
    case 'too-often':
      return translations.value.settingsNotSavedTooOften
    case 'no-answer':
      return translations.value.settingsNotSavedNoAnswer
    case 'unexplained':
      return translations.value.settingsNotSavedUnexplained
    default:
      return (translations.value.settingsNotSaved || '').replace('{reason}', storageErrorText(error) || '?')
  }
})

const importStatusText = computed(() => translations.value[`importStatus${
  importHealth.value.charAt(0).toUpperCase()}${importHealth.value.slice(1)}`])
// Nothing has ever been imported here, so there is nothing to re-do – the same
// button, called what it is about to do
const importButtonLabel = computed(() => importHealth.value === 'never'
  ? translations.value.importHistoryFirstRun
  : translations.value.importHistoryRun)

/**
 * The sign beside the import status. An import is about Visilant, not about a
 * site, so it never borrows a verdict colour: done is a plain tick, and every
 * way of not finishing is information in grey that says what to do next.
 */
const importStatusIcon = computed(() => ({
  complete: 'check-mark',
  running: 'pending',
  never: 'unknown',
  partial: 'info',
  interrupted: 'info',
  cancelled: 'info',
  failed: 'info',
  unsupported: 'info',
} as const)[importHealth.value])

// Reset selection states
// The shortener list is not here: it belongs to Link safety, and that section's
// own reset button clears it. This is for the two things no single section owns.
const resetSelections = ref({
  visits: false,
  settings: false,
})

// Milliseconds are the unit the code needs, seconds are what a person reads
const hoverDelayLabel = computed(() => {
  const ms = settings.value.linkSafety?.hoverDelay ?? defaultSettings.linkSafety.hoverDelay
  return ms === 0 ? translations.value.linkHoverDelayInstant : `${(ms / 1000).toLocaleString(languageTag.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${translations.value.linkHoverDelaySeconds}`
})

/** The link settings as they are read, a profile from before `intercept` included. */
const intercept = computed(() => normalizeLinkSafety(settings.value.linkSafety).intercept)

/**
 * The way the check shows, as read. A profile that still stores the old
 * `click-left` reads as right-click, and the radios say so rather than showing
 * nothing selected until the background has written the migration.
 */
const tooltipTrigger = computed(() => normalizeLinkSafety(settings.value.linkSafety).tooltipTrigger)

function setTooltipTrigger(value: 'hover' | 'click-right') {
  settings.value = { ...settings.value, linkSafety: { ...normalizeLinkSafety(settings.value.linkSafety), tooltipTrigger: value } }
}

function updateIntercept(patch: Partial<InterceptSettings>) {
  const linkSafety = normalizeLinkSafety(settings.value.linkSafety)
  settings.value = {
    ...settings.value,
    linkSafety: { ...linkSafety, intercept: { ...linkSafety.intercept, ...patch } },
  }
}

function updateMinRedFlags(value: string) {
  const count = Math.floor(Number(value))
  updateIntercept({ minRedFlags: Number.isFinite(count) ? Math.min(Math.max(count, 1), MAX_RED_FLAG_THRESHOLD) : defaultInterceptSettings.minRedFlags })
}

/** The red-flags line around its number box, so a translation can move the number. */
const redFlagsLabel = computed(() => {
  const [before = '', after = ''] = (translations.value.linkInterceptRedFlags || '').split('{n}')
  return { before, after }
})

function updateHoverDelay(value: string) {
  settings.value = {
    ...settings.value,
    linkSafety: { ...settings.value.linkSafety, hoverDelay: Number(value) },
  }
}

// ==========================================
// Familiarity rules
// ==========================================

const familiarity = computed(() => normalizeFamiliarity(settings.value.familiarity))

/** How many checks a site has to pass right now, with the mode applied. */
const familiarityRequired = computed(() => requiredMatches(familiarity.value))
const familiarityEnabledCount = computed(() => enabledCriteria(familiarity.value).length)

/**
 * What the badge can be set to show, given the checks that are on.
 *
 * A check the user switched off is a number they said is not worth the icon, so
 * it does not go in the list either. Counting the passed checks joins them once
 * there is more than one to count – which is also the only time this list is
 * worth showing at all.
 */
const badgeContentOptions = computed(() => [
  ...enabledCriteria(familiarity.value).map(id => ({
    value: id,
    label: translations.value[`badgeContent${id[0].toUpperCase()}${id.slice(1)}`],
  })),
  { value: 'checks', label: translations.value.badgeContentChecks },
])

// The stored choice can name a check that has since been switched off. The badge
// resolves that at drawing time, and the select shows the same answer rather
// than an empty box.
const shownBadgeContent = computed(() => resolveBadgeContent(settings.value.badgeContent, familiarity.value))

/** One row per criterion, in the order they are shown. */
const familiarityRows = computed(() => FAMILIARITY_CRITERIA.map((id) => {
  const key = `familiarity${id[0].toUpperCase()}${id.slice(1)}`

  /**
   * The same criterion as one sentence, for when explanations are switched off.
   *
   * Written as a whole sentence with the number box marked in it rather than
   * assembled from the title and the unit, because assembling it only works in
   * a language that puts those words in that order. Split here so the box can
   * sit wherever the translation puts `{n}`.
   */
  const sentence = translations.value[`${key}Compact`] ?? ''
  const [before = '', after = ''] = sentence.split('{n}')
  const unit = id === 'visits' ? translations.value.familiarityVisitsUnit : translations.value.familiarityDaysUnit

  return {
    id,
    criterion: familiarity.value[id],
    title: translations.value[key],
    description: translations.value[`${key}Desc`],
    unit,
    // A locale without the sentence falls back to the words the long form uses,
    // which reads a little flatter and is still a rule rather than a bare box
    compactBefore: sentence ? before.trim() : translations.value.familiarityAtLeastLabel,
    compactAfter: sentence ? after.trim() : unit,
    // Only the visit count is recorded for every site from the start
    needsImport: id !== 'visits',
  }
}))

function updateFamiliarity(patch: Partial<FamiliaritySettings>) {
  settings.value = {
    ...settings.value,
    familiarity: { ...familiarity.value, ...patch },
  }
}

/**
 * Turn a check on or off, except for the last one left on.
 *
 * With nothing enabled there is no question left to answer, and the fallback
 * that keeps the extension working in that case is not something to arrive at by
 * clicking – so the last checkbox simply cannot be cleared.
 */
function toggleCriterion(id: FamiliarityCriterionId) {
  const criterion = familiarity.value[id]
  if (criterion.enabled && familiarityEnabledCount.value <= 1)
    return

  updateFamiliarity({ [id]: { ...criterion, enabled: !criterion.enabled } })
}

/**
 * The whole card is the switch, not just the checkbox in its corner.
 *
 * The checkbox is a small target on a wide card, and every miss used to do
 * nothing. Only the threshold field is left out, where a click is aiming at the
 * number – the checkbox itself takes no pointer events, so a click on it lands
 * here too. A press of Space on the checkbox does raise a click of its own, and
 * that one is stopped at the checkbox: it used to toggle here and once more in
 * `change`, so the keyboard could not switch a check at all.
 */
function onCriterionCardClick(id: FamiliarityCriterionId, event: MouseEvent) {
  if ((event.target as HTMLElement | null)?.closest('input[type="number"]'))
    return

  toggleCriterion(id)
}

/**
 * Take the typed threshold, and let it be half-typed.
 *
 * An empty box is a moment on the way to a new number, not a number of its own.
 * Writing a 1 into the settings the instant it is cleared puts that 1 straight
 * back under the cursor, which is what made these fields impossible to retype –
 * the only way through was to type beside the old value and delete it after.
 */
function updateCriterionMin(id: FamiliarityCriterionId, value: string) {
  if (value.trim() === '')
    return

  const min = Math.max(1, Math.floor(Number(value)) || 1)
  updateFamiliarity({ [id]: { ...familiarity.value[id], min } })
}

/**
 * Put the stored number back if the box is left empty.
 *
 * Nothing was written while it stood empty, so the setting is still whatever it
 * was – this only makes the field say so again.
 */
function restoreCriterionMin(id: FamiliarityCriterionId, el: HTMLInputElement) {
  if (el.value.trim() === '')
    el.value = String(familiarity.value[id].min)
}

function updateFamiliarityMode(mode: string) {
  updateFamiliarity({ mode: mode as FamiliaritySettings['mode'] })
}

function updateFamiliarityAtLeast(value: string) {
  const wanted = Math.floor(Number(value)) || 1
  updateFamiliarity({ atLeast: Math.min(Math.max(1, wanted), Math.max(1, familiarityEnabledCount.value)) })
}

/**
 * How much of the stored history can answer the two newer checks.
 *
 * Active days and first-visit dates are only recorded for sites seen since they
 * existed, and a record without them fails its check rather than being waived.
 * That is a surprise worth heading off in the one place where somebody is about
 * to switch those checks on, with the import that fixes it named on the spot.
 */
const statsCoverage = ref<{ total: number, missing: number } | null>(null)

async function readStatsCoverage() {
  const records = await browser.storage.local.get(null)
  let total = 0
  let missing = 0
  for (const [key, value] of Object.entries(records)) {
    const record = value as SiteVisitData | undefined
    if (!key.includes('.') || typeof record?.count !== 'number')
      continue
    total++
    if (typeof record.activeDays !== 'number' || typeof record.firstSeen !== 'number')
      missing++
  }
  statsCoverage.value = { total, missing }
}

const showStatsCoverageWarning = computed(() =>
  (familiarity.value.activeDays.enabled || familiarity.value.age.enabled)
  && (statsCoverage.value?.missing ?? 0) > 0)

/**
 * The sites whose warnings the user has turned off.
 *
 * Reported here because the switch is otherwise invisible: it lives in the
 * popup, which only ever describes the site being looked at, so a host silenced
 * months ago is a hole in the guard that nothing on screen mentions. Somebody
 * talked into silencing a site has no other way of finding out, and finding out
 * is the whole point of this list.
 *
 * Picked by record shape rather than by name, because the area also holds the
 * lists, the caches and the migration flags – `silencedHosts` is where that
 * question is answered for everything that reads the visit table.
 */
const silencedSites = ref<string[]>([])

/**
 * The list as text, one host to a line, the way every other list here is edited.
 *
 * Refilled from storage only while the box is not being typed in. This is the
 * one list on the page that something else can change underneath it – the popup
 * writes the same flags – and refilling under the cursor would take away what
 * was half typed.
 */
const silencedText = ref('')
const silencedFocused = ref(false)

/**
 * The list as it stood when the box was entered, which is what the text in it
 * started from.
 *
 * The save compares the text against this and not against the list as it is by
 * the time the box is left. The list is followed while the box is open, and a
 * silence the popup added or a visit lifted in the meantime would otherwise read
 * as a line the user had deleted or typed – and be undone on the way out.
 */
let silencedBaseline: string[] = []

function startEditingSilenced() {
  silencedFocused.value = true
  silencedBaseline = [...silencedSites.value]
}

/** Lines of the last save that were not hostnames, kept so they can be named. */
const silencedRejected = ref<string[]>([])

/**
 * The silenced records themselves, from the same read as the list, so the page
 * can say which of them are familiar under the rules it is showing.
 */
const silencedRecords = ref<Record<string, SiteVisitData>>({})

async function readSilencedSites() {
  const records = await browser.storage.local.get(null)
  silencedSites.value = silencedHosts(records)
  silencedRecords.value = Object.fromEntries(silencedSites.value.map(host => [host, records[host] as SiteVisitData]))
  if (!silencedFocused.value)
    silencedText.value = silencedSites.value.join('\n')
}

/**
 * Silenced sites that are familiar now, where the silence holds back nothing.
 *
 * Offered for clearing in one go rather than lifted behind the user's back –
 * that is the automatic setting below it, and it is off unless asked for.
 */
const familiarSilenced = computed(() =>
  familiarSilencedHosts(silencedRecords.value, familiarity.value, now.value))

const unsilencingFamiliar = ref(false)

async function unsilenceFamiliar() {
  unsilencingFamiliar.value = true
  try {
    // The names on screen, so what goes is what the line said would go
    await browser.runtime.sendMessage({ type: 'unsilence-familiar', data: { hosts: [...familiarSilenced.value] } })
  }
  finally {
    unsilencingFamiliar.value = false
    await readSilencedSites()
  }
}

/**
 * Follow the silences as other windows change them.
 *
 * The popup silences and unsilences, a visit can lift a silence on its own, and
 * a silenced site becomes familiar as it is visited. Only a change to a silence
 * or to a record already on the list is worth a read, since every navigation in
 * every tab writes a record. Batched, because an import writes hundreds at once.
 */
function watchSilences(changes: Record<string, { oldValue?: unknown, newValue?: unknown }>, area: string) {
  if (area !== 'local')
    return
  const relevant = Object.entries(changes).some(([key, change]) =>
    key in silencedRecords.value
    || (change.oldValue as SiteVisitData | undefined)?.ignored !== (change.newValue as SiteVisitData | undefined)?.ignored)
  if (!relevant)
    return
  if (silencedReread !== null)
    clearTimeout(silencedReread)
  silencedReread = setTimeout(() => {
    silencedReread = null
    readSilencedSites()
  }, 300)
}

function setSilenced(hostname: string, ignored: boolean) {
  return browser.runtime.sendMessage({ type: 'ignore-site', data: { hostname, ignored } })
}

/**
 * Applied when the box is left, not as the text is typed.
 *
 * The other lists here save from a `watch` on a short delay, because each of
 * them is one array under one key and the last write wins. These are flags on
 * separate visit records, so the same delay would silence `e`, `ex` and `exa` on
 * the way to `example.com`, and each of those would be left behind as a visit
 * record of its own – junk that the stats-coverage count would then report as
 * history missing its dates.
 */
async function saveSilencedList() {
  const changes = planSilenceChanges(silencedBaseline, silencedText.value)
  silencedRejected.value = changes.rejected

  for (const host of changes.silence)
    await setSilenced(host, true)
  for (const host of changes.unsilence)
    await setSilenced(host, false)

  // Puts the box back in the stored order, which is alphabetical, and drops
  // whatever the lines above were rejected for
  silencedFocused.value = false
  await readSilencedSites()
}

/**
 * Whether the records still without dates can ever get any.
 *
 * A full import reads the browser history and nothing else, so a site the
 * history no longer holds – cleared, or simply older than the browser keeps –
 * stays dateless however many times the import is re-run. Once the full pass has
 * finished, pointing at it again is a promise it cannot keep.
 *
 * `unsupported` is the same answer arrived at from the other end: on Firefox for
 * Android there is no history to read at all, so there is no import to point at
 * either. It used to fall through to the fixable wording, which offered a link
 * to a section that says the browser will not allow it.
 */
const statsGapIsPermanent = computed(() =>
  importHealth.value === 'complete' || importHealth.value === 'unsupported')

/**
 * The two permanent cases read differently and must not borrow each other's
 * words: one says the import has already run, the other that there was never
 * one to run.
 */
const statsGapTitle = computed(() => {
  if (importHealth.value === 'unsupported')
    return translations.value.familiarityNoImportTitle
  return statsGapIsPermanent.value
    ? translations.value.familiarityNoDatesTitle
    : translations.value.familiarityNeedsImportTitle
})

const statsGapText = computed(() => {
  if (importHealth.value === 'unsupported')
    return translations.value.familiarityNoImportText
  return statsGapIsPermanent.value
    ? translations.value.familiarityNoDatesText
    : translations.value.familiarityNeedsImportText
})

// Database management functions

async function cancelImport() {
  importCancelled.value = true
  await browser.runtime.sendMessage({ type: 'cancel-history-import', data: {} }).catch(() => undefined)
}

/**
 * Re-run an import by hand.
 *
 * The same two passes the automatic import runs at install, in the same order.
 * The quick pass reads one summary for the whole history, so visit counts are
 * current within a second, and the full pass then reads every recorded visit,
 * which is the only place first-visit dates and active days can come from.
 * Splitting the two across two buttons only asked the user to answer a question
 * about browser APIs. Both passes are idempotent – mergeImportedStats folds by
 * min/max, never by addition – so the counts the quick pass just wrote are not
 * doubled by the full one behind it.
 */
async function importHistory() {
  isImporting.value = true
  importCancelled.value = false

  try {
    // Asked of the background rather than run here. The visit records have one
    // writer, and running the import in this page made a second one: two queues
    // doing read-modify-write on the same keys, and a reset in the background
    // that could not stop this half of it. Progress arrives through the
    // published state, which `watchImportState` is already following.
    const answer = await browser.runtime.sendMessage({
      type: 'import-history',
      data: {},
    }) as { success: boolean, state: HistoryImportState } | undefined

    if (answer?.state)
      lastImport.value = answer.state
    else
      lastImport.value = await readHistoryImportState()

    // A full pass fills in first-visit dates and active days, so the warning
    // about missing ones has to be asked again rather than left standing
    await readStatsCoverage()
  }
  catch (error) {
    // The background could not be reached at all. Say what is known rather than
    // leaving the button spinning.
    console.error('Visilant: the import could not be started', error)
    lastImport.value = await readHistoryImportState()
  }
  finally {
    isImporting.value = false
    importCancelled.value = false
  }
}

/**
 * What the open question is about, taken when it was opened.
 *
 * The dialog used to read the tick boxes under it, which the keyboard could
 * still reach: one press of Space there added every setting to what was about
 * to be erased.
 */
const resetAsked = ref({ visits: false, settings: false })
const resetDialog = ref<HTMLElement | null>(null)
const resetCancel = ref<HTMLButtonElement | null>(null)

function askReset() {
  resetAsked.value = { ...resetSelections.value }
  showResetConfirm.value = true
}

useModalDialog({
  visible: () => showResetConfirm.value,
  initialFocus: () => resetCancel.value,
  container: () => resetDialog.value,
  onEscape: () => showResetConfirm.value = false,
})

async function resetSelected() {
  showResetConfirm.value = false
  const asked = resetAsked.value

  if (asked.visits) {
    // Asked of the background rather than done here. The records are only half
    // of it: a running import is still writing them, the lookalike index is a
    // copy of them held in memory, and every badge and open tab is showing a
    // verdict drawn from them. Only the background can put all of that down.
    await browser.runtime.sendMessage({ type: 'reset-visits', data: {} })

    // The import state was one of those keys, and the paragraph above still
    // reports the import that has just been wiped. Re-read rather than listen:
    // this page is the one that emptied the storage, so it knows exactly when
    // there is something new to say.
    lastImport.value = await readHistoryImportState()
    await readStatsCoverage()
    // The silences were kept on those same records, so they went with them
    await readSilencedSites()
  }

  if (asked.settings) {
    // Deep-cloned, not spread. A shallow copy shares `familiarity` and
    // `linkSafety` with the shipped defaults, and the next nested `v-model` on
    // this page then edits the defaults themselves - so "is this section at its
    // defaults" started answering yes to whatever the user had just typed.
    settings.value = structuredClone(defaultSettings)

    // Every list this page owns, not just the one it happened to remember. The
    // custom mail sites, the two custom email lists and every fetched cache are
    // all settings the user made on this page, and a reset that left the fetched
    // lists in place carried on classifying by a source that had just been put
    // back to its default.
    for (const texts of Object.values(SECTION_TEXTS)) {
      for (const text of texts)
        text.value = ''
    }

    await Promise.all(Object.values(SECTION_REMOTE).flat().map(dropRemoteList))
  }

  // Reset selections
  resetSelections.value = {
    visits: false,
    settings: false,
  }
}

// ==========================================
// Contents of the page
// ==========================================

/** In page order, which is the only order a table of contents may be in. */
const SECTION_IDS = [
  ['general', 'generalSettings'],
  ['familiarity', 'familiaritySettings'],
  ['display', 'displaySettings'],
  ['notifications', 'notificationSettings'],
  ['tampering', 'antiTamperingSettings'],
  ['link-safety', 'linkSafetySettings'],
  ['lookups', 'externalLookupsTitle'],
  ['email-lists', 'emailListsTitle'],
  ['data', 'databaseManagement'],
] as const

const sections = computed(() =>
  SECTION_IDS.map(([id, key]) => ({ id, title: translations.value[key] || key })))

const activeSection = ref<string>(SECTION_IDS[0][0])

/**
 * Scroll to a section from inside the page.
 *
 * Same reason as the one in the table of contents: a fragment link does nothing
 * at all on an extension page, so the scrolling is done by hand.
 */
function goToSection(id: string) {
  document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/**
 * Which section the reader is looking at.
 *
 * Whichever crossed the top of the viewport last, rather than whichever is most
 * visible: a short section sandwiched between long ones would never win on area
 * and could not be reached by scrolling at all.
 */
function watchSections() {
  const observed = SECTION_IDS
    .map(([id]) => document.getElementById(`section-${id}`))
    .filter((el): el is HTMLElement => Boolean(el))

  if (!observed.length)
    return

  const onScroll = () => {
    // The last section never reaches the top of the viewport – the page runs out
    // of scroll before it gets there – so it could never be marked as read
    // without this. At the bottom, anything that has come into view has won.
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2

    let current = observed[0]
    for (const el of observed) {
      const { top } = el.getBoundingClientRect()
      // A little slack, so a section resting just under the top edge counts as
      // the one being read rather than the one above it
      if (top <= 80 || (atBottom && top < window.innerHeight))
        current = el
    }
    activeSection.value = current.id.replace('section-', '')
  }

  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  onUnmounted(() => window.removeEventListener('scroll', onScroll))
}

// The whole page is behind a loading spinner until the translations land, so
// there is nothing to observe before that
watch(isLoaded, async (loaded) => {
  if (!loaded)
    return
  await nextTick()
  watchSections()
}, { immediate: true })

// Watch for changes in settings
watch(settings, (_newVal, _oldVal) => { }, { deep: true })
</script>

<template>
  <!-- Follow the language direction except for explicitly centred headings. -->
  <main class="px-4 py-10 text-ink" :class="{ 'hints-hidden': !settings.verboseOptions }">
    <div v-if="!isLoaded || !settingsLoaded" class="flex justify-center items-center h-screen">
      <div class="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand" />
    </div>

    <div v-else>
      <!-- A setting that looks changed but was never stored is the one failure
           this page must not keep to the console -->
      <VzNotice v-if="settingsWriteError || listWriteError" tone="danger" boxed class="max-w-md mx-auto mb-6" data-save-error>
        {{ saveErrorText }}
      </VzNotice>

      <Logo style="max-width: 300px;" class="mx-auto" />
      <div class="text-xl font-bold mb-6 text-center">
        {{ translations.settings }}
      </div>

      <!-- Too narrow for a column beside the settings, so it goes above them -->
      <div class="xl:hidden max-w-md mx-auto mb-6 vz-card">
        <SectionNav :sections="sections" :active-id="activeSection" :heading="translations.onThisPage" />
      </div>

      <div class="relative max-w-md mx-auto space-y-6">
        <!-- General Settings -->
        <div id="section-general" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('general')" @reset="resetSection('general')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.generalSettings }}
          </h2>

          <div class="flex flex-col items-start mb-6">
            <label for="language" class="vz-heading settings-label">{{ translations.selectLanguage }}</label>
            <span class="vz-selectbox w-full">
              <select
                id="language"
                class="vz-select"
                :value="currentLanguage"
                @change="settings.selectedLanguage = ($event.target as HTMLSelectElement).value"
              >
                <option v-for="lang in languages" :key="lang.code" :value="lang.code" :lang="lang.code.replace('_', '-')" :dir="lang.rtl ? 'rtl' : 'ltr'">
                  {{ lang.name }}
                </option>
              </select>
            </span>
          </div>

          <!-- Theme Settings -->
          <div class="flex flex-col items-start mb-6">
            <label class="vz-heading settings-label">{{ translations.themeSettings }}</label>
            <span class="vz-selectbox w-full">
              <select
                v-model="settings.theme"
                class="vz-select"
              >
                <option value="system">
                  {{ translations.themeSystem }}
                </option>
                <option value="light">
                  {{ translations.themeLight }}
                </option>
                <option value="dark">
                  {{ translations.themeDark }}
                </option>
              </select>
            </span>
          </div>

          <!-- How every address in the extension is drawn. The same switch sits
             beside the address in the popup, as the frames toggle -->
          <div class="flex items-start justify-between gap-4 mb-6">
            <div>
              <label class="vz-heading">{{ t('addressFramesLabel') }}</label>
              <p class="hint vz-small">
                {{ t('addressFramesDesc') }}
              </p>
              <!-- What each frame means, on one sample address, in the words the
                   question mark after every address uses about it -->
              <!-- Only with the frames on: it speaks of dashes, tints and pills -->
              <div v-if="settings.addressFrames" class="hint mt-2 grid gap-2" data-frames-legend>
                <p class="vz-small m-0">
                  {{ t('addressFramesLegend') }}
                </p>
                <SecureText text="login.paypal.com.secure-check.test" size="m" class="inline-block" />
                <dl class="vz-parts__list vz-small">
                  <dt><SecureText kind="label" part="free" text="login.paypal.com" size="s" plain /></dt>
                  <dd><b>{{ t('addressFramesLegendLevels') }}</b> {{ t('addressPartLevelsText') }}</dd>
                  <dt><SecureText kind="label" part="name" text="secure-check" size="s" plain /></dt>
                  <dd><b>{{ t('addressFramesLegendName') }}</b> {{ t('addressPartNameText').split('{ending}')[0] }}<SecureText kind="label" part="ending" text="test" size="s" plain />{{ t('addressPartNameText').split('{ending}')[1] }}</dd>
                  <dt><SecureText kind="label" part="ending" text="test" size="s" plain /></dt>
                  <dd><b>{{ t('addressFramesLegendEnding') }}</b> {{ t('addressPartEndingText') }}</dd>
                </dl>
                <p class="vz-small m-0">
                  {{ t('addressFramesLegendTones') }}
                </p>
              </div>
            </div>
            <label class="vz-switch flex-shrink-0">
              <input v-model="settings.addressFrames" type="checkbox" data-setting="addressFrames" :aria-label="t('addressFramesLabel')">
              <VzSwitchTrack />
            </label>
          </div>

          <!-- Its own description is not a hint and never hides: switched off,
               it would be the one line explaining how to get the rest back -->
          <div class="flex items-start justify-between">
            <div>
              <label class="vz-heading">{{ translations.optionsVerbose }}</label>
              <p class="vz-small">
                {{ translations.optionsVerboseDesc }}
              </p>
            </div>
            <label class="vz-switch">
              <input v-model="settings.verboseOptions" type="checkbox">
              <VzSwitchTrack />
            </label>
          </div>
        </div>

        <!-- Familiarity – the one verdict everything else follows from, which is
             why it has a section of its own rather than a number in General -->
        <div id="section-familiarity" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('familiarity')" @reset="resetSection('familiarity')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.familiaritySettings }}
          </h2>
          <p class="hint vz-small settings-intro">
            {{ translations.familiarityIntro }}
          </p>

          <!-- How many checks have to agree, said before the checks themselves,
               because it is what they are being read against -->
          <div class="flex flex-col items-start mb-4">
            <label class="vz-heading settings-label">{{ translations.familiarityModeLabel }}</label>
            <span class="vz-selectbox w-full">
              <select
                :value="familiarity.mode"
                class="vz-select"
                @change="updateFamiliarityMode(($event.target as HTMLSelectElement).value)"
              >
                <option value="all">
                  {{ translations.familiarityModeAll }}
                </option>
                <option value="any">
                  {{ translations.familiarityModeAny }}
                </option>
                <option value="atLeast">
                  {{ translations.familiarityModeAtLeast }}
                </option>
              </select>
            </span>

            <!-- A list rather than a number field: there are never more than
                 three checks to choose from, and every one of them is a valid
                 answer, so nothing here has to be typed or corrected -->
            <div v-if="familiarity.mode === 'atLeast'" class="flex items-center gap-2 mt-2">
              <label class="text-sm">{{ translations.familiarityModeAtLeastLabel }}</label>
              <span class="vz-selectbox">
                <select
                  :value="familiarityRequired"
                  class="vz-select vz-select--sm"
                  @change="updateFamiliarityAtLeast(($event.target as HTMLSelectElement).value)"
                >
                  <option v-for="n in familiarityEnabledCount" :key="n" :value="n">
                    {{ n }}
                  </option>
                </select>
              </span>
              <span class="text-sm text-ink-3">/ {{ familiarityEnabledCount }}</span>
            </div>
          </div>

          <div class="space-y-3">
            <div
              v-for="row in familiarityRows" :key="row.id"
              class="rounded-lg border p-3 transition-colors cursor-pointer"
              :class="row.criterion.enabled
                ? 'border-brand bg-brand-tint'
                : 'border-line'"
              @click="onCriterionCardClick(row.id, $event)"
            >
              <!--
                Two shapes of the same card. With explanations on, the name and
                its paragraph stand above the threshold, which is how a setting
                being read for the first time wants to be laid out. With them
                off, the name is not dropped but folded into the threshold line,
                so the card says the whole rule in a sentence instead of leaving
                a heading over a number.

                This one cannot be done by hiding a `hint` like the rest of the
                page, because nothing is being hidden – three elements become
                one line. The number box is still written once, and only what
                stands either side of it changes.

                Not a label any more: the card around it is the click target,
                and a label would toggle a second time on its way there.
              -->
              <div class="flex gap-2" :class="settings.verboseOptions ? 'items-start' : 'items-center'">
                <input
                  type="checkbox" class="vz-check-box flex-shrink-0 pointer-events-none"
                  :class="{ 'mt-1': settings.verboseOptions }"
                  :checked="row.criterion.enabled"
                  :disabled="row.criterion.enabled && familiarityEnabledCount <= 1"
                  :aria-label="row.title"
                  :title="row.criterion.enabled && familiarityEnabledCount <= 1 ? translations.familiarityKeepOne : undefined"
                  @click.stop
                  @change="toggleCriterion(row.id)"
                >
                <div class="flex-1 min-w-0">
                  <span v-if="settings.verboseOptions">
                    <span class="vz-heading">{{ row.title }}</span>
                    <span class="hint block vz-small mt-0.5">{{ row.description }}</span>
                  </span>

                  <div
                    class="flex flex-wrap items-center gap-2"
                    :class="[{ 'opacity-45': !row.criterion.enabled }, settings.verboseOptions ? 'mt-2' : '']"
                  >
                    <span class="text-sm">
                      {{ settings.verboseOptions ? translations.familiarityAtLeastLabel : row.compactBefore }}
                    </span>
                    <input
                      :value="row.criterion.min" type="number" min="1"
                      :disabled="!row.criterion.enabled"
                      class="w-14 vz-input vz-input--sm cursor-text"
                      @input="updateCriterionMin(row.id, ($event.target as HTMLInputElement).value)"
                      @blur="restoreCriterionMin(row.id, $event.target as HTMLInputElement)"
                    >
                    <span class="text-sm text-ink-3">
                      {{ settings.verboseOptions ? row.unit : row.compactAfter }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- How the checks above read on every other surface. It belongs with
               the rules rather than with the link tooltip, because the same line
               is drawn in the popup, the panel and both dialogs. -->
          <div class="flex items-start justify-between mt-4 pt-4 border-t border-line">
            <div>
              <label class="vz-heading">{{ translations.familiarityShowThresholds }}</label>
              <p class="hint vz-small">
                {{ translations.familiarityShowThresholdsDesc }}
              </p>
            </div>
            <label class="vz-switch">
              <input v-model="settings.showFamiliarityThresholds" type="checkbox">
              <VzSwitchTrack />
            </label>
          </div>

          <!-- Only shown when it is actually about to bite: one of the two newer
               checks is on, and there are records that cannot answer it -->
          <div
            v-if="showStatsCoverageWarning"
            class="mt-4 vz-notice vz-notice--neutral"
            data-stats-gap
          >
            <VzIcon name="info" />
            <div class="vz-notice__text">
              <div class="vz-body-strong">
                {{ statsGapTitle }}
              </div>
              <p class="mt-1">
                {{ statsCoverage?.missing }} / {{ statsCoverage?.total }} – {{ statsGapText }}
              </p>
              <!-- No link once the import has run: there is nothing there to press -->
              <a
                v-if="!statsGapIsPermanent"
                href="#section-data"
                class="vz-link text-sm mt-1 inline-block"
                @click.prevent="goToSection('data')"
              >
                {{ translations.familiarityNeedsImportLink }}
              </a>
            </div>
          </div>
        </div>

        <!-- Display Settings -->
        <div id="section-display" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('display')" @reset="resetSection('display')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.displaySettings }}
          </h2>

          <!-- Said once for the whole section: both toggles draw on the same
               icon, and neither shows anything while it is hidden in the menu -->
          <p class="hint vz-small settings-intro">
            {{ isAndroid ? translations.displaySettingsPinNoteAndroid : translations.displaySettingsPinNote }}
          </p>

          <div class="space-y-4">
            <div class="flex items-start justify-between">
              <div>
                <label class="vz-heading">{{ translations.dynamicIcon }}</label>
                <p class="hint vz-small">
                  {{ translations.dynamicIconDesc }}
                </p>
              </div>
              <label class="vz-switch">
                <input v-model="settings.changeIcon" type="checkbox">
                <VzSwitchTrack />
              </label>
            </div>

            <div class="flex items-start justify-between">
              <div>
                <label class="vz-heading">{{ translations.showBadge }}</label>
                <p class="hint vz-small">
                  {{ translations.showBadgeDesc }}
                </p>
              </div>
              <label class="vz-switch">
                <input v-model="settings.showBadge" type="checkbox">
                <VzSwitchTrack />
              </label>
            </div>

            <!-- Nothing to choose while there is no counter to choose for, and
                 nothing to choose between while a single check is on: the badge
                 can only be that check's number -->
            <div v-if="settings.showBadge && familiarityEnabledCount > 1" class="flex flex-col items-start">
              <label class="vz-heading settings-label">{{ translations.badgeContentLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.badgeContentDesc }}
              </p>
              <span class="vz-selectbox w-full">
                <select
                  :value="shownBadgeContent"
                  class="vz-select"
                  @change="settings.badgeContent = ($event.target as HTMLSelectElement).value as BadgeContent"
                >
                  <option v-for="option in badgeContentOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
              </span>
            </div>
          </div>
        </div>

        <!-- Notification Settings -->
        <div id="section-notifications" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('notifications')" @reset="resetSection('notifications')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.notificationSettings }}
          </h2>

          <!-- Show Notifications Toggle -->
          <div class="flex items-start justify-between mb-4">
            <div>
              <label class="vz-heading">{{ translations.showWarningNotification }}</label>
              <p class="hint vz-small">
                {{ translations.showWarningNotificationDesc }}
              </p>
            </div>
            <label class="vz-switch">
              <input v-model="settings.showWarningNotification" type="checkbox">
              <VzSwitchTrack />
            </label>
          </div>
          <!-- <div> -->
          <div v-if="settings.showWarningNotification">
            <!-- Warning Trigger Events Section -->
            <div class="mt-6 border-t border-line pt-4">
              <h3 class="vz-heading settings-group-title">
                {{ translations.warningTriggerEventsTitle }}
              </h3>

              <div class="settings-choices">
                <label class="settings-choice">
                  <input
                    type="radio" name="warningType" value="input"
                    :checked="settings.showInputWarning && !settings.showCopyWarning"
                    class="vz-check-box" @change="() => {
                      settings.showInputWarning = true;
                      settings.showCopyWarning = false;
                    }"
                  >
                  <span class="settings-choice__text">
                    <span class="block">{{ translations.showInputWarning }}</span>
                    <span class="hint block vz-small">{{ translations.showInputWarningDesc }}</span>
                  </span>
                </label>
                <label class="settings-choice">
                  <input
                    type="radio" name="warningType" value="copy"
                    :checked="!settings.showInputWarning && settings.showCopyWarning"
                    class="vz-check-box" @change="() => {
                      settings.showInputWarning = false;
                      settings.showCopyWarning = true;
                    }"
                  >
                  <span class="settings-choice__text">
                    <span class="block">{{ translations.showCopyWarning }}</span>
                    <span class="hint block vz-small">{{ translations.showCopyWarningDesc }}</span>
                  </span>
                </label>
                <label class="settings-choice">
                  <input
                    type="radio" name="warningType" value="both"
                    :checked="settings.showInputWarning && settings.showCopyWarning"
                    class="vz-check-box" @change="() => {
                      settings.showInputWarning = true;
                      settings.showCopyWarning = true;
                    }"
                  >
                  <span class="settings-choice__text">{{ translations.bothWarningTriggers }}</span>
                </label>
              </div>
            </div>

            <!-- Notification Style -->
            <div class="space-y-2">
              <div class="mt-6">
                <h3 class="vz-heading settings-group-title">
                  {{ translations.notificationStyle }}
                </h3>
                <div class="settings-choices">
                  <label class="settings-choice">
                    <input
                      v-model="settings.notificationStyle" type="radio" value="browser"
                      class="vz-check-box"
                    >
                    <span class="settings-choice__text">
                      <span class="block">{{ translations.browserNotifications }}</span>
                      <span class="hint block vz-small">{{ translations.browserNotificationsDesc }}</span>
                    </span>
                  </label>
                  <label class="settings-choice">
                    <input
                      v-model="settings.notificationStyle" type="radio" value="in-page"
                      class="vz-check-box"
                    >
                    <span class="settings-choice__text">
                      <span class="block">{{ translations.inPageNotifications }}</span>
                      <span class="hint block vz-small">{{ translations.inPageNotificationsDesc }}</span>
                    </span>
                  </label>
                  <label class="settings-choice">
                    <input
                      v-model="settings.notificationStyle" type="radio" value="both"
                      class="vz-check-box"
                    >
                    <span class="settings-choice__text">{{ translations.bothNotifications }}</span>
                  </label>
                </div>

                <!-- Below the options rather than beside one of them: it is a
                     remark on the choice as a whole, and the point only lands
                     once both trade-offs have been read -->
                <p class="hint vz-small mt-4 pt-3 border-t border-line">
                  {{ translations.notificationStylePinNote }}
                </p>
              </div>
            </div>
          </div>

          <!-- Its own row, outside the warning settings above. The hold reads this
               switch alone, and it used to sit inside the typing warning, so
               turning that off hid a switch that went on holding pastes -->
          <div class="flex items-start justify-between mt-6 pt-4 border-t border-line">
            <div class="pr-3">
              <label class="vz-heading">{{ translations.blockPasteOnUnfamiliar }}</label>
              <p class="hint vz-small mt-0.5">
                {{ translations.blockPasteOnUnfamiliarDesc }}
              </p>
            </div>
            <label class="vz-switch flex-shrink-0">
              <input v-model="settings.blockPasteOnUnfamiliar" type="checkbox">
              <VzSwitchTrack />
            </label>
          </div>

          <!--
            Outside the toggle above, because it reports on sites that stay
            silenced whether the notifications are switched on or not.

            Not part of this card's reset, and deliberately: the silences are
            flags on the visit records, so a "restore defaults" here that swept
            them up would be deleting the user's history from a settings card.
            Emptying the box is how one goes, and clearing them all at once is
            the data section's business.
          -->
          <div class="mt-6 border-t border-line pt-4">
            <label class="vz-heading settings-label">{{ translations.silencedSitesTitle }}</label>
            <p class="hint vz-small settings-label-hint">
              {{ translations.silencedSitesDesc }}
            </p>
            <!--
              A box that scrolls its own contents, so a profile carrying hundreds
              of these takes the same six rows as a profile carrying two and the
              rest of the page keeps its place.

              Applied on the way out rather than as it is typed – see
              `saveSilencedList` for why this one list cannot follow the others
              into a debounced watch.
            -->
            <textarea
              v-model="silencedText"
              data-silenced-list
              wrap="off"
              spellcheck="false"
              class="vz-input vz-input--addr settings-textarea w-full"
              rows="6"
              placeholder="example.com&#10;shop.example.org"
              @focus="startEditingSilenced"
              @blur="saveSilencedList"
            />
            <!-- Named rather than dropped in silence: a line that was meant to be
                 a hostname and is not would otherwise vanish on save with nothing
                 said, and the site would stay unsilenced -->
            <p v-if="silencedRejected.length" class="vz-small text-ink mt-1 break-all">
              <VzIcon name="alert" class="tone-danger me-1" />
              {{ translations.silencedSitesRejected }} {{ silencedRejected.join(', ') }}
            </p>
            <!-- Reports state, so it keeps its place on a compact page like the
                 line above it. One button for all of them: the textarea is where
                 a single site is taken off -->
            <div v-if="familiarSilenced.length" data-familiar-silenced class="mt-2">
              <p class="vz-small text-ink-2 break-words">
                {{ translations.silencedFamiliarNote }}
                <span class="font-mono">{{ familiarSilenced.join(', ') }}</span>
              </p>
              <button
                class="vz-btn vz-btn--sm mt-2"
                data-unsilence-familiar
                :disabled="unsilencingFamiliar"
                @click="unsilenceFamiliar"
              >
                {{ translations.silencedFamiliarClear }}
              </button>
            </div>

            <div class="flex items-start justify-between mt-4">
              <div class="pr-3">
                <label class="vz-heading">{{ translations.autoUnsilenceFamiliar }}</label>
                <p class="hint vz-small mt-0.5">
                  {{ translations.autoUnsilenceFamiliarDesc }}
                </p>
              </div>
              <label class="vz-switch flex-shrink-0">
                <input v-model="settings.autoUnsilenceFamiliar" data-auto-unsilence type="checkbox">
                <VzSwitchTrack />
              </label>
            </div>
          </div>
        </div>
        <!-- Anti-Tampering Settings -->
        <div id="section-tampering" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('tampering')" @reset="resetSection('tampering')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.antiTamperingSettings }}
          </h2>
          <p class="hint vz-small settings-intro">
            {{ translations.antiTamperingSettingsDesc }}
          </p>

          <div>
            <label class="vz-heading settings-label">{{ translations.antiTamperingExcludedDomains }}</label>
            <p class="hint vz-small settings-label-hint">
              {{ translations.antiTamperingExcludedDomainsDesc }}
            </p>
            <textarea
              v-model="settings.antiTamperingExcludedDomains"
              wrap="off"
              spellcheck="false"
              class="vz-input vz-input--addr settings-textarea w-full"
              rows="3"
              placeholder="example.com&#10;another-site.org"
            />
          </div>
        </div>

        <!-- Link Safety Settings -->
        <div id="section-link-safety" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('link-safety')" @reset="resetSection('link-safety')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.linkSafetySettings }}
          </h2>
          <p class="hint vz-small settings-intro">
            {{ translations.linkSafetySettingsDesc }}
          </p>

          <!-- Master Toggle -->
          <div class="flex items-start justify-between mb-4">
            <div>
              <label class="vz-heading">{{ translations.linkSafetyEnabled }}</label>
            </div>
            <label class="vz-switch">
              <input v-model="settings.linkSafety.enabled" type="checkbox">
              <VzSwitchTrack />
            </label>
          </div>

          <div v-if="settings.linkSafety.enabled">
            <!-- Scope Mode -->
            <div class="mt-4 border-t border-line pt-4">
              <h3 class="vz-heading settings-group-title">
                {{ translations.linkScopeMode }}
              </h3>
              <p class="hint vz-small settings-group-hint">
                {{ translations.linkScopeModeDesc }}
              </p>
              <div class="settings-choices">
                <label class="settings-choice">
                  <input
                    v-model="settings.linkSafety.scopeMode" type="radio" value="everywhere"
                    class="vz-check-box"
                  >
                  <span class="settings-choice__text">{{ translations.linkScopeEverywhere }}</span>
                </label>
                <label class="settings-choice">
                  <input
                    v-model="settings.linkSafety.scopeMode" type="radio" value="whitelist"
                    class="vz-check-box"
                  >
                  <span class="settings-choice__text">{{ translations.linkScopeWhitelist }}</span>
                </label>
                <label class="settings-choice">
                  <input
                    v-model="settings.linkSafety.scopeMode" type="radio" value="blacklist"
                    class="vz-check-box"
                  >
                  <span class="settings-choice__text">{{ translations.linkScopeBlacklist }}</span>
                </label>
              </div>

              <!-- Domain List -->
              <div v-if="settings.linkSafety.scopeMode !== 'everywhere'" class="mt-3">
                <textarea
                  v-model="settings.linkSafety.scopeDomains"
                  wrap="off"
                  spellcheck="false"
                  class="vz-input vz-input--addr settings-textarea w-full"
                  rows="3"
                  :placeholder="translations.linkScopeDomains"
                />
                <p class="hint vz-small mt-1">
                  {{ translations.linkScopeDomainsNote }}
                </p>
              </div>
            </div>

            <!-- Tooltip Trigger -->
            <div class="mt-4 border-t border-line pt-4">
              <h3 class="vz-heading settings-group-title">
                {{ translations.linkTooltipTrigger }}
              </h3>
              <!-- Said before the choice, not after it: on a touchscreen two of
                   the three options below cannot fire at all -->
              <p v-if="!pointerCanHover" class="vz-small mb-3">
                {{ translations.linkTooltipTriggerTouchNote }}
              </p>
              <!-- A pointer that can hover, on a browser with no menus API: the
                   note above does not apply and the right-click option below is
                   the only one that cannot fire -->
              <p v-else-if="!canRightClick" class="vz-small mb-3">
                {{ translations.linkTooltipTriggerNoMenusNote }}
              </p>
              <div class="settings-choices">
                <!-- Hovering and right-clicking are disabled rather than hidden
                     where they cannot fire: a choice that silently does nothing
                     is worse than one the device visibly cannot offer, and
                     hiding them would leave a profile whose stored trigger is
                     one of the two with nothing on screen to explain itself.
                     Each carries its own reason, because they are not the same
                     reason – one is about the pointer, the other about an API
                     the browser does not have. -->
                <label class="settings-choice">
                  <input
                    :checked="tooltipTrigger === 'hover'" type="radio" value="hover" name="tooltip-trigger"
                    :disabled="!pointerCanHover"
                    class="vz-check-box"
                    :class="{ 'opacity-45': !pointerCanHover }" @change="setTooltipTrigger('hover')"
                  >
                  <span class="settings-choice__text">
                    <span :class="{ 'opacity-45': !pointerCanHover }">{{ translations.linkTooltipTriggerHover }}</span>
                    <p class="hint vz-small" :class="{ 'opacity-45': !pointerCanHover }">{{ translations.linkTooltipTriggerHoverDesc }}</p>
                    <!-- Full strength while the option it belongs to is dimmed: the
                         reason is the one thing here still worth reading -->
                    <p v-if="!pointerCanHover" class="vz-small">
                      <VzIcon name="info" class="tone-neutral me-1" />
                      {{ translations.linkTooltipTriggerHoverUnavailable }}
                    </p>
                  </span>
                </label>
                <label class="settings-choice">
                  <input
                    :checked="tooltipTrigger === 'click-right'" type="radio" value="click-right" name="tooltip-trigger"
                    :disabled="!canRightClick"
                    class="vz-check-box"
                    :class="{ 'opacity-45': !canRightClick }" @change="setTooltipTrigger('click-right')"
                  >
                  <span class="settings-choice__text">
                    <span :class="{ 'opacity-45': !canRightClick }">{{ translations.linkTooltipTriggerClickRight }}</span>
                    <p class="hint vz-small" :class="{ 'opacity-45': !canRightClick }">{{ translations.linkTooltipTriggerClickRightDesc }}</p>
                    <p v-if="!canRightClick" class="vz-small">
                      <VzIcon name="info" class="tone-neutral me-1" />
                      {{ translations.linkTooltipTriggerClickRightUnavailable }}
                    </p>
                  </span>
                </label>
              </div>

              <!-- Below the options rather than nested inside one: a control that
                   outweighed the choice it belongs to read as the more important
                   of the two. Only the hover trigger has a delay to set, and only
                   where hovering happens at all. -->
              <div v-if="tooltipTrigger === 'hover' && pointerCanHover" class="mt-4">
                <div class="flex items-center justify-between gap-3 mb-1">
                  <label class="vz-heading">{{ translations.linkHoverDelay }}</label>
                  <span class="text-sm font-mono flex-shrink-0">{{ hoverDelayLabel }}</span>
                </div>
                <input
                  :value="settings.linkSafety.hoverDelay"
                  type="range" min="0" max="1500" step="50"
                  class="w-full"

                  @input="updateHoverDelay(($event.target as HTMLInputElement).value)"
                >
                <p class="hint vz-small mt-1">
                  {{ translations.linkHoverDelayDesc }}
                </p>
              </div>
            </div>

            <!-- Which clicks on a link are held. Its own block rather than a third
                 way to show the check: showing what a link is and stopping a click
                 on it are two decisions, and the second one is the one that costs
                 the reader a step on every link it applies to. -->
            <div class="mt-4 border-t border-line pt-4" data-intercept-settings>
              <h3 class="vz-heading settings-group-title">
                {{ translations.linkInterceptHeading }}
              </h3>
              <p class="hint vz-small settings-group-hint">
                {{ translations.linkInterceptHeadingDesc }}
              </p>
              <div class="settings-choices">
                <!-- The number box makes the first line taller than the tick box, so
                     the box is centred on that line rather than pinned to its top -->
                <label class="intercept-flags">
                  <input
                    :checked="intercept.redFlags" type="checkbox" class="vz-check-box" data-intercept="redFlags"
                    @change="updateIntercept({ redFlags: ($event.target as HTMLInputElement).checked })"
                  >
                  <span class="intercept-flags__text text-sm">
                    <span class="inline-flex items-center gap-1 flex-wrap">
                      {{ redFlagsLabel.before }}<input
                        :value="intercept.minRedFlags"
                        type="number" min="1" :max="MAX_RED_FLAG_THRESHOLD" step="1" inputmode="numeric"
                        class="vz-input vz-input--sm intercept-count" data-intercept="minRedFlags"
                        :aria-label="translations.linkInterceptRedFlags.replace('{n}', '').trim()"
                        @change="updateMinRedFlags(($event.target as HTMLInputElement).value)"
                        @click.prevent.stop
                      >{{ redFlagsLabel.after }}
                    </span>
                    <p class="hint vz-small">{{ translations.linkInterceptRedFlagsDesc }}</p>
                  </span>
                </label>
                <div class="vz-subgroup">
                  <label class="settings-choice">
                    <input
                      :checked="intercept.shortLinks" type="checkbox" class="vz-check-box" data-intercept="shortLinks"
                      @change="updateIntercept({ shortLinks: ($event.target as HTMLInputElement).checked })"
                    >
                    <span class="settings-choice__text">
                      <span>{{ translations.linkInterceptShortLinks }}</span>
                      <p class="hint vz-small">{{ translations.linkInterceptShortLinksDesc }}</p>
                    </span>
                  </label>
                  <!-- Under short links, and nothing to decide while those are not stopped -->
                  <label class="vz-sub settings-choice" :class="{ 'vz-sub--off': !intercept.shortLinks }">
                    <input
                      :checked="intercept.shortLinksOnOwnSite" :disabled="!intercept.shortLinks" type="checkbox" class="vz-check-box" data-intercept="shortLinksOnOwnSite"
                      @change="updateIntercept({ shortLinksOnOwnSite: ($event.target as HTMLInputElement).checked })"
                    >
                    <span class="settings-choice__text">
                      <span>{{ translations.linkInterceptShortLinksOwnSite }}</span>
                      <p class="hint vz-small">{{ translations.linkInterceptShortLinksOwnSiteDesc }}</p>
                    </span>
                  </label>
                </div>
                <label class="settings-choice">
                  <input
                    :checked="intercept.unfamiliar" type="checkbox" class="vz-check-box" data-intercept="unfamiliar"
                    @change="updateIntercept({ unfamiliar: ($event.target as HTMLInputElement).checked })"
                  >
                  <span class="settings-choice__text">
                    <span>{{ translations.linkInterceptUnfamiliar }}</span>
                    <p class="hint vz-small">{{ translations.linkInterceptUnfamiliarDesc }}</p>
                  </span>
                </label>
              </div>
            </div>

            <!-- Show Visit Count -->
            <div class="mt-4 border-t border-line pt-4">
              <h3 class="vz-heading settings-group-title">
                {{ translations.linkShowVisitCount }}
              </h3>
              <p class="hint vz-small settings-group-hint">
                {{ translations.linkShowVisitCountDesc }}
              </p>
              <div class="settings-choices">
                <label class="settings-choice">
                  <input
                    v-model="settings.linkSafety.showVisitCount" type="radio" value="always"
                    class="vz-check-box"
                  >
                  <span class="settings-choice__text">{{ translations.linkShowVisitCountAlways }}</span>
                </label>
                <label class="settings-choice">
                  <input
                    v-model="settings.linkSafety.showVisitCount" type="radio" value="unfamiliar"
                    class="vz-check-box"
                  >
                  <span class="settings-choice__text">{{ translations.linkShowVisitCountUnfamiliar }}</span>
                </label>
                <label class="settings-choice">
                  <input
                    v-model="settings.linkSafety.showVisitCount" type="radio" value="familiar"
                    class="vz-check-box"
                  >
                  <span class="settings-choice__text">{{ translations.linkShowVisitCountFamiliar }}</span>
                </label>
                <label class="settings-choice">
                  <input
                    v-model="settings.linkSafety.showVisitCount" type="radio" value="never"
                    class="vz-check-box"
                  >
                  <span class="settings-choice__text">{{ translations.linkShowVisitCountNever }}</span>
                </label>
              </div>
            </div>

            <!-- Shortened URL Settings -->
            <div class="mt-4 border-t border-line pt-4">
              <h3 class="vz-heading settings-group-title">
                {{ translations.linkShortUrlSection }}
              </h3>
              <p class="hint vz-small settings-group-hint">
                {{ translations.linkShortUrlSectionWarning }}
              </p>

              <!-- Mode: off / button / auto -->
              <div class="settings-choices mb-3">
                <label class="settings-choice">
                  <input v-model="settings.linkSafety.shortUrlMode" type="radio" value="off" class="vz-check-box">
                  <span class="settings-choice__text">{{ translations.linkShortUrlModeOff }}</span>
                </label>
                <label class="settings-choice">
                  <input v-model="settings.linkSafety.shortUrlMode" type="radio" value="button" class="vz-check-box">
                  <span class="settings-choice__text">
                    <span class="block">{{ translations.linkShortUrlModeButton }}</span>
                    <span class="hint block vz-small">{{ translations.linkShortUrlModeButtonDesc }}</span>
                  </span>
                </label>
                <label class="settings-choice">
                  <input v-model="settings.linkSafety.shortUrlMode" type="radio" value="auto" class="vz-check-box">
                  <span class="settings-choice__text">
                    <span class="block">{{ translations.linkShortUrlModeAuto }}</span>
                    <span class="hint block vz-small">{{ translations.linkShortUrlModeAutoDesc }}</span>
                  </span>
                </label>
              </div>

              <!-- Sub-options (only when not off) -->
              <div v-if="settings.linkSafety.shortUrlMode !== 'off'" class="space-y-4 border-t border-line pt-4">
                <!-- Switches rather than tick boxes: each is a setting of its own that
                     takes effect at once, not one of several picked from a list -->
                <label class="flex items-start justify-between gap-4 cursor-pointer">
                  <span>
                    <span class="vz-heading block">{{ translations.linkShortUrlShowFullUrl }}</span>
                  </span>
                  <span class="vz-switch flex-shrink-0">
                    <input v-model="settings.linkSafety.shortUrlShowFullUrl" type="checkbox">
                    <VzSwitchTrack />
                  </span>
                </label>
                <label class="flex items-start justify-between gap-4 cursor-pointer">
                  <span>
                    <span class="vz-heading block">{{ translations.linkShortUrlTraceChain }}</span>
                  </span>
                  <span class="vz-switch flex-shrink-0">
                    <input v-model="settings.linkSafety.shortUrlTraceChain" type="checkbox">
                    <VzSwitchTrack />
                  </span>
                </label>
                <label class="flex items-start justify-between gap-4 cursor-pointer">
                  <span>
                    <span class="vz-heading block">{{ translations.linkShortUrlResolveAny }}</span>
                    <span class="hint block vz-small">{{ translations.linkShortUrlResolveAnyDesc }}</span>
                  </span>
                  <span class="vz-switch flex-shrink-0">
                    <input v-model="settings.linkSafety.shortUrlResolveAny" type="checkbox">
                    <VzSwitchTrack />
                  </span>
                </label>

                <!-- Custom shortener domains -->
                <div>
                  <label class="vz-heading settings-label">{{ translations.linkShortUrlCustomDomains }}</label>
                  <p class="hint vz-small settings-label-hint">
                    {{ translations.linkShortUrlCustomDomainsDesc }}
                  </p>
                  <textarea
                    v-model="customShortenersText"
                    wrap="off"
                    spellcheck="false"
                    class="vz-input vz-input--addr settings-textarea w-full"
                    rows="3"
                    placeholder="short.link&#10;go.example.com"
                  />
                </div>

                <!-- Remote list update URLs -->
                <div>
                  <label class="vz-heading settings-label">{{ translations.linkShortUrlListUpdateUrl }}</label>
                  <p class="hint vz-small settings-label-hint">
                    {{ translations.linkShortUrlListUpdateUrlDesc }}
                  </p>
                  <textarea
                    v-model="settings.linkSafety.shortUrlListUpdateUrl"
                    wrap="off"
                    rows="3"
                    spellcheck="false"
                    class="vz-input vz-input--addr settings-textarea w-full"
                    placeholder="https://raw.githubusercontent.com/...&#10;https://example.com/another-list.txt"
                  />
                  <button
                    class="vz-btn vz-btn--sm w-full mt-2 whitespace-nowrap"
                    :disabled="shortenerUpdateStatus === 'loading' || !shortenerListUrls.length"
                    @click="updateShortenerListNow"
                  >
                    {{ translations.emailDisposableUpdateNow }}
                  </button>
                  <p v-if="shortenerUpdateStatus === 'success' && shortenerRemoteInfo" class="vz-small mt-1">
                    <VzIcon :name="shortenerRemoteInfo.failed ? 'info' : 'check-mark'" class="tone-neutral me-1" />
                    {{ translations.emailDisposableUpdateSuccess }}: {{ shortenerRemoteInfo.count }}
                    <template v-if="shortenerRemoteInfo.sources">
                      · {{ translations.emailDisposableSources }}: {{ shortenerRemoteInfo.sources }}
                    </template>
                    <template v-if="shortenerRemoteInfo.failed">
                      · {{ translations.emailDisposableSourcesFailed }}: {{ shortenerRemoteInfo.failed }}
                    </template>
                  </p>
                  <p v-else-if="shortenerUpdateStatus === 'error'" class="vz-small mt-1">
                    <VzIcon name="info" class="tone-neutral me-1" />
                    {{ translations.emailDisposableUpdateError }}
                  </p>
                  <p v-else-if="shortenerRemoteInfo" class="vz-small mt-1">
                    {{ translations.emailDisposableUpdateSuccess }}: {{ shortenerRemoteInfo.count }} ({{ new Date(shortenerRemoteInfo.updatedAt).toLocaleDateString(languageTag) }})
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Lookup links – links the user may follow, never requests the extension makes -->
        <div id="section-lookups" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('lookups')" @reset="resetSection('lookups')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.externalLookupsTitle }}
          </h2>
          <p class="hint vz-small settings-intro">
            {{ translations.lookupServicesNote }}
          </p>

          <div>
            <textarea
              v-model="settings.lookupServices"
              wrap="off"
              rows="6"
              spellcheck="false"
              class="vz-input vz-input--addr settings-textarea w-full"
            />
            <p class="hint vz-small mt-1">
              {{ translations.lookupServicesDesc }}
            </p>
          </div>
        </div>

        <!-- Email Domain Lists -->
        <div id="section-email-lists" class="relative scroll-mt-6 vz-card settings-card">
          <SectionReset :label="translations.sectionReset" :disabled="sectionIsDefault('email-lists')" @reset="resetSection('email-lists')" />
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.emailListsTitle }}
          </h2>
          <p class="hint vz-small settings-intro">
            {{ translations.emailListsDesc }}
          </p>

          <div class="space-y-4">
            <!-- Public providers: what the user adds, then where more come from -->
            <div>
              <label class="vz-heading settings-label">{{ translations.emailCustomPublicLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.emailCustomPublicDesc }}
              </p>
              <textarea
                v-model="customPublicProvidersText"
                wrap="off"
                spellcheck="false"
                class="vz-input vz-input--addr settings-textarea w-full"
                rows="3"
                placeholder="mail.example.com"
              />
            </div>

            <!-- Remote public provider list update -->
            <div>
              <label class="vz-heading settings-label">{{ translations.emailPublicUpdateUrlLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.emailPublicUpdateUrlDesc }}
              </p>
              <textarea
                v-model="settings.publicEmailListUrl"
                wrap="off"
                rows="3"
                spellcheck="false"
                class="vz-input vz-input--addr settings-textarea w-full"
                placeholder="https://raw.githubusercontent.com/.../free.txt&#10;https://example.com/another-list.txt"
              />
              <button
                class="vz-btn vz-btn--sm w-full mt-2 whitespace-nowrap"
                :disabled="publicUpdateStatus === 'loading' || !publicListUrls.length"
                @click="updatePublicListNow"
              >
                {{ translations.emailDisposableUpdateNow }}
              </button>
              <p v-if="publicUpdateStatus === 'success' && publicRemoteInfo" class="vz-small mt-1">
                <VzIcon :name="publicRemoteInfo.failed ? 'info' : 'check-mark'" class="tone-neutral me-1" />
                {{ translations.emailDisposableUpdateSuccess }}: {{ publicRemoteInfo.count }}
                <template v-if="publicRemoteInfo.sources">
                  · {{ translations.emailDisposableSources }}: {{ publicRemoteInfo.sources }}
                </template>
                <template v-if="publicRemoteInfo.failed">
                  · {{ translations.emailDisposableSourcesFailed }}: {{ publicRemoteInfo.failed }}
                </template>
              </p>
              <p v-else-if="publicUpdateStatus === 'error'" class="vz-small mt-1">
                <VzIcon name="info" class="tone-neutral me-1" />
                {{ translations.emailDisposableUpdateError }}
              </p>
              <p v-else-if="publicRemoteInfo" class="vz-small mt-1">
                {{ translations.emailDisposableUpdateSuccess }}: {{ publicRemoteInfo.count }} ({{ new Date(publicRemoteInfo.updatedAt).toLocaleDateString(languageTag) }})
              </p>
            </div>

            <!-- Disposable domains: the same pair, own list then sources -->
            <div>
              <label class="vz-heading settings-label">{{ translations.emailCustomDisposableLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.emailCustomDisposableDesc }}
              </p>
              <textarea
                v-model="customDisposableText"
                wrap="off"
                spellcheck="false"
                class="vz-input vz-input--addr settings-textarea w-full"
                rows="3"
                placeholder="temp-mail.example&#10;trash.example.org"
              />
            </div>

            <!-- Remote disposable list update -->
            <div>
              <label class="vz-heading settings-label">{{ translations.emailDisposableUpdateUrlLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.emailDisposableUpdateUrlDesc }}
              </p>
              <textarea
                v-model="settings.disposableEmailListUrl"
                wrap="off"
                rows="3"
                spellcheck="false"
                class="vz-input vz-input--addr settings-textarea w-full"
                placeholder="https://raw.githubusercontent.com/.../disposable_email_blocklist.conf&#10;https://example.com/another-list.txt"
              />
              <button
                class="vz-btn vz-btn--sm w-full mt-2 whitespace-nowrap"
                :disabled="disposableUpdateStatus === 'loading' || !disposableListUrls.length"
                @click="updateDisposableListNow"
              >
                {{ translations.emailDisposableUpdateNow }}
              </button>
              <p v-if="disposableUpdateStatus === 'success' && disposableRemoteInfo" class="vz-small mt-1">
                <VzIcon :name="disposableRemoteInfo.failed ? 'info' : 'check-mark'" class="tone-neutral me-1" />
                {{ translations.emailDisposableUpdateSuccess }}: {{ disposableRemoteInfo.count }}
                <template v-if="disposableRemoteInfo.sources">
                  · {{ translations.emailDisposableSources }}: {{ disposableRemoteInfo.sources }}
                </template>
                <template v-if="disposableRemoteInfo.failed">
                  · {{ translations.emailDisposableSourcesFailed }}: {{ disposableRemoteInfo.failed }}
                </template>
              </p>
              <p v-else-if="disposableUpdateStatus === 'error'" class="vz-small mt-1">
                <VzIcon name="info" class="tone-neutral me-1" />
                {{ translations.emailDisposableUpdateError }}
              </p>
              <p v-else-if="disposableRemoteInfo" class="vz-small mt-1">
                {{ translations.emailDisposableUpdateSuccess }}: {{ disposableRemoteInfo.count }} ({{ new Date(disposableRemoteInfo.updatedAt).toLocaleDateString(languageTag) }})
              </p>
            </div>

            <!-- Forwarding services: the user's own only. This kind takes the
                 visit verdict off an address, which no downloaded list may do -->
            <div>
              <label class="vz-heading settings-label">{{ translations.emailCustomForwardingLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.emailCustomForwardingDesc }}
              </p>
              <textarea
                v-model="customForwardingText"
                wrap="off"
                spellcheck="false"
                class="vz-input vz-input--addr settings-textarea w-full"
                rows="3"
                placeholder="alias.example&#10;relay.example.org"
              />
            </div>

            <!-- Where a mail domain is read, for the brands the built-in table
                 does not cover -->
            <div>
              <label class="vz-heading settings-label">{{ translations.emailMailSitesLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.emailMailSitesDesc }}
              </p>
              <textarea
                v-model="customMailSitesText"
                wrap="off"
                rows="3"
                spellcheck="false"
                class="vz-input vz-input--addr settings-textarea w-full"
                placeholder="example.com = mail.example.com&#10;example.net = webmail.example.org"
              />
            </div>

            <!-- Remote mapping sources. Empty by default, so this stays a way in
                 for somebody who keeps a list rather than a promise of one -->
            <div>
              <label class="vz-heading settings-label">{{ translations.emailMailSitesUpdateUrlLabel }}</label>
              <p class="hint vz-small settings-label-hint">
                {{ translations.emailMailSitesUpdateUrlDesc }}
              </p>
              <textarea
                v-model="settings.mailSiteListUrl"
                wrap="off"
                rows="3"
                spellcheck="false"
                class="vz-input vz-input--addr settings-textarea w-full"
                placeholder="https://example.com/mail-sites.txt"
              />
              <button
                class="vz-btn vz-btn--sm w-full mt-2 whitespace-nowrap"
                :disabled="mailSiteUpdateStatus === 'loading' || !mailSiteListUrls.length"
                @click="updateMailSiteListNow"
              >
                {{ translations.emailDisposableUpdateNow }}
              </button>
              <p v-if="mailSiteUpdateStatus === 'success' && mailSiteRemoteInfo" class="vz-small mt-1">
                <VzIcon :name="mailSiteRemoteInfo.failed ? 'info' : 'check-mark'" class="tone-neutral me-1" />
                {{ translations.emailDisposableUpdateSuccess }}: {{ mailSiteRemoteInfo.count }}
                <template v-if="mailSiteRemoteInfo.sources">
                  · {{ translations.emailDisposableSources }}: {{ mailSiteRemoteInfo.sources }}
                </template>
                <template v-if="mailSiteRemoteInfo.failed">
                  · {{ translations.emailDisposableSourcesFailed }}: {{ mailSiteRemoteInfo.failed }}
                </template>
              </p>
              <p v-else-if="mailSiteUpdateStatus === 'error'" class="vz-small mt-1">
                <VzIcon name="info" class="tone-neutral me-1" />
                {{ translations.emailDisposableUpdateError }}
              </p>
              <p v-else-if="mailSiteRemoteInfo" class="vz-small mt-1">
                {{ translations.emailDisposableUpdateSuccess }}: {{ mailSiteRemoteInfo.count }} ({{ new Date(mailSiteRemoteInfo.updatedAt).toLocaleDateString(languageTag) }})
              </p>
            </div>
          </div>
        </div>

        <!-- Database Management -->
        <div id="section-data" class="scroll-mt-6 vz-card settings-card">
          <h2 class="vz-title text-center settings-card-title">
            {{ translations.databaseManagement }}
          </h2>

          <div class="space-y-4">
            <div>
              <!-- The import already ran on install, say so, or the two buttons
                   read as setup the user forgot to do. On a browser without a
                   history API there was no such run, and the status line below
                   is the whole story -->
              <p v-if="canImportHistory" class="hint vz-small mb-2">
                {{ translations.importHistoryIntro }}
              </p>
              <div class="flex items-start gap-2 mb-3">
                <VzIcon :name="importStatusIcon" class="mt-0.5" :class="importHealth === 'running' ? 'tone-brand' : 'tone-neutral'" :data-import-health="importHealth" />
                <p class="vz-small text-ink-2">
                  {{ importStatusText }}
                  <template v-if="lastImportLabel">
                    <br>
                    <span class="text-ink-3">
                      {{ translations.importLastRun }}: {{ lastImportLabel }} {{ translations.importSitesStored }}
                    </span>
                  </template>
                </p>
              </div>
              <!-- Both of these are gone where there is no history to read.
                   A dead button called "Re-import history", with a paragraph
                   describing the two passes it would run, sits directly under a
                   line saying the browser will not allow any of it – which is
                   how it read on Firefox for Android. The status line above is
                   the whole story there. -->
              <button
                v-if="canImportHistory"
                class="vz-btn vz-btn--primary w-full"
                :disabled="importRunning" @click="importHistory()"
              >
                <template v-if="!importRunning">
                  {{ importButtonLabel }}
                </template>
                <!-- No count while the history is still being read: there is
                     nothing to count yet, and "0/0" read as an import of nothing -->
                <template v-else-if="importProgress.total">
                  {{ translations.importing }} {{ importProgress.current }}/{{ importProgress.total }}
                </template>
                <template v-else>
                  {{ translations.importing }}
                </template>
              </button>
              <p v-if="canImportHistory" class="hint vz-small mt-1">
                {{ translations.importHistoryRunDesc }}
              </p>
              <div v-if="importRunning" class="w-full h-1 mt-2 bg-surface-hover rounded-full overflow-hidden">
                <div
                  class="h-full bg-brand transition-all duration-200"
                  :style="{ width: `${importProgress.total ? (importProgress.current / importProgress.total) * 100 : 0}%` }"
                />
              </div>
              <button
                v-if="importRunning"
                class="vz-btn vz-btn--sm w-full mt-2"
                :disabled="importCancelled"
                @click="cancelImport"
              >
                {{ translations.cancel }}
              </button>
            </div>

            <div class="space-y-2">
              <div>
                <h3 class="vz-heading settings-group-title">
                  {{ translations.resetData }}
                </h3>
                <div class="settings-choices">
                  <label class="settings-choice">
                    <input
                      v-model="resetSelections.visits" type="checkbox"
                      class="vz-check-box"
                    >
                    <span class="settings-choice__text">{{ translations.visitsInfo }}</span>
                  </label>
                  <label class="settings-choice">
                    <input
                      v-model="resetSelections.settings" type="checkbox"
                      class="vz-check-box"
                    >
                    <span class="settings-choice__text">{{ translations.allSettings }}</span>
                  </label>
                </div>
              </div>

              <button
                class="vz-btn vz-btn--destroy w-full mt-4"
                :disabled="isImporting || !Object.values(resetSelections).some(Boolean)"
                @click="askReset"
              >
                {{ translations.resetSelectedData }}
              </button>
            </div>
          </div>
        </div>

        <!-- Hung off the column's left edge rather than sharing a row with it:
             a row would push the settings off centre on every window wide
             enough to show the contents. Last child and out of the flow, so the
             column above is laid out exactly as it was without it – hence the
             forced margin reset, which the column's own spacing would undo.

             Sized to the longest entry rather than to a fixed column. A set
             width left every row stretched far past its own text, which put the
             highlight on the section in view around mostly empty space and read
             as a gap rather than as a mark. The cap is there for a translation
             with longer names, which wraps instead of reaching for the window
             edge. -->
        <div class="hidden xl:block absolute end-full top-0 h-full w-max max-w-64 pe-8 !mt-0">
          <SectionNav
            :sections="sections" :active-id="activeSection"
            :heading="translations.onThisPage" class="sticky top-10"
          />
        </div>
      </div>
    </div>
  </main>

  <!-- Reset Confirmation Dialog. Cancelling is the plain button, erasing is the
       one solid red button on the page: it destroys the user's own data -->
  <div v-if="showResetConfirm" class="fixed inset-0 vz-scrim flex items-center justify-center p-4 z-50">
    <div ref="resetDialog" class="vz-overlay vz-dialog" role="dialog" aria-modal="true" :aria-label="translations.confirmReset">
      <div class="vz-dialog__head">
        <VzIcon name="alert" large class="tone-danger" />
        <h3 class="vz-title">
          {{ translations.confirmReset }}
        </h3>
      </div>
      <div class="grid gap-2 vz-body">
        <p>{{ translations.confirmResetMessage }}</p>
        <ul class="list-disc ps-5">
          <li v-if="resetAsked.visits">
            {{ translations.visitsInfo }}
          </li>
          <li v-if="resetAsked.settings">
            {{ translations.allSettings }}
          </li>
        </ul>
        <p class="vz-body-strong">
          {{ translations.cannotBeUndone }}
        </p>
      </div>
      <div class="vz-dialog__actions">
        <button ref="resetCancel" class="vz-btn" data-action="cancel" @click="showResetConfirm = false">
          {{ translations.cancel }}
        </button>
        <button class="vz-btn vz-btn--destroy" data-action="reset" @click="resetSelected">
          {{ translations.reset }}
        </button>
      </div>
    </div>
  </div>
</template>

<style>
/*
 * The space under a title belongs to the title, not to the explanation under
 * it. It used to be the other way round, so on a compact page, with the
 * explanations hidden, one heading stood 4px from its options and the next
 * 12px. An explanation now pulls itself up to its title instead, and leaves
 * the same space below itself as the title would have.
 */
.settings-card .settings-card-title { margin-bottom: 16px; }
.settings-card .settings-intro { margin: -8px 0 16px; }
.settings-card .settings-group-title { margin-bottom: 12px; }
.settings-card .settings-group-hint { margin: -8px 0 12px; }
.settings-card .settings-label { display: block; margin-bottom: 6px; }
.settings-card .settings-label-hint { margin: -6px 0 6px; }

/* A group of tick boxes or radio buttons, and one choice in it: the box beside
   the first line of its words, the explanation under the words */
.settings-choices { display: grid; gap: 10px; }

.settings-choice {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 8px;
  align-items: start;
  cursor: pointer;
}

/* An 18px box centred on the first 20px line */
.settings-choice > input { margin-top: 1px; }
.settings-choice:has(> input:disabled) { cursor: not-allowed; }
.settings-choice__text { font-size: 0.875rem; line-height: 1.25rem; }

.intercept-flags {
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: 0.5rem;
  align-items: center;
}

/* Its two lines join the grid: the sentence beside the box, the hint under the sentence */
.intercept-flags__text { display: contents; }
.intercept-flags__text > .hint { grid-column: 2; }

.intercept-count {
  width: 4em;
  padding-block: 0;
  text-align: center;
}

.settings-card {
  position: relative;
  padding: var(--space-6);
}

.settings-textarea {
  height: auto;
  padding-top: 8px;
  padding-bottom: 8px;
  line-height: 1.45;
}

/**
 * The explanation under a setting, hidden in one place rather than by a `v-if`
 * on each of the forty of them. Marked by hand, so a line that reports state –
 * when a list was last updated, what this device can do – keeps its place on a
 * compact page.
 */
.hints-hidden .hint {
  display: none;
}

input[type="number"] {
  appearance: textfield;
  -moz-appearance: textfield;
}

input[type="number"]::-webkit-outer-spin-button,
input[type="number"]::-webkit-inner-spin-button {
  -webkit-appearance: none;
  appearance: none;
  margin: 0;
}
</style>
