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

interface AdapterSpec {
  id: string
  index: string
  name: string
  pkg: string
  file: string
  engine: string
  mode: 'Sync' | 'Async'
  theme: string
  lineNumbers: boolean
  accent: string
  fg: string
  description: string
  code: string
  loadPlugin: () => Promise<Plugin>
}

const SHARED_SAMPLE = `import { createHighlightPlugin, withLineNumbers } from 'prosemirror-highlight'
import { createParser } from 'prosemirror-highlight/shiki'
import { getSingletonHighlighter } from 'shiki'

interface TokenRange {
  readonly from: number
  readonly to: number
  readonly scope: string
}

export async function mountCodeHighlighter(langs: string[] = ['typescript']) {
  const highlighter = await getSingletonHighlighter({
    themes: ['ayu-light'],
    langs,
  })

  // Wrap any parser with composable line numbers
  const parser = withLineNumbers(createParser(highlighter))
  return createHighlightPlugin({ parser })
}`

const ADAPTERS: AdapterSpec[] = [
  {
    id: 'shiki',
    index: '01',
    name: 'Shiki',
    pkg: 'prosemirror-highlight/shiki',
    file: 'playground/shiki.ts',
    engine: 'Shiki / Oniguruma',
    mode: 'Sync',
    theme: 'ayu-light',
    lineNumbers: true,
    accent: '#ffe500',
    fg: '#111111',
    description:
      'TextMate grammar highlighting with VS Code theme fidelity and line numbers.',
    code: shikiCode,
    loadPlugin: () => {
      return import('./shiki').then((mod) => mod.shikiPlugin)
    },
  },
  {
    id: 'lowlight',
    index: '02',
    name: 'Lowlight',
    pkg: 'prosemirror-highlight/lowlight',
    file: 'playground/lowlight.ts',
    engine: 'highlight.js / hast',
    mode: 'Sync',
    theme: 'hljs default',
    lineNumbers: false,
    accent: '#4cc9f0',
    fg: '#111111',
    description:
      'Virtual syntax highlighting powered by highlight.js and hast trees.',
    code: lowlightCode,
    loadPlugin: () => {
      return import('./lowlight').then((mod) => mod.lowlightPlugin)
    },
  },
  {
    id: 'refractor',
    index: '03',
    name: 'Refractor',
    pkg: 'prosemirror-highlight/refractor',
    file: 'playground/refractor.ts',
    engine: 'Prism / hast',
    mode: 'Sync',
    theme: 'Brutalist Light',
    lineNumbers: true,
    accent: '#ff9f1c',
    fg: '#111111',
    description:
      'Lightweight Prism syntax trees rendered directly to inline ProseMirror decorations.',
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
    engine: 'sugar-high',
    mode: 'Sync',
    theme: 'CSS custom props',
    lineNumbers: true,
    accent: '#7bf1a8',
    fg: '#111111',
    description:
      'Ultra-compact JSX/TypeScript tokenizer styled via CSS custom properties.',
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
    engine: '@lezer/javascript',
    mode: 'Sync',
    theme: 'classHighlighter',
    lineNumbers: false,
    accent: '#ff6b6b',
    fg: '#111111',
    description:
      'Incremental LR parser from CodeMirror 6 with classHighlighter token classes.',
    code: lezerCode,
    loadPlugin: () => {
      return import('./lezer').then((mod) => mod.lezerPlugin)
    },
  },
  {
    id: 'pierre-highlights',
    index: '06',
    name: 'Pierre Highlights',
    pkg: 'prosemirror-highlight/pierre-highlights',
    file: 'playground/pierre-highlights.ts',
    engine: '@pierre/highlights',
    mode: 'Sync',
    theme: 'pierre-light',
    lineNumbers: true,
    accent: '#ff8fab',
    fg: '#111111',
    description:
      'Modular TextMate highlighting via @pierre/highlights with line-number widgets.',
    code: pierreHighlightsCode,
    loadPlugin: () => {
      return import('./pierre-highlights').then(
        (mod) => mod.pierreHighlightsPlugin,
      )
    },
  },
  {
    id: 'shiki-lazy',
    index: '07',
    name: 'Shiki (Lazy)',
    pkg: 'prosemirror-highlight/shiki',
    file: 'playground/shiki-lazy.ts',
    engine: 'Shiki (on-demand)',
    mode: 'Async',
    theme: 'github-dark-dimmed',
    lineNumbers: false,
    accent: '#111111',
    fg: '#ffe500',
    description:
      'Loads languages asynchronously on first encounter and refreshes decorations automatically.',
    code: shikiLazyCode,
    loadPlugin: () => {
      return import('./shiki-lazy').then((mod) => mod.shikiLazyPlugin)
    },
  },
]

const pluginCache = new Map<string, Promise<Plugin>>()

function getPlugin(adapter: AdapterSpec): Promise<Plugin> {
  let cached = pluginCache.get(adapter.id)
  if (!cached) {
    cached = adapter.loadPlugin()
    pluginCache.set(adapter.id, cached)
  }
  return cached
}

function setupCopyButton(): void {
  const button = document.getElementById('copy-install')
  const label = document.getElementById('copy-label')
  if (!button || !label) return

  let timer: number | undefined
  button.addEventListener('click', () => {
    const clipboard = navigator.clipboard
    if (!clipboard) return

    void clipboard.writeText('npm i prosemirror-highlight').then(() => {
      button.dataset.copied = 'true'
      label.textContent = 'Copied!'
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        button.dataset.copied = 'false'
        label.textContent = 'Copy'
      }, 1800)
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
  const frameEl = document.getElementById('workbench-frame')
  const chromeEl = document.getElementById('workbench-chrome')
  const editorMount = document.getElementById('workbench-editor')
  const nameEl = document.getElementById('stage-name')
  const importEl = document.getElementById('stage-import')
  const modeEl = document.getElementById('stage-mode')
  const linesEl = document.getElementById('stage-lines')
  const descEl = document.getElementById('stage-description')
  const sharedBtn = document.getElementById('mode-shared')
  const sourceBtn = document.getElementById('mode-source')

  if (
    !tabsEl ||
    !frameEl ||
    !chromeEl ||
    !editorMount ||
    !nameEl ||
    !importEl ||
    !modeEl ||
    !linesEl ||
    !descEl ||
    !sharedBtn ||
    !sourceBtn
  ) {
    return
  }

  let activeIndex = 0
  let codeMode: 'shared' | 'source' = 'shared'
  let view: EditorView | null = null
  let requestCounter = 0

  const tabButtons: HTMLButtonElement[] = []

  for (const [index, adapter] of ADAPTERS.entries()) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'adapter-tab'
    btn.setAttribute('role', 'tab')
    btn.setAttribute('aria-selected', index === 0 ? 'true' : 'false')
    btn.setAttribute('tabindex', index === 0 ? '0' : '-1')
    btn.style.setProperty('--tab-accent', adapter.accent)
    btn.style.setProperty('--tab-fg', adapter.fg)

    const num = document.createElement('span')
    num.className = 'adapter-tab-num'
    num.textContent = adapter.index

    const name = document.createElement('span')
    name.textContent = adapter.name

    btn.append(num, name)
    btn.addEventListener('click', () => {
      void selectAdapter(index)
    })
    btn.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault()
        const next = (index + 1) % ADAPTERS.length
        tabButtons[next]?.focus()
        void selectAdapter(next)
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault()
        const prev = (index - 1 + ADAPTERS.length) % ADAPTERS.length
        tabButtons[prev]?.focus()
        void selectAdapter(prev)
      }
    })

    tabsEl.appendChild(btn)
    tabButtons.push(btn)
  }

  function updateChrome(adapter: AdapterSpec): void {
    chromeEl!.style.setProperty('--chrome-accent', adapter.accent)
    chromeEl!.style.setProperty('--chrome-fg', adapter.fg)
    nameEl!.textContent = adapter.name
    importEl!.textContent = adapter.pkg
    modeEl!.textContent = adapter.mode.toUpperCase()
    linesEl!.textContent = adapter.lineNumbers ? 'LINES: ON' : 'LINES: OFF'
    descEl!.textContent = adapter.description

    for (const [i, btn] of tabButtons.entries()) {
      const selected = i === activeIndex
      btn.setAttribute('aria-selected', selected ? 'true' : 'false')
      btn.setAttribute('tabindex', selected ? '0' : '-1')
    }
  }

  async function selectAdapter(
    index: number,
    options: { replaceDoc?: boolean; animate?: boolean } = {},
  ): Promise<void> {
    const adapter = ADAPTERS[index]
    if (!adapter) return

    activeIndex = index
    updateChrome(adapter)

    const token = ++requestCounter
    const plugin = await getPlugin(adapter)
    if (token !== requestCounter) return

    const targetCode = codeMode === 'shared' ? SHARED_SAMPLE : adapter.code

    if (!view) {
      view = new EditorView(editorMount, {
        state: EditorState.create({
          doc: createCodeDoc(targetCode),
          plugins: [...createBasePlugins(), plugin],
        }),
      })
      return
    }

    const shouldReplaceDoc = options.replaceDoc ?? codeMode === 'source'
    const nextDoc = shouldReplaceDoc
      ? createCodeDoc(targetCode)
      : view.state.doc

    view.updateState(
      EditorState.create({
        doc: nextDoc,
        selection: shouldReplaceDoc ? undefined : view.state.selection,
        plugins: [...createBasePlugins(), plugin],
      }),
    )

    if (options.animate !== false) {
      triggerPop(frameEl!)
    }
  }

  sharedBtn.addEventListener('click', () => {
    if (codeMode === 'shared') return
    codeMode = 'shared'
    sharedBtn.setAttribute('aria-pressed', 'true')
    sourceBtn.setAttribute('aria-pressed', 'false')
    void selectAdapter(activeIndex, { replaceDoc: true })
  })

  sourceBtn.addEventListener('click', () => {
    if (codeMode === 'source') return
    codeMode = 'source'
    sharedBtn.setAttribute('aria-pressed', 'false')
    sourceBtn.setAttribute('aria-pressed', 'true')
    void selectAdapter(activeIndex, { replaceDoc: true })
  })

  void selectAdapter(0, { animate: false })
}

function setupSpecimens(): void {
  const stack = document.getElementById('specimen-stack')
  if (!stack) return

  for (const adapter of ADAPTERS) {
    const slab = document.createElement('article')
    slab.className = 'specimen-slab'
    slab.id = `specimen-${adapter.id}`

    const header = document.createElement('div')
    header.className = 'specimen-header'
    header.style.setProperty('--slab-accent', adapter.accent)
    header.style.setProperty('--slab-fg', adapter.fg)

    const titleRow = document.createElement('div')
    titleRow.className = 'specimen-title-row'

    const num = document.createElement('span')
    num.className = 'specimen-num'
    num.textContent = `#${adapter.index}`

    const name = document.createElement('h3')
    name.className = 'specimen-name'
    name.textContent = adapter.name

    const pkg = document.createElement('code')
    pkg.className = 'specimen-pkg'
    pkg.textContent = adapter.pkg

    titleRow.append(num, name, pkg)

    const tags = document.createElement('div')
    tags.className = 'specimen-tags'
    for (const label of [
      adapter.engine,
      adapter.mode,
      adapter.lineNumbers ? 'Lines: ON' : 'Lines: OFF',
    ]) {
      const tag = document.createElement('span')
      tag.className = 'spec-tag'
      tag.textContent = label
      tags.appendChild(tag)
    }

    header.append(titleRow, tags)

    const subbar = document.createElement('div')
    subbar.className = 'specimen-subbar'
    const desc = document.createElement('span')
    desc.textContent = adapter.description
    const file = document.createElement('span')
    file.className = 'specimen-file'
    file.textContent = adapter.file
    subbar.append(desc, file)

    const mount = document.createElement('div')
    mount.id = `editor-${adapter.id}`
    mount.className = 'specimen-editor'
    mount.setAttribute('spellcheck', 'false')

    slab.append(header, subbar, mount)
    stack.appendChild(slab)

    void setupView({
      mount,
      plugin: () => getPlugin(adapter),
      code: adapter.code,
    })
  }
}

function main(): void {
  setupCopyButton()
  setupWorkbench()
  setupSpecimens()
}

main()
