import type { Messages } from '~/logic/languages'
import { computed, ref, shallowRef, watch } from 'vue'
import { languageFor, loadMessages } from '~/logic/languages'
import { settings, settingsReady } from '~/logic/storage'

const loadedTranslations = shallowRef<Messages>({})
const currentLanguage = ref('en')
const languageTag = computed(() => currentLanguage.value.replace('_', '-'))
const direction = computed(() => languageFor(currentLanguage.value).rtl ? 'rtl' : 'ltr')
const isLoaded = ref(false)
const t = computed(() => {
  const messages = loadedTranslations.value
  return (key: string) => messages[key]?.message || key
})

let started = false
let revision = 0

// Keep the previous interface visible while the new catalogue loads. A slow
// read must never switch a tab back after the user chose another language.
async function applyLanguage(code: string) {
  const request = ++revision
  const locale = languageFor(code).code
  if (isLoaded.value && locale === currentLanguage.value)
    return
  try {
    const messages = await loadMessages(locale)
    if (request !== revision)
      return
    loadedTranslations.value = messages
    currentLanguage.value = locale
    isLoaded.value = true
  }
  catch (error) {
    if (request !== revision)
      return
    console.error('Visilant: failed to load translations', error)
    if (locale !== 'en')
      await applyLanguage('en')
    else
      isLoaded.value = true
  }
}

export function useI18n() {
  if (!started) {
    started = true
    // The settings store follows sync changes in every open tab, including
    // resets and older profiles that stored the settings as a JSON string.
    void settingsReady().catch(error => console.error('Visilant: could not read language preference', error)).then(() => {
      watch(() => settings.value.selectedLanguage, applyLanguage, { immediate: true })
    })
  }

  return { t, currentLanguage, languageTag, direction, isLoaded, loadedTranslations }
}
