import { EditorState, type Plugin } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'

import lezerCode from './lezer?raw'
import lowlightCode from './lowlight?raw'
import pierreHighlightsCode from './pierre-highlights?raw'
import { mountPrismShader } from './prism-shader'
import refractorCode from './refractor?raw'
import { createBasePlugins, createCodeDoc, setupView } from './setup'
import shikiLazyCode from './shiki-lazy?raw'
import shikiCode from './shiki?raw'
import sugarHighCode from './sugar-high?raw'

interface HighlighterAdapter {
  id: string
  index: string
  name: string
  shortName: string
  entry: string
  note: string
  code: string
  loadPlugin: () => Promise<Plugin>
}

const ADAPTERS: HighlighterAdapter[] = [
  {
    id: 'shiki',
    index: '01',
    name: 'Shiki',
    shortName: 'Shiki',
    entry: 'prosemirror-highlight/shiki',
    note: 'TextMate grammars with VS Code themes and line numbers.',
    code: shikiCode,
    loadPlugin: () => import('./shiki').then((mod) => mod.shikiPlugin),
  },
  {
    id: 'lowlight',
    index: '02',
    name: 'Lowlight',
    shortName: 'Lowlight',
    entry: 'prosemirror-highlight/lowlight',
    note: 'Virtual syntax highlighting powered by highlight.js.',
    code: lowlightCode,
    loadPlugin: () => import('./lowlight').then((mod) => mod.lowlightPlugin),
  },
  {
    id: 'refractor',
    index: '03',
    name: 'Refractor',
    shortName: 'Refractor',
    entry: 'prosemirror-highlight/refractor',
    note: 'Lightweight Prism AST highlighting with line numbers.',
    code: refractorCode,
    loadPlugin: () => import('./refractor').then((mod) => mod.refractorPlugin),
  },
  {
    id: 'sugar-high',
    index: '04',
    name: 'Sugar High',
    shortName: 'Sugar High',
    entry: 'prosemirror-highlight/sugar-high',
    note: 'Ultra-lightweight JS/TS tokenizer driven by CSS variables.',
    code: sugarHighCode,
    loadPlugin: () => import('./sugar-high').then((mod) => mod.sugarHighPlugin),
  },
  {
    id: 'lezer',
    index: '05',
    name: 'Lezer',
    shortName: 'Lezer',
    entry: 'prosemirror-highlight/lezer',
    note: 'Incremental LR parser trees from the CodeMirror ecosystem.',
    code: lezerCode,
    loadPlugin: () => import('./lezer').then((mod) => mod.lezerPlugin),
  },
  {
    id: 'pierre-highlights',
    index: '06',
    name: 'Pierre Highlights',
    shortName: 'Pierre',
    entry: 'prosemirror-highlight/pierre-highlights',
    note: 'Fast Shiki-compatible engine with fine-grained themes.',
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
    shortName: 'Shiki Lazy',
    entry: 'prosemirror-highlight/shiki',
    note: 'Loads highlighter and grammars on demand with async refresh.',
    code: shikiLazyCode,
    loadPlugin: () => import('./shiki-lazy').then((mod) => mod.shikiLazyPlugin),
  },
]

const SHARED_SAMPLE_CODE = `import { createHighlightPlugin } from 'prosemirror-highlight'
import type { Parser } from 'prosemirror-highlight'

interface PrismBeam {
  wavelengthNm: number
  refractiveIndex: number
}

// Plain monochrome code enters; colored syntax tokens leave.
export function disperse(beams: readonly PrismBeam[], incidence = 0.42) {
  const results = beams.map(({ wavelengthNm, refractiveIndex }) => {
    const angle = Math.asin(Math.sin(incidence) / refractiveIndex)
    return { wavelengthNm, angle: Number(angle.toFixed(4)) }
  })

  return results.filter((ray) => ray.wavelengthNm >= 420 && ray.wavelengthNm <= 680)
}

export function createPrismPlugin(parser: Parser) {
  return createHighlightPlugin({
    parser,
    nodeTypes: ['code_block'],
  })
}`

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
let activeWaveAnimations: Animation[] = []
let activeWaveObserver: MutationObserver | undefined
let activeWaveTimeout: number | undefined

function cancelTokenWave() {
  for (const animation of activeWaveAnimations) {
    animation.cancel()
  }
  activeWaveAnimations = []

  if (activeWaveObserver) {
    activeWaveObserver.disconnect()
    activeWaveObserver = undefined
  }

  if (activeWaveTimeout !== undefined) {
    window.clearTimeout(activeWaveTimeout)
    activeWaveTimeout = undefined
  }
}

function playTokenWave(editorRoot: HTMLElement, sweepEl: HTMLElement | null) {
  if (reducedMotionQuery.matches) return

  cancelTokenWave()

  if (sweepEl) {
    sweepEl.classList.remove('is-sweeping')
    // Trigger reflow to restart the optical sheen animation
    void sweepEl.offsetWidth
    sweepEl.classList.add('is-sweeping')
  }

  const codeEl = editorRoot.querySelector('pre code')
  if (!codeEl) return

  const spans = Array.from(
    codeEl.querySelectorAll<HTMLElement>('span:not(.line-number)'),
  )
  if (spans.length === 0) return

  const codeRect = codeEl.getBoundingClientRect()
  const maxSpan = Math.max(codeRect.width * 0.55 + codeRect.height, 1)

  for (const span of spans) {
    const rect = span.getBoundingClientRect()
    const dx = Math.max(0, rect.left - codeRect.left)
    const dy = Math.max(0, rect.top - codeRect.top)
    const progress = (dx * 0.55 + dy) / maxSpan
    const delay = Math.round(Math.min(440, progress * 380))

    const anim = span.animate(
      [
        {
          color: '#d4d4d8',
          filter: 'brightness(1.45)',
          opacity: 0.72,
        },
        {
          filter: 'brightness(1.16)',
          opacity: 1,
          offset: 0.48,
        },
        {
          filter: 'brightness(1)',
          opacity: 1,
        },
      ],
      {
        duration: 420,
        delay,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'backwards',
      },
    )
    activeWaveAnimations.push(anim)
  }
}

function scheduleTokenWave(
  editorRoot: HTMLElement,
  sweepEl: HTMLElement | null,
) {
  if (reducedMotionQuery.matches) return

  cancelTokenWave()

  const hasTokens = () => {
    return (
      editorRoot.querySelectorAll('pre code span:not(.line-number)').length > 0
    )
  }

  if (hasTokens()) {
    window.requestAnimationFrame(() => {
      playTokenWave(editorRoot, sweepEl)
    })
    return
  }

  // Wait for async highlighters (such as Shiki Lazy) to apply their decorations
  const observer = new MutationObserver(() => {
    if (hasTokens()) {
      observer.disconnect()
      activeWaveObserver = undefined
      if (activeWaveTimeout !== undefined) {
        window.clearTimeout(activeWaveTimeout)
        activeWaveTimeout = undefined
      }
      window.requestAnimationFrame(() => {
        playTokenWave(editorRoot, sweepEl)
      })
    }
  })

  observer.observe(editorRoot, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class'],
  })
  activeWaveObserver = observer

  activeWaveTimeout = window.setTimeout(() => {
    observer.disconnect()
    activeWaveObserver = undefined
    activeWaveTimeout = undefined
  }, 3000)
}

function setupHero() {
  const canvas = document.getElementById(
    'prism-canvas',
  ) as HTMLCanvasElement | null
  const hero = document.getElementById('hero')
  if (canvas && hero) {
    mountPrismShader(canvas, hero)
  }

  const copyBtn = document.getElementById('install-copy-btn')
  const copyLabel = document.getElementById('install-copy-label')
  if (copyBtn && copyLabel) {
    let resetTimer: number | undefined
    copyBtn.addEventListener('click', () => {
      const clipboard = navigator.clipboard
      if (!clipboard) return
      void clipboard.writeText('npm i prosemirror-highlight').then(() => {
        copyLabel.textContent = 'Copied'
        if (resetTimer !== undefined) window.clearTimeout(resetTimer)
        resetTimer = window.setTimeout(() => {
          copyLabel.textContent = 'Copy'
        }, 1600)
      })
    })
  }
}

async function setupWorkbench(): Promise<(adapterId: string) => void> {
  const switcherEl = document.getElementById('highlighter-switcher')
  const mountEl = document.getElementById('workbench-editor')
  const sweepEl = document.getElementById('workbench-sweep')
  const activeNameEl = document.getElementById('workbench-active-name')
  const importEl = document.getElementById('workbench-import')
  const btnLoadShared = document.getElementById('btn-load-shared')
  const btnLoadAdapter = document.getElementById('btn-load-adapter')

  if (!switcherEl || !mountEl) {
    return () => {}
  }

  let currentAdapter = ADAPTERS[0]
  let currentMode: 'shared' | 'adapter' = 'shared'
  let switchTicket = 0
  const tabButtons = new Map<string, HTMLButtonElement>()

  for (const adapter of ADAPTERS) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'switcher-tab'
    btn.setAttribute('role', 'tab')
    btn.setAttribute(
      'aria-selected',
      adapter.id === currentAdapter.id ? 'true' : 'false',
    )
    btn.dataset.adapterId = adapter.id

    const idx = document.createElement('span')
    idx.className = 'switcher-tab-index'
    idx.textContent = adapter.index

    const label = document.createElement('span')
    label.textContent = adapter.shortName

    btn.append(idx, label)
    switcherEl.appendChild(btn)
    tabButtons.set(adapter.id, btn)
  }

  const initialPlugin = await currentAdapter.loadPlugin()
  const view = new EditorView(mountEl, {
    state: EditorState.create({
      doc: createCodeDoc(SHARED_SAMPLE_CODE),
      plugins: [...createBasePlugins(), initialPlugin],
    }),
  })

  function updateHeader(adapter: HighlighterAdapter) {
    if (activeNameEl) activeNameEl.textContent = adapter.name
    if (importEl) importEl.textContent = adapter.entry

    for (const [id, btn] of tabButtons) {
      const selected = id === adapter.id
      btn.setAttribute('aria-selected', selected ? 'true' : 'false')
      btn.tabIndex = selected ? 0 : -1
    }
  }

  updateHeader(currentAdapter)

  async function selectAdapter(adapterId: string, animateWave = true) {
    const adapter = ADAPTERS.find((item) => item.id === adapterId)
    if (!adapter) return

    const ticket = ++switchTicket
    currentAdapter = adapter
    updateHeader(adapter)

    const plugin = await adapter.loadPlugin()
    if (ticket !== switchTicket) return

    const doc =
      currentMode === 'adapter' ? createCodeDoc(adapter.code) : view.state.doc

    const nextState = EditorState.create({
      doc,
      selection: currentMode === 'adapter' ? undefined : view.state.selection,
      plugins: [...createBasePlugins(), plugin],
    })
    view.updateState(nextState)

    if (animateWave) {
      scheduleTokenWave(view.dom, sweepEl)
    }
  }

  for (const [id, btn] of tabButtons) {
    btn.addEventListener('click', () => {
      void selectAdapter(id, true)
    })

    btn.addEventListener('keydown', (event) => {
      const currentIdx = ADAPTERS.findIndex((item) => item.id === id)
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        const next = ADAPTERS[(currentIdx + 1) % ADAPTERS.length]
        tabButtons.get(next.id)?.focus()
        void selectAdapter(next.id, true)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        const prev =
          ADAPTERS[(currentIdx - 1 + ADAPTERS.length) % ADAPTERS.length]
        tabButtons.get(prev.id)?.focus()
        void selectAdapter(prev.id, true)
      }
    })
  }

  btnLoadShared?.addEventListener('click', () => {
    currentMode = 'shared'
    btnLoadShared.setAttribute('aria-pressed', 'true')
    btnLoadAdapter?.setAttribute('aria-pressed', 'false')
    const nextState = EditorState.create({
      doc: createCodeDoc(SHARED_SAMPLE_CODE),
      plugins: view.state.plugins,
    })
    view.updateState(nextState)
    scheduleTokenWave(view.dom, sweepEl)
  })

  btnLoadAdapter?.addEventListener('click', () => {
    currentMode = 'adapter'
    btnLoadAdapter.setAttribute('aria-pressed', 'true')
    btnLoadShared?.setAttribute('aria-pressed', 'false')
    const nextState = EditorState.create({
      doc: createCodeDoc(currentAdapter.code),
      plugins: view.state.plugins,
    })
    view.updateState(nextState)
    scheduleTokenWave(view.dom, sweepEl)
  })

  return (adapterId: string) => {
    document.getElementById('workbench')?.scrollIntoView({
      behavior: reducedMotionQuery.matches ? 'auto' : 'smooth',
    })
    void selectAdapter(adapterId, true)
  }
}

function setupSpecimens(onInspectInWorkbench: (adapterId: string) => void) {
  const listEl = document.getElementById('specimens-list')
  if (!listEl) return

  for (const adapter of ADAPTERS) {
    const row = document.createElement('article')
    row.className = 'specimen-row'
    row.id = `specimen-${adapter.id}`

    const aside = document.createElement('div')
    aside.className = 'specimen-aside'

    const indexEl = document.createElement('span')
    indexEl.className = 'specimen-index'
    indexEl.textContent = adapter.index

    const titleEl = document.createElement('h3')
    titleEl.className = 'specimen-title'
    titleEl.textContent = adapter.name

    const pkgEl = document.createElement('span')
    pkgEl.className = 'specimen-pkg'
    pkgEl.textContent = adapter.entry

    const noteEl = document.createElement('p')
    noteEl.className = 'specimen-note'
    noteEl.textContent = adapter.note

    const tryBtn = document.createElement('button')
    tryBtn.type = 'button'
    tryBtn.className = 'specimen-try-btn'
    tryBtn.textContent = 'Load in workbench ↑'
    tryBtn.addEventListener('click', () => {
      onInspectInWorkbench(adapter.id)
    })

    aside.append(indexEl, titleEl, pkgEl, noteEl, tryBtn)

    const shell = document.createElement('div')
    shell.className = 'specimen-editor-shell'

    const bar = document.createElement('div')
    bar.className = 'specimen-editor-bar'
    const fileLabel = document.createElement('span')
    fileLabel.textContent = `${adapter.id}.ts`
    const liveLabel = document.createElement('span')
    liveLabel.textContent = 'Editable'
    bar.append(fileLabel, liveLabel)

    const mount = document.createElement('div')
    mount.id = `editor-${adapter.id}`
    mount.className = 'editor'
    mount.setAttribute('spellcheck', 'false')

    shell.append(bar, mount)
    row.append(aside, shell)
    listEl.appendChild(row)

    void setupView({
      mount,
      plugin: adapter.loadPlugin,
      title: adapter.name,
      code: adapter.code,
    })
  }
}

async function main() {
  setupHero()
  const inspectInWorkbench = await setupWorkbench()
  setupSpecimens(inspectInWorkbench)
}

void main()
