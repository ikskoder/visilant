import type { Manifest } from 'webextension-polyfill'
import type PkgType from '../package.json'
import fs from 'fs-extra'
import { isFirefox, r } from '../scripts/utils'

export async function getManifest() {
  const pkg = await fs.readJSON(r('package.json')) as typeof PkgType

  // update this file to update this manifest.json
  // can also be conditional based on your need
  const manifest: Manifest.WebExtensionManifest = {
    manifest_version: 3,
    name: 'Visilant',
    version: pkg.version,
    description: '__MSG_extensionDescription__',
    default_locale: 'en', // We'll handle language switching differently
    browser_specific_settings: {
      gecko: {
        id: 'visilant@xcoder.non-existant-domain.com',
        data_collection_permissions: {
          required: ['none'],
        },
        // The declaration above is the extension's whole privacy statement, and
        // a browser that does not understand the key does not show it. Built-in
        // data consent landed in 140 on desktop.
        strict_min_version: '140.0',
      },
      // Without this key AMO assumes the extension is not compatible with
      // Android and does not list it as available there. It does not gate
      // installing – a direct link works either way – it decides whether anyone
      // browsing AMO on a phone is ever shown it.
      //
      // 142, not 140: the same consent feature reached Firefox for Android two
      // releases later, so 140 and 141 would be told the extension supports
      // them while the one thing it promises about data would go unread.
      gecko_android: {
        strict_min_version: '142.0',
      },
    },
    // The oldest Chrome this build actually works on.
    //
    // Without it any MV3 Chrome installed the extension and then broke in
    // places: `storage.session`, which the tampering alarm lives in, arrived in
    // 102, `AbortSignal.timeout`, which every bounded fetch uses, in 103, and
    // `match_origin_as_fallback` on the frame guard in 119. A browser that is
    // told it is not compatible is a far better outcome than one that installs
    // something half of which silently does nothing.
    //
    // Firefox is pinned in `browser_specific_settings` above, and the build
    // target in `sharedConfig` is set to the same two numbers - so what is
    // compiled and what is declared cannot drift apart.
    ...(isFirefox ? {} : { minimum_chrome_version: '119' }),
    action: {
      // Every size that ships, so the browser picks rather than scales. A single
      // file left it resampling one bitmap for the toolbar, the overflow menu
      // and a high-density display alike.
      default_icon: {
        16: 'assets/icon-default-16.png',
        32: 'assets/icon-default-32.png',
        48: 'assets/icon-default-48.png',
        128: 'assets/icon-default-128.png',
      },
      default_popup: 'dist/popup/index.html',
    },
    options_ui: {
      page: 'dist/options/index.html',
      open_in_tab: true,
    },
    // Deliberately no `type: 'module'` on the Firefox side. The background is
    // bundled as an IIFE, so it never needed module semantics, and Firefox for
    // Android silently refuses to run a module background: the script never
    // executes, every message from a content script comes back as "Receiving
    // end does not exist", and the extension looks alive while doing nothing.
    background: isFirefox
      ? {
          scripts: ['dist/background/index.mjs'],
        }
      : {
          service_worker: 'dist/background/index.mjs',
        },
    icons: {
      16: 'assets/icon-default-16.png',
      // 32 exists and ships either way – naming it here keeps the browser from
      // scaling the 48 down for a display that wants exactly this size
      32: 'assets/icon-default-32.png',
      48: 'assets/icon-default-48.png',
      128: 'assets/icon-default-128.png',
    },
    permissions: [
      'tabs',
      'storage',
      // No `activeTab`: the host permission for every site already covers each
      // thing it would grant, and a permission nothing uses is one more for a
      // reviewer to ask about
      'notifications',
      'contextMenus',
      // Required rather than optional: an empty profile treats every site as
      // unfamiliar, so without the one-off import at install the extension
      // warns about everything and reads as broken. See the welcome page.
      'history',
    ],
    host_permissions: ['*://*/*'],
    content_scripts: [
      {
        matches: [
          '<all_urls>',
        ],
        js: [
          'dist/contentScripts/index.global.js',
        ],
        run_at: 'document_start',
      },
      // The guard inside an iframe. Events do not cross a frame boundary, so a
      // login form served in one bypassed every warning the extension has. A
      // bundle of its own because this runs in every advert on every page –
      // see src/contentScripts/frame.ts for what it deliberately does not do.
      {
        matches: [
          '<all_urls>',
        ],
        js: [
          'dist/contentScripts/frame.global.js',
        ],
        all_frames: true,
        // A frame the page wrote rather than fetched: `about:blank`, `srcdoc`,
        // a blob. Its events do not reach the top document either, and it has
        // no address of its own, so it is judged as the page that made it.
        // Both browsers need both keys: the first covers `about:` documents,
        // the second a blob frame, which Firefox otherwise left with no script
        // at all, and `srcdoc` in Chrome. Firefox has read the second since 128.
        match_about_blank: true,
        match_origin_as_fallback: true,
        run_at: 'document_start',
      },
      // The clipboard wrapper, in the page's own world rather than ours, because
      // a call to `navigator.clipboard.writeText()` fires no event a content
      // script could hear. Declared after the two above on purpose: they are
      // already listening when it announces itself. Every frame, for the same
      // reason as the frame guard, which is what hears it there. See
      // src/contentScripts/clipboard-main.ts. `world` arrived in Chrome 111 and
      // Firefox 128, both below the versions this manifest asks for.
      {
        matches: [
          '<all_urls>',
        ],
        js: [
          'dist/contentScripts/clipboard.global.js',
        ],
        all_frames: true,
        match_about_blank: true,
        match_origin_as_fallback: true,
        run_at: 'document_start',
        world: 'MAIN',
      },
    ],
    web_accessible_resources: [
      {
        resources: [
          'dist/contentScripts/style.css',
          '_locales/*/messages.json',
          'assets/languages/*/messages.json',
        ],
        matches: ['<all_urls>'],
      },
    ],
    content_security_policy: {
      // The same in dev and in production. It used to be written as a
      // conditional with two identical branches, which read as though dev
      // loosened something - it does not, and the Vite dev server is reached
      // through the pages themselves rather than through the policy.
      extension_pages: 'script-src \'self\'; object-src \'self\'',
    },
  }

  return manifest
}
