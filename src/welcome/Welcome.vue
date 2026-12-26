<script setup lang="ts">
import type { HistoryImportState } from '~/logic/history-import'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useTheme } from '~/composables/useTheme'
import { HISTORY_IMPORT_STATE_KEY, readHistoryImportState } from '~/logic/history-import'
import { isolatePageZoom } from '~/logic/page-zoom'
import { makeSettingsReadOnly } from '~/logic/storage'

makeSettingsReadOnly()
const { t, isLoaded, languageTag } = useI18n()
useTheme()

// The import runs in the background, so this page is a viewer of the published
// state, not its owner: it may be opened while the import runs, after it has
// finished, or reloaded halfway through.
const state = ref<HistoryImportState | null>(null)
const retrying = ref(false)

/**
 * What the import is doing, as far as this page can tell.
 *
 * A missing state used to read as `running`, which is the one thing it cannot
 * mean: nothing has published anything, so either the import has not started or
 * somebody has just wiped it. Waiting is honest only until the state has been
 * read once – after that, no state means no import.
 */
const stateRead = ref(false)
const status = computed(() => state.value?.status ?? (stateRead.value ? 'never' : 'running'))
const isRunning = computed(() => status.value === 'running' || retrying.value)

/**
 * This browser never had a history to read – it is Firefox for Android.
 *
 * The page is written around an import that has just run, and on this browser
 * none of that happened. Left as it was it said, in order: one thing was set up
 * for you, why your history was read, that there was nothing to read, and what
 * was saved out of it. Every claim but the third was false, and they were on
 * screen together.
 */
const nothingToImport = computed(() => status.value === 'unsupported')

/**
 * Result of the last pass that finished.
 *
 * The import runs twice – a fast counting pass, then a slow detail pass – and the
 * second one starts by publishing zeroes. Holding on to the last finished figures
 * keeps the page from blanking its own good news halfway through.
 */
const doneStats = ref<{ domains: number, visits: number } | null>(null)

function rememberIfDone(current: HistoryImportState | null) {
  if (current?.status === 'done')
    doneStats.value = { domains: current.domains, visits: current.visits }
}

/** True once nothing is left to do – both passes are in, or the import gave up. */
const isFinished = computed(() => !isRunning.value && (doneStats.value !== null || status.value === 'failed'))

// ==========================================
// Telling the user on a tab they are not looking at
// ==========================================

const pageTitle = document.title
let flashTimer: ReturnType<typeof setInterval> | null = null

function stopFlashing() {
  if (flashTimer !== null) {
    clearInterval(flashTimer)
    flashTimer = null
  }
  document.title = pageTitle
}

/**
 * Blink the tab title when the import lands while the user is elsewhere.
 *
 * The import can take minutes and nobody should be asked to sit and watch it, so
 * the finish has to be visible from another tab. It stops the moment the page is
 * looked at, which is also the moment the news has been delivered.
 */
function startFlashing() {
  if (flashTimer !== null || !document.hidden)
    return

  let on = true
  document.title = t.value('welcomeTabDone')
  flashTimer = setInterval(() => {
    on = !on
    document.title = on ? t.value('welcomeTabDone') : pageTitle
  }, 1200)
}

function onVisibilityChange() {
  if (!document.hidden)
    stopFlashing()
}

watch(isFinished, (finished) => {
  // The quick pass finishing looks like an ending for the moment before the
  // detail pass announces itself, and that blink must not leave the title stuck
  if (finished)
    startFlashing()
  else
    stopFlashing()
})

/**
 * Percentage for the bar, or null while the phase has nothing to count.
 *
 * Reading the history is a single call that reports no progress, and it is the
 * slow part on a large profile – an honest indeterminate bar beats a fake one
 * creeping forward.
 */
const progress = computed(() => {
  const current = state.value
  if (!current || !current.total)
    return null
  return Math.round((current.current / current.total) * 100)
})

const runningLabel = computed(() => {
  // Once the counting pass is in, the slow pass is detail work and should say so
  // rather than repeating a progress line that suggests nothing works yet
  if (doneStats.value && state.value?.mode === 'full')
    return t.value('welcomeDetailsRunning')
  return state.value?.phase === 'saving' ? t.value('welcomeStatusSaving') : t.value('welcomeStatusReading')
})

function onStorageChanged(changes: Record<string, { newValue?: unknown }>, area: string) {
  if (area !== 'local')
    return
  if (!(HISTORY_IMPORT_STATE_KEY in changes))
    return

  // A removal is a change too. Read as truthy-only, wiping the visits from the
  // settings page left this screen showing the import it had just deleted.
  const change = changes[HISTORY_IMPORT_STATE_KEY]
  state.value = (change.newValue as HistoryImportState | undefined) ?? null
  stateRead.value = true
  if (state.value)
    rememberIfDone(state.value)
  else
    doneStats.value = null
}

onMounted(async () => {
  // Same origin as the popup, so a zoom chosen here must stay here
  isolatePageZoom()

  state.value = await readHistoryImportState()
  stateRead.value = true
  rememberIfDone(state.value)
  browser.storage.onChanged.addListener(onStorageChanged)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  browser.storage.onChanged.removeListener(onStorageChanged)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  stopFlashing()
})

async function retry() {
  retrying.value = true
  try {
    await browser.runtime.sendMessage({ type: 'run-history-import', data: {} })
  }
  finally {
    retrying.value = false
    state.value = await readHistoryImportState()
    rememberIfDone(state.value)
  }
}

function openSettings() {
  browser.runtime.openOptionsPage()
}

function close() {
  window.close()
}
</script>

<template>
  <main class="px-4 py-10 text-ink">
    <div v-if="!isLoaded" class="flex justify-center items-center h-screen">
      <div class="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand" />
    </div>

    <div v-else class="max-w-xl mx-auto space-y-6">
      <div class="text-center">
        <Logo style="max-width: 300px;" class="mx-auto" />
        <h1 class="welcome-display">
          {{ t('welcomeTitle') }}
        </h1>
        <!-- Only over an import that ran or is running, or a browser with
             nothing to import: "one thing was set up for you" sat right above
             the card saying the import had not finished -->
        <p v-if="nothingToImport || doneStats || isRunning" class="vz-body mt-2">
          {{ nothingToImport ? t('welcomeSubtitleNoImport') : t('welcomeSubtitle') }}
        </p>
      </div>

      <!-- Why this happens at all. First thing on the page on purpose: an import
           nobody asked for needs its reason next to it, not in a FAQ. Where
           there was no import, the same slot answers the question that browser
           actually raises – why it knows nothing yet. -->
      <section class="vz-card welcome-card">
        <h2 class="vz-title mb-2">
          {{ nothingToImport ? t('welcomeWhyTitleNoImport') : t('welcomeWhyTitle') }}
        </h2>
        <p class="vz-body">
          {{ nothingToImport ? t('welcomeWhyBodyNoImport') : t('welcomeWhyBody') }}
        </p>
      </section>

      <!-- Import status. Not where there was no history to read, which is
           Firefox for Android: nothing ran and nothing failed, and the card
           above has already said why Visilant starts out knowing no sites. -->
      <section v-if="status !== 'unsupported'" class="vz-card welcome-card">
        <template v-if="doneStats">
          <div class="flex gap-8">
            <div>
              <div class="welcome-figure">
                {{ doneStats.domains.toLocaleString(languageTag) }}
              </div>
              <div class="vz-small">
                {{ t('importSitesStored') }}
              </div>
            </div>
            <div>
              <div class="welcome-figure">
                {{ doneStats.visits.toLocaleString(languageTag) }}
              </div>
              <div class="vz-small">
                {{ t('familiarityVisitsUnit') }}
              </div>
            </div>
          </div>
          <p class="vz-body mt-3">
            {{ t('welcomeStatusDone') }}
          </p>
        </template>

        <!-- What is still going on, under the numbers rather than instead of them -->
        <div v-if="isRunning" :class="doneStats ? 'mt-4 pt-4 border-t border-line' : ''">
          <div class="flex items-center gap-3">
            <div class="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-brand flex-shrink-0" />
            <span class="text-sm" :class="doneStats ? 'text-ink-3' : 'font-medium'">
              {{ runningLabel }}
            </span>
          </div>
          <div class="w-full h-1 mt-3 bg-surface-hover rounded-full overflow-hidden">
            <div
              v-if="progress !== null"
              class="h-full bg-brand transition-all duration-200"
              :style="{ width: `${progress}%` }"
            />
            <div v-else class="h-full w-1/3 bg-brand welcome-indeterminate" />
          </div>
          <p class="vz-small mt-3">
            {{ t('welcomeKeepOpen') }}
          </p>
        </div>

        <!-- Nothing was imported at all: the extension really is blind until this is fixed -->
        <template v-else-if="!doneStats">
          <p class="vz-body">
            {{ status === 'cancelled' ? t('welcomeStatusCancelled') : t('welcomeStatusFailed') }}
          </p>
          <button class="vz-btn vz-btn--primary mt-3" @click="retry">
            {{ t('importHistoryRun') }}
          </button>
        </template>

        <!-- Counted, but the detail pass gave up: worth saying, not worth alarming over -->
        <div v-else-if="status !== 'done'" class="mt-4 pt-4 border-t border-line">
          <p class="vz-body">
            {{ t('welcomeDetailsFailed') }}
          </p>
          <button class="vz-btn vz-btn--sm mt-3" @click="retry">
            {{ t('importHistoryRun') }}
          </button>
        </div>
      </section>

      <!-- What the import actually took, in the terms it is stored in. The same
           list is the honest answer either way – it is what a record holds –
           but with no import behind it, it is a description of what is about to
           be recorded rather than of what already was. -->
      <section class="vz-card welcome-card">
        <h2 class="vz-title mb-2">
          {{ nothingToImport ? t('welcomeSavedTitleNoImport') : t('welcomeSavedTitle') }}
        </h2>
        <ul class="vz-body space-y-1 list-disc ps-5">
          <li>{{ t('welcomeSavedHostname') }}</li>
          <li>{{ t('welcomeSavedCount') }}</li>
          <li>{{ t('welcomeSavedFirstSeen') }}</li>
          <li>{{ t('welcomeSavedLastSeen') }}</li>
          <li>{{ t('welcomeSavedActiveDays') }}</li>
        </ul>
        <!-- The figures are only as deep as the browser's own retention, which is
             the usual reason a rarely visited but long-known site stays under the
             familiarity threshold at first. The counter takes over from here, so
             the gap is a starting condition rather than a permanent one.
             Nothing of that applies where no history was read: there the depth
             is simply the day the extension arrived. -->
        <p class="vz-small mt-3 leading-relaxed">
          {{ nothingToImport ? t('welcomeSavedNoImportNote') : t('welcomeSavedRetention') }}
        </p>
        <h3 class="vz-heading mt-4 mb-1">
          {{ t('welcomeNotSavedTitle') }}
        </h3>
        <p class="vz-body">
          {{ t('welcomeNotSaved') }}
        </p>
      </section>

      <section class="vz-card welcome-card">
        <h2 class="vz-title mb-2">
          {{ t('welcomeStorageTitle') }}
        </h2>
        <p class="vz-body">
          {{ t('welcomeStorageBody') }}
        </p>
      </section>

      <!-- Defaults are one person's guess without any data behind them, and the
           settings are where the extension explains itself best -->
      <section class="vz-card welcome-card">
        <h2 class="vz-title mb-2">
          {{ t('welcomeDefaultsTitle') }}
        </h2>
        <p class="vz-body">
          {{ t('welcomeDefaultsBody') }}
        </p>
      </section>

      <div class="flex gap-3 justify-center pb-6">
        <button class="vz-btn vz-btn--primary" @click="close">
          {{ t('welcomeDone') }}
        </button>
        <button class="vz-btn" @click="openSettings">
          {{ t('welcomeOpenSettings') }}
        </button>
      </div>
    </div>
  </main>
</template>

<style scoped>
.welcome-display {
  margin-top: var(--space-4);
  font-size: 28px;
  line-height: 34px;
  font-weight: 700;
}

.welcome-card {
  padding: var(--space-6);
}

.welcome-figure {
  font-family: var(--font-mono);
  font-size: 26px;
  line-height: 32px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

/* The reading phase has no count to show, so the bar sweeps instead of filling */
.welcome-indeterminate {
  animation: welcome-sweep 1.2s ease-in-out infinite;
}

@keyframes welcome-sweep {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(300%); }
}
</style>
