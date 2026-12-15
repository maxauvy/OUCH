// The presentation page holds both languages; this shows the right one (see
// language.ts) and keeps the page's language, title and description with it.
// Without script the French text shows, as written in the page.
import { infoLanguage } from './language.ts'

const language = infoLanguage(location.search, navigator.languages?.length ? navigator.languages : [navigator.language])

for (const block of document.querySelectorAll<HTMLElement>('[data-lang]')) {
  block.hidden = block.dataset.lang !== language
}

const root = document.documentElement
root.lang = language
const title = root.dataset[`title${language === 'fr' ? 'Fr' : 'En'}`]
if (title) document.title = title
const description = root.dataset[`description${language === 'fr' ? 'Fr' : 'En'}`]
if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description)
