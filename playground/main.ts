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
  description: string
  code: string
  loadPlugin: () => Promise<Plugin>
}

const SHARED_SAMPLE = `import { createHighlightPlugin, withLineNumbers } from 'prosemirror-highlight'
import { createParser } from 'prosemirror-highlight/shiki'
import { getSingletonHighlighter } from 'shiki'

export async function createEditorHighlightPlugin(
  langs: string[] = ['javascript', 'typescript', 'python'],
) {
  const highlighter = await getSingletonHighlighter({
    themes: ['ayu-light'],
    langs,
  })

  // Wrap any parser with optional line numbers
  const parser = withLineNumbers(createParser(highlighter))
  return createHighlightPlugin({ parser })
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
    accent: '#ffe500',
    fg: '#111111',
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
    accent: '#4cc9f0',
    fg: '#111111',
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
    accent: '#ff9f1c',
    fg: '#111111',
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
    accent: '#7bf1a8',
    fg: '#111111',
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
    accent: '#ff6b6b',
    fg: '#111111',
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
    accent: '#ff8fab',
    fg: '#111111',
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
    accent: '#111111',
    fg: '#ffe500',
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
    cached = example.loadPlugin()
    pluginCache.set(example.id, cached)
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
  const exampleEl = document.getElementById('stage-example')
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
    !exampleEl ||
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

  for (const [index, example] of EXAMPLES.entries()) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'adapter-tab'
    btn.setAttribute('role', 'tab')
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
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault()
        const next = (index + 1) % EXAMPLES.length
        tabButtons[next]?.focus()
        void selectExample(next)
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault()
        const prev = (index - 1 + EXAMPLES.length) % EXAMPLES.length
        tabButtons[prev]?.focus()
        void selectExample(prev)
      }
    })

    tabsEl.appendChild(btn)
    tabButtons.push(btn)
  }

  function updateChrome(example: ExampleSpec): void {
    chromeEl!.style.setProperty('--chrome-accent', example.accent)
    chromeEl!.style.setProperty('--chrome-fg', example.fg)
    nameEl!.textContent = example.name
    importEl!.textContent = example.pkg
    exampleEl!.textContent = example.exampleKind.toUpperCase()
    linesEl!.textContent = example.lineNumbers
      ? 'withLineNumbers()'
      : 'No Line Numbers'
    descEl!.textContent = example.description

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
    const plugin = await getPlugin(example)
    if (token !== requestCounter) return

    const targetCode = codeMode === 'shared' ? SHARED_SAMPLE : example.code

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
    void selectExample(activeIndex, { replaceDoc: true })
  })

  sourceBtn.addEventListener('click', () => {
    if (codeMode === 'source') return
    codeMode = 'source'
    sharedBtn.setAttribute('aria-pressed', 'false')
    sourceBtn.setAttribute('aria-pressed', 'true')
    void selectExample(activeIndex, { replaceDoc: true })
  })

  void selectExample(0, { animate: false })
}

function setupExamples(): void {
  const stack = document.getElementById('specimen-stack')
  if (!stack) return

  for (const example of EXAMPLES) {
    const slab = document.createElement('article')
    slab.className = 'specimen-slab'
    slab.id = `specimen-${example.id}`

    const header = document.createElement('div')
    header.className = 'specimen-header'
    header.style.setProperty('--slab-accent', example.accent)
    header.style.setProperty('--slab-fg', example.fg)

    const titleRow = document.createElement('div')
    titleRow.className = 'specimen-title-row'

    const num = document.createElement('span')
    num.className = 'specimen-num'
    num.textContent = `#${example.index}`

    const name = document.createElement('h3')
    name.className = 'specimen-name'
    name.textContent = example.name

    const pkg = document.createElement('code')
    pkg.className = 'specimen-pkg'
    pkg.textContent = example.pkg

    titleRow.append(num, name, pkg)

    const tags = document.createElement('div')
    tags.className = 'specimen-tags'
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
    subbar.className = 'specimen-subbar'
    const desc = document.createElement('span')
    desc.textContent = example.description
    const file = document.createElement('span')
    file.className = 'specimen-file'
    file.textContent = example.file
    subbar.append(desc, file)

    const mount = document.createElement('div')
    mount.id = `editor-${example.id}`
    mount.className = 'specimen-editor'
    mount.setAttribute('spellcheck', 'false')

    slab.append(header, subbar, mount)
    stack.appendChild(slab)

    void setupView({
      mount,
      plugin: () => getPlugin(example),
      code: example.code,
    })
  }
}

function main(): void {
  setupCopyButton()
  setupWorkbench()
  setupExamples()
}

main()
