import type { App } from 'vue'
import { watchEffect } from 'vue'
import { useI18n } from '~/composables/useI18n'

export function setupApp(app: App) {
  // Content scripts set these attributes on their own shadow tree in App.vue.
  if (location.protocol === 'chrome-extension:' || location.protocol === 'moz-extension:') {
    const { languageTag, direction } = useI18n()
    watchEffect(() => {
      document.documentElement.lang = languageTag.value
      document.documentElement.dir = direction.value
    })
  }

  // Inject a globally available `$app` object in template
  app.config.globalProperties.$app = {
    context: '',
  }

  // Provide access to `app` in script setup with `const app = inject('app')`
  app.provide('app', app.config.globalProperties.$app)

  // Here you can install additional plugins for all contexts: popup, options page and content-script.
  // example: app.use(i18n)
  // example excluding content-script context: if (context !== 'content-script') app.use(i18n)
}
