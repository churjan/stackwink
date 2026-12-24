export const t = (key, value) => chrome.i18n.getMessage(key, value)

// Use the same Chrome message catalog as the manifest, regardless of page language.
export function localizePage() {
  document.documentElement.lang = t('uiLanguage')
  for (const el of document.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n)
  }
  for (const el of document.querySelectorAll('[data-label]')) {
    el.setAttribute('aria-label', t(el.dataset.label))
  }
  for (const el of document.querySelectorAll('[data-title]')) {
    el.title = t(el.dataset.title)
  }
}
