// Each entry is one written interface. WebExtension locales use underscores,
// while HTML and Intl take language tags with hyphens.
interface Language {
  code: string
  name: string
  rtl?: boolean
  custom?: boolean
}

// The store only recognises a subset of the languages the UI can display.
// Keep the others under assets so they can ship in the same offline build.
export const languages: Language[] = [
  { code: 'en', name: 'English' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'jv', name: 'Basa Jawa', custom: true },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'fil', name: 'Filipino (Tagalog)' },
  { code: 'fr', name: 'Français' },
  { code: 'ha', name: 'Hausa', custom: true },
  { code: 'it', name: 'Italiano' },
  { code: 'sw', name: 'Kiswahili' },
  { code: 'ln', name: 'Lingála', custom: true },
  { code: 'pcm', name: 'Naijá (Nigerian Pidgin)', custom: true },
  { code: 'pl', name: 'Polski' },
  { code: 'pt_BR', name: 'Português (Brasil)' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'yo', name: 'Yorùbá', custom: true },
  { code: 'ru', name: 'Русский' },
  { code: 'uk', name: 'Українська' },
  { code: 'ur', name: 'اردو', rtl: true, custom: true },
  { code: 'ar', name: 'العربية الفصحى', rtl: true },
  { code: 'arq', name: 'العربية الجزائرية', rtl: true, custom: true },
  { code: 'apd', name: 'العربية السودانية', rtl: true, custom: true },
  { code: 'apc', name: 'العربية الشامية', rtl: true, custom: true },
  { code: 'arz', name: 'العربية المصرية', rtl: true, custom: true },
  { code: 'ary', name: 'الدارجة المغربية', rtl: true, custom: true },
  { code: 'pnb', name: 'پنجابی (شاہ مکھی)', rtl: true, custom: true },
  { code: 'fa', name: 'فارسی', rtl: true },
  { code: 'mr', name: 'मराठी' },
  { code: 'bho', name: 'भोजपुरी', custom: true },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'gu', name: 'ગુજરાતી' },
  { code: 'or', name: 'ଓଡ଼ିଆ', custom: true },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'te', name: 'తెలుగు' },
  { code: 'kn', name: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'മലയാളം' },
  { code: 'th', name: 'ไทย' },
  { code: 'my', name: 'မြန်မာဘာသာ', custom: true },
  { code: 'am', name: 'አማርኛ' },
  { code: 'ko', name: '한국어' },
  { code: 'zh_CN', name: '中文（简体）' },
  { code: 'wuu', name: '吴语', custom: true },
  { code: 'hak', name: '客家話', custom: true },
  { code: 'ja', name: '日本語' },
  { code: 'cjy', name: '晋语', custom: true },
  { code: 'hsn', name: '湘语', custom: true },
  { code: 'yue', name: '粵語', custom: true },
  { code: 'nan', name: '閩南語', custom: true },
]

export function languageFor(code: string): Language {
  return languages.find(language => language.code === code) ?? languages[0]
}

export function matchLanguage(preferences: readonly string[]): string {
  for (const preference of preferences) {
    const tag = preference.replaceAll('_', '-').toLowerCase()
    const [base] = tag.split('-')
    if (base === 'zh' || base === 'cmn')
      return 'zh_CN'
    if (base === 'pt')
      return 'pt_BR'
    if (base === 'tl')
      return 'fil'
    if (base === 'pa' && (tag.includes('-arab') || tag === 'pa-pk'))
      return 'pnb'
    if (languages.some(language => language.code === base))
      return base
  }
  return 'en'
}

export function messagesPath(code: string) {
  const language = languageFor(code)
  const root = language.custom ? 'assets/languages' : '_locales'
  return `/${root}/${language.code}/messages.json`
}

export type Messages = Record<string, { message: string }>

// A menu rebuild needs several strings. Keep only the current catalogue in
// memory and share an in-flight read between callers in the same context.
let cached: { path: string, messages: Promise<Messages> } | undefined

export function loadMessages(code: string): Promise<Messages> {
  const path = messagesPath(code)
  if (cached?.path === path)
    return cached.messages
  const messages = fetch(browser.runtime.getURL(path)).then((response) => {
    if (!response.ok)
      throw new Error(`Could not load ${path}`)
    return response.json() as Promise<Messages>
  })
  cached = { path, messages }
  void messages.catch(() => {
    if (cached?.messages === messages)
      cached = undefined
  })
  return messages
}
