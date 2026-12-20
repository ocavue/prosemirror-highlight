import { EditorState, type Plugin } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'

import lezerCode from './lezer?raw'
import lowlightCode from './lowlight?raw'
import pierreHighlightsCode from './pierre-highlights?raw'
import refractorCode from './refractor?raw'
import { createBasePlugins, createCodeDoc, setupView } from './setup'
import shikiLazyCode from './shiki-lazy?raw'
import shikiCode from './shiki?raw'
import sugarHighCode from './sugar-high?raw'

interface ExampleSpec {
  id: string
  index: string
  name: string
  pkg: string
  file: string
  library: string
  exampleKind: 'Static example' | 'Lazy-loading example'
  lineNumbers: boolean
  accent: string
  fg: string
  darkHeader?: boolean
  description: string
  code: string
  loadPlugin: () => Promise<Plugin>
}

const REPO_BLOB_BASE =
  'https://github.com/ocavue/prosemirror-highlight/blob/master/'

const SHARED_SAMPLE = `interface CacheEntry<T> {
  value: T
  expiresAt: number
}

export class MemoryCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>()

  constructor(private readonly ttlMs = 30_000) {}

  get(key: string): T | undefined {
    const entry = this.store.get(key)
    if (!entry) return undefined

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return undefined
    }
    return entry.value
  }

  set(key: string, value: T): void {
    // Refresh expiration window on every write
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs })
  }
}`

const EXAMPLES: ExampleSpec[] = [
  {
    id: 'shiki',
    index: '01',
    name: 'Shiki',
    pkg: 'prosemirror-highlight/shiki',
    file: 'playground/shiki.ts',
    library: 'Shiki',
    exampleKind: 'Static example',
    lineNumbers: true,
    accent: 'var(--yellow)',
    fg: 'var(--ink)',
    description:
      'Shiki adapter preloading JavaScript, TypeScript, and Python with the ayu-light theme and withLineNumbers().',
    code: shikiCode,
    loadPlugin: () => {
      return import('./shiki').then((mod) => mod.shikiPlugin)
    },
  },
  {
    id: 'lowlight',
    index: '02',
    name: 'lowlight',
    pkg: 'prosemirror-highlight/lowlight',
    file: 'playground/lowlight.ts',
    library: 'lowlight (Highlight.js)',
    exampleKind: 'Static example',
    lineNumbers: false,
    accent: 'var(--cyan)',
    fg: 'var(--ink)',
    description:
      'Highlight.js syntax highlighting via lowlight using the common language bundle and highlight.js default CSS.',
    code: lowlightCode,
    loadPlugin: () => {
      return import('./lowlight').then((mod) => mod.lowlightPlugin)
    },
  },
  {
    id: 'refractor',
    index: '03',
    name: 'refractor',
    pkg: 'prosemirror-highlight/refractor',
    file: 'playground/refractor.ts',
    library: 'refractor (Prism)',
    exampleKind: 'Static example',
    lineNumbers: true,
    accent: 'var(--orange)',
    fg: 'var(--ink)',
    description:
      'Prism syntax highlighting via refractor/all, wrapped with withLineNumbers() and styled with .token classes.',
    code: refractorCode,
    loadPlugin: () => {
      return import('./refractor').then((mod) => mod.refractorPlugin)
    },
  },
  {
    id: 'sugar-high',
    index: '04',
    name: 'Sugar High',
    pkg: 'prosemirror-highlight/sugar-high',
    file: 'playground/sugar-high.ts',
    library: 'sugar-high',
    exampleKind: 'Static example',
    lineNumbers: true,
    accent: 'var(--mint)',
    fg: 'var(--ink)',
    description:
      'Lightweight highlighting via sugar-high, styled with --sh-* CSS custom properties and wrapped with withLineNumbers().',
    code: sugarHighCode,
    loadPlugin: () => {
      return import('./sugar-high').then((mod) => mod.sugarHighPlugin)
    },
  },
  {
    id: 'lezer',
    index: '05',
    name: 'Lezer',
    pkg: 'prosemirror-highlight/lezer',
    file: 'playground/lezer.ts',
    library: 'Lezer',
    exampleKind: 'Static example',
    lineNumbers: false,
    accent: 'var(--coral)',
    fg: 'var(--ink)',
    description:
      'Lezer grammar parsing with @lezer/javascript, @lezer/css, and classHighlighter.',
    code: lezerCode,
    loadPlugin: () => {
      return import('./lezer').then((mod) => mod.lezerPlugin)
    },
  },
  {
    id: 'pierre-highlights',
    index: '06',
    name: '@pierre/highlights',
    pkg: 'prosemirror-highlight/pierre-highlights',
    file: 'playground/pierre-highlights.ts',
    library: '@pierre/highlights',
    exampleKind: 'Static example',
    lineNumbers: true,
    accent: 'var(--pink)',
    fg: 'var(--ink)',
    description:
      '@pierre/highlights adapter using the pierre-light theme, TypeScript grammar, and withLineNumbers().',
    code: pierreHighlightsCode,
    loadPlugin: () => {
      return import('./pierre-highlights').then(
        (mod) => mod.pierreHighlightsPlugin,
      )
    },
  },
  {
    id: 'shiki-lazy',
    index: '01B',
    name: 'Shiki (Lazy Example)',
    pkg: 'prosemirror-highlight/shiki',
    file: 'playground/shiki-lazy.ts',
    library: 'Shiki',
    exampleKind: 'Lazy-loading example',
    lineNumbers: false,
    accent: 'var(--ink)',
    fg: 'var(--yellow)',
    darkHeader: true,
    description:
      'A second Shiki example showing how any parser can return a Promise to lazy-load highlighters or languages on demand.',
    code: shikiLazyCode,
    loadPlugin: () => {
      return import('./shiki-lazy').then((mod) => mod.shikiLazyPlugin)
    },
  },
]

const pluginCache = new Map<string, Promise<Plugin>>()

function getPlugin(example: ExampleSpec): Promise<Plugin> {
  let cached = pluginCache.get(example.id)
  if (!cached) {
    cached = example.loadPlugin().catch((error: unknown) => {
      pluginCache.delete(example.id)
      throw error
    })
    pluginCache.set(example.id, cached)
  }
  return cached
}

function setupCopyButton(): void {
  const button = document.getElementById('copy-install')
  const label = document.getElementById('copy-label')
  const status = document.getElementById('copy-status')
  if (!button || !label) return

  let timer: number | undefined
  button.addEventListener('click', () => {
    const clipboard = navigator.clipboard
    if (!clipboard) return

    void clipboard
      .writeText('npm i prosemirror-highlight')
      .then(() => {
        button.dataset.copied = 'true'
        label.textContent = 'Copied!'
        if (status) status.textContent = 'Copied install command to clipboard.'
        window.clearTimeout(timer)
        timer = window.setTimeout(() => {
          button.dataset.copied = 'false'
          label.textContent = 'Copy'
          if (status) status.textContent = ''
        }, 1800)
      })
      .catch(() => {
        if (status) status.textContent = 'Failed to copy install command.'
      })
  })
}

function triggerPop(frame: HTMLElement): void {
  frame.classList.remove('is-popping')
  void frame.offsetWidth
  frame.classList.add('is-popping')
}

function setupWorkbench(): void {
  const tabsEl = document.getElementById('adapter-tabs')
  const panelEl = document.getElementById('workbench-panel')
  const chromeEl = document.getElementById('workbench-chrome')
  const editorMount = document.getElementById('workbench-editor')
  const nameEl = document.getElementById('stage-name')
  const importEl = document.getElementById('stage-import')
  const exampleEl = document.getElementById('stage-example')
  const linesEl = document.getElementById('stage-lines')
  const descEl = document.getElementById('stage-description')
  const sharedBtn = document.getElementById('mode-shared')
  const sourceBtn = document.getElementById('mode-source')

  if (
    !tabsEl ||
    !panelEl ||
    !chromeEl ||
    !editorMount ||
    !nameEl ||
    !importEl ||
    !exampleEl ||
    !linesEl ||
    !descEl ||
    !sharedBtn ||
    !sourceBtn
  ) {
    return
  }

  const els = {
    tabsEl,
    panelEl,
    chromeEl,
    editorMount,
    nameEl,
    importEl,
    exampleEl,
    linesEl,
    descEl,
    sharedBtn,
    sourceBtn,
  }

  let activeIndex = 0
  let codeMode: 'shared' | 'source' = 'shared'
  let requestCounter = 0

  const basePlugins = createBasePlugins()
  const view = new EditorView(els.editorMount, {
    state: EditorState.create({
      doc: createCodeDoc(SHARED_SAMPLE),
      plugins: basePlugins,
    }),
  })

  const tabButtons: HTMLButtonElement[] = []

  for (const [index, example] of EXAMPLES.entries()) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.id = `tab-${example.id}`
    btn.className = 'adapter-tab'
    btn.setAttribute('role', 'tab')
    btn.setAttribute('aria-controls', 'workbench-panel')
    btn.setAttribute('aria-selected', index === 0 ? 'true' : 'false')
    btn.setAttribute('tabindex', index === 0 ? '0' : '-1')
    btn.style.setProperty('--tab-accent', example.accent)
    btn.style.setProperty('--tab-fg', example.fg)

    const num = document.createElement('span')
    num.className = 'adapter-tab-num'
    num.textContent = example.index

    const name = document.createElement('span')
    name.textContent = example.name

    btn.append(num, name)
    btn.addEventListener('click', () => {
      void selectExample(index)
    })
    btn.addEventListener('keydown', (event) => {
      let target: number | undefined
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        target = (index + 1) % EXAMPLES.length
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        target = (index - 1 + EXAMPLES.length) % EXAMPLES.length
      } else if (event.key === 'Home') {
        target = 0
      } else if (event.key === 'End') {
        target = EXAMPLES.length - 1
      }
      if (target !== undefined) {
        event.preventDefault()
        tabButtons[target]?.focus()
        void selectExample(target)
      }
    })

    els.tabsEl.appendChild(btn)
    tabButtons.push(btn)
  }

  function updateChrome(example: ExampleSpec): void {
    els.chromeEl.style.setProperty('--chrome-accent', example.accent)
    els.chromeEl.style.setProperty('--chrome-fg', example.fg)
    els.chromeEl.dataset.dark = example.darkHeader ? 'true' : 'false'
    els.panelEl.setAttribute('aria-labelledby', `tab-${example.id}`)
    els.nameEl.textContent = example.name
    els.importEl.textContent = example.pkg
    els.exampleEl.textContent = example.exampleKind.toUpperCase()
    els.linesEl.textContent = example.lineNumbers
      ? 'withLineNumbers()'
      : 'No Line Numbers'
    els.descEl.textContent = example.description

    for (const [i, btn] of tabButtons.entries()) {
      const selected = i === activeIndex
      btn.setAttribute('aria-selected', selected ? 'true' : 'false')
      btn.setAttribute('tabindex', selected ? '0' : '-1')
    }
  }

  async function selectExample(
    index: number,
    options: { replaceDoc?: boolean; animate?: boolean } = {},
  ): Promise<void> {
    const example = EXAMPLES[index]
    if (!example) return

    activeIndex = index
    updateChrome(example)

    const token = ++requestCounter
    els.editorMount.setAttribute('aria-busy', 'true')

    let plugin: Plugin
    try {
      plugin = await getPlugin(example)
    } catch {
      if (token === requestCounter) {
        els.editorMount.removeAttribute('aria-busy')
      }
      return
    }

    if (token !== requestCounter) return
    els.editorMount.removeAttribute('aria-busy')

    const targetCode = codeMode === 'shared' ? SHARED_SAMPLE : example.code
    const shouldReplaceDoc = options.replaceDoc ?? codeMode === 'source'

    if (shouldReplaceDoc) {
      view.updateState(
        EditorState.create({
          doc: createCodeDoc(targetCode),
          plugins: [...basePlugins, plugin],
        }),
      )
    } else {
      view.updateState(
        view.state.reconfigure({
          plugins: [...basePlugins, plugin],
        }),
      )
    }

    if (options.animate !== false) {
      triggerPop(els.panelEl)
    }
  }

  els.sharedBtn.addEventListener('click', () => {
    if (codeMode === 'shared') return
    codeMode = 'shared'
    els.sharedBtn.setAttribute('aria-pressed', 'true')
    els.sourceBtn.setAttribute('aria-pressed', 'false')
    void selectExample(activeIndex, { replaceDoc: true })
  })

  els.sourceBtn.addEventListener('click', () => {
    if (codeMode === 'source') return
    codeMode = 'source'
    els.sharedBtn.setAttribute('aria-pressed', 'false')
    els.sourceBtn.setAttribute('aria-pressed', 'true')
    void selectExample(activeIndex, { replaceDoc: true })
  })

  void selectExample(0, { animate: false })
}

function mountExampleEditor(mount: HTMLElement, example: ExampleSpec): void {
  const placeholder = document.createElement('div')
  placeholder.className = 'editor-status'
  placeholder.textContent = `Loading ${example.name}…`
  mount.appendChild(placeholder)
  mount.setAttribute('aria-busy', 'true')

  void setupView({
    mount,
    plugin: () => getPlugin(example),
    code: example.code,
  })
    .then(() => {
      placeholder.remove()
      mount.removeAttribute('aria-busy')
    })
    .catch(() => {
      placeholder.textContent = `Failed to load ${example.name} highlighter.`
      mount.removeAttribute('aria-busy')
    })
}

function setupExamples(): void {
  const stack = document.getElementById('example-stack')
  if (!stack) return

  const pendingMounts = new Map<Element, () => void>()
  const observer =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue
              const mountFn = pendingMounts.get(entry.target)
              if (mountFn) {
                pendingMounts.delete(entry.target)
                observer?.unobserve(entry.target)
                mountFn()
              }
            }
          },
          { rootMargin: '250px' },
        )

  for (const example of EXAMPLES) {
    const card = document.createElement('article')
    card.className = 'example-card'
    card.id = `example-${example.id}`

    const header = document.createElement('div')
    header.className = 'example-header'
    header.style.setProperty('--card-accent', example.accent)
    header.style.setProperty('--card-fg', example.fg)
    header.dataset.dark = example.darkHeader ? 'true' : 'false'

    const titleRow = document.createElement('div')
    titleRow.className = 'example-title-row'

    const num = document.createElement('span')
    num.className = 'example-num'
    num.textContent = `#${example.index}`

    const name = document.createElement('h3')
    name.className = 'example-name'
    name.textContent = example.name

    const pkg = document.createElement('code')
    pkg.className = 'example-pkg'
    pkg.textContent = example.pkg

    titleRow.append(num, name, pkg)

    const tags = document.createElement('div')
    tags.className = 'example-tags'
    for (const label of [
      example.library,
      example.exampleKind,
      example.lineNumbers ? 'withLineNumbers()' : 'No Line Numbers',
    ]) {
      const tag = document.createElement('span')
      tag.className = 'spec-tag'
      tag.textContent = label
      tags.appendChild(tag)
    }

    header.append(titleRow, tags)

    const subbar = document.createElement('div')
    subbar.className = 'example-subbar'
    const desc = document.createElement('span')
    desc.textContent = example.description
    const sourceLink = document.createElement('a')
    sourceLink.className = 'example-source-link'
    sourceLink.href = `${REPO_BLOB_BASE}${example.file}`
    sourceLink.target = '_blank'
    sourceLink.rel = 'noopener noreferrer'
    sourceLink.textContent = 'View source ↗'
    subbar.append(desc, sourceLink)

    const mount = document.createElement('div')
    mount.id = `editor-${example.id}`
    mount.className = 'example-editor'
    mount.setAttribute('spellcheck', 'false')

    card.append(header, subbar, mount)
    stack.appendChild(card)

    const start = () => {
      mountExampleEditor(mount, example)
    }

    if (observer) {
      pendingMounts.set(card, start)
      observer.observe(card)
    } else {
      start()
    }
  }
}

function main(): void {
  setupCopyButton()
  setupWorkbench()
  setupExamples()
}

main()
