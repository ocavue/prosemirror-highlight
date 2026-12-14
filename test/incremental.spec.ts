import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { EditorState, type Plugin, type Transaction } from 'prosemirror-state'
import { findWrapping, liftTarget } from 'prosemirror-transform'
import { Decoration, EditorView } from 'prosemirror-view'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { schema } from '../playground/schema'
import { createHighlightPlugin, type HighlightPluginState } from '../src/plugin'
import type { Parser, ParserOptions } from '../src/types'

import { inlineSchema, setupNodes } from './helpers'

const nodes = setupNodes(schema)

/**
 * A parser that returns a node decoration, a widget, and one inline decoration
 * for each word. Every decoration has a label that depends on the language and
 * the text, so that a stale decoration shows up in a comparison.
 */
function parseWords({ content, language, pos, size }: ParserOptions) {
  const decorations = [
    Decoration.node(pos, pos + size, {}, { label: `node:${language}` }),
    Decoration.widget(pos + 1, () => document.createElement('span'), {
      label: `widget:${language}`,
      side: -1,
    }),
  ]
  for (const match of content.matchAll(/\w+/g)) {
    const from = pos + 1 + match.index
    const to = from + match[0].length
    const label = `${language}:${match[0]}`
    decorations.push(Decoration.inline(from, to, {}, { label }))
  }
  return decorations
}

function describeDecorations(
  plugin: Plugin<HighlightPluginState>,
  state: EditorState,
): string[] {
  const { decorations, pending } = plugin.getState(state)!
  return [
    ...decorations
      .find()
      .map((d) => `${d.from}-${d.to} ${(d.spec as { label: string }).label}`),
    ...[...pending.keys()].map((pos) => `${pos} pending`),
  ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
}

function setup(
  doc: ProseMirrorNode,
  parser: Parser = parseWords,
  nodeTypes?: string[],
) {
  const calls: string[] = []
  const plugin = createHighlightPlugin({
    nodeTypes,
    parser: (options) => {
      calls.push(options.content)
      return parser(options)
    },
  })
  let state = EditorState.create({ doc, plugins: [plugin] })

  /**
   * Returns the decorations of a new plugin for the current document.
   */
  const describeFresh = () => {
    const fresh = createHighlightPlugin({ parser, nodeTypes })
    const freshState = EditorState.create({ doc: state.doc, plugins: [fresh] })
    return describeDecorations(fresh, freshState)
  }

  /**
   * Applies a transaction and returns the text of each node that the parser
   * received for it.
   */
  const apply = (edit: (tr: Transaction) => unknown): string[] => {
    calls.length = 0
    const tr = state.tr
    edit(tr)
    state = state.apply(tr)
    return [...calls]
  }

  return {
    apply,
    pluginState: () => plugin.getState(state)!,
    decorations: () => describeDecorations(plugin, state),
    fresh: describeFresh,
  }
}

describe('incremental updates', () => {
  // Positions: paragraph 0-4, code block 4-13, paragraph 13-17, code block
  // 17-25, blockquote 25-33 with a code block 26-32
  const doc = nodes.doc([
    nodes.paragraph([nodes.text('ab')]),
    nodes.codeBlock('js', 'const a'),
    nodes.paragraph([nodes.text('cd')]),
    nodes.codeBlock('py', 'print '),
    nodes.blockquote([nodes.codeBlock('js', 'b 2 ')]),
  ])

  it('parses every code block at the start', () => {
    const t = setup(doc)
    expect(t.decorations()).toMatchInlineSnapshot(`
      [
        "4-13 node:js",
        "5-5 widget:js",
        "5-10 js:const",
        "11-12 js:a",
        "17-25 node:py",
        "18-18 widget:py",
        "18-23 py:print",
        "26-32 node:js",
        "27-27 widget:js",
        "27-28 js:b",
        "29-30 js:2",
      ]
    `)
  })

  it('parses nothing when a paragraph changes', () => {
    const t = setup(doc)
    expect(t.apply((tr) => tr.insertText('x', 1))).toEqual([])
    expect(t.apply((tr) => tr.delete(15, 16))).toEqual([])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('keeps its state when the document does not change', () => {
    const t = setup(doc)
    const before = t.pluginState()
    expect(t.apply((tr) => tr.setMeta('test', true))).toEqual([])
    expect(t.pluginState()).toBe(before)
  })

  it('parses only the code block that changes', () => {
    const t = setup(doc)
    expect(t.apply((tr) => tr.insertText('x', 5))).toEqual(['xconst a'])
    expect(t.apply((tr) => tr.insertText(' ', 31))).toEqual(['b 2  '])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('parses only the code blocks that change in a transaction', () => {
    const t = setup(doc)
    expect(t.apply((tr) => tr.insertText('x', 31).insertText('y', 5))).toEqual([
      'yconst a',
      'b 2 x',
    ])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can split a code block inside a word', () => {
    const t = setup(doc)
    expect(t.apply((tr) => tr.split(7))).toEqual(['co', 'nst a'])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can join two code blocks', () => {
    const t = setup(doc)
    t.apply((tr) => tr.split(7))
    expect(t.apply((tr) => tr.join(8))).toEqual(['const a'])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can change the language of a code block', () => {
    const t = setup(doc)
    expect(t.apply((tr) => tr.setNodeAttribute(4, 'language', 'py'))).toEqual([
      'const a',
    ])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can turn a code block into a paragraph and back', () => {
    const t = setup(doc)
    expect(
      t.apply((tr) => tr.setNodeMarkup(4, schema.nodes.paragraph)),
    ).toEqual([])
    expect(t.decorations()).toEqual(t.fresh())
    expect(
      t.apply((tr) => {
        return tr.setNodeMarkup(4, schema.nodes.code_block, { language: 'js' })
      }),
    ).toEqual(['const a'])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can wrap and lift a code block', () => {
    const t = setup(doc)
    const wrap = (tr: Transaction) => {
      const range = tr.doc.resolve(5).blockRange()!
      return tr.wrap(range, findWrapping(range, schema.nodes.blockquote)!)
    }
    expect(t.apply(wrap)).toEqual(['const a'])
    expect(t.decorations()).toEqual(t.fresh())
    const lift = (tr: Transaction) => {
      const range = tr.doc.resolve(6).blockRange()!
      return tr.lift(range, liftTarget(range)!)
    }
    expect(t.apply(lift)).toEqual(['const a'])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can delete and insert code blocks', () => {
    const t = setup(doc)
    expect(t.apply((tr) => tr.delete(4, 13))).toEqual([])
    expect(t.decorations()).toEqual(t.fresh())
    expect(t.apply((tr) => tr.insert(0, nodes.codeBlock('js', 'new')))).toEqual(
      ['new'],
    )
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can apply two steps that replace the start of a parent node', () => {
    // With `tr.mapping`, which has two step maps here, `DecorationSet.map`
    // returns a wrong position.
    const t = setup(
      nodes.doc([
        nodes.paragraph([nodes.text('ab')]),
        nodes.blockquote([
          nodes.paragraph([nodes.text('cd')]),
          nodes.paragraph([nodes.text('ef')]),
          nodes.codeBlock('js', 'a 1'),
        ]),
      ]),
    )
    t.apply((tr) => tr.insertText('Q', 6).deleteRange(6, 11))
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can change an inline node and the text around it', () => {
    const inlineNodes = setupNodes(inlineSchema)
    const inlineCode = inlineSchema.nodes.inline_code.createChecked(
      { language: 'js' },
      inlineSchema.text('a 1'),
    )
    // Positions: paragraph 0-11, inline node 3-8
    const t = setup(
      inlineNodes.doc([
        inlineNodes.paragraph([
          inlineNodes.text('ab'),
          inlineCode,
          inlineNodes.text('cd'),
        ]),
      ]),
      parseWords,
      ['inline_code'],
    )
    expect(t.apply((tr) => tr.insertText('x', 5))).toEqual(['ax 1'])
    expect(t.decorations()).toEqual(t.fresh())
    expect(t.apply((tr) => tr.insertText('x', 1))).toEqual(['ax 1'])
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('can highlight a node with many decorations', () => {
    const spy = vi.spyOn(console, 'error')
    onTestFinished(() => spy.mockRestore())
    const count = 150_000
    const t = setup(nodes.doc([nodes.codeBlock('js', 'a')]), ({ pos }) => {
      return Array.from({ length: count }, () => {
        return Decoration.inline(pos + 1, pos + 2, {}, { label: 'a' })
      })
    })
    expect(t.pluginState().decorations.find()).toHaveLength(count)
    expect(spy).not.toHaveBeenCalled()
  })

  it('keeps the other code blocks when the parser throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => spy.mockRestore())
    const t = setup(doc, (options) => {
      if (options.language === 'py') {
        throw new Error('test')
      }
      return parseWords(options)
    })
    expect(t.decorations().filter((d) => d.includes('node:'))).toEqual([
      '4-13 node:js',
      '26-32 node:js',
    ])
    expect(spy).toHaveBeenCalledTimes(1)
  })
})

describe('pending parsers', () => {
  const doc = nodes.doc([
    nodes.paragraph([nodes.text('ab')]),
    nodes.codeBlock('js', 'a'),
    nodes.codeBlock('py', 'b'),
  ])

  it('parses a pending code block again on each change and on refresh', () => {
    let ready = false
    const promise = Promise.resolve()
    const t = setup(doc, (options) => {
      if (options.language === 'py' && !ready) {
        return promise
      }
      return parseWords(options)
    })

    const pending = () => t.pluginState().pending
    expect(pending()).toEqual(new Map([[7, promise]]))

    // A change in another node moves the pending code block.
    expect(t.apply((tr) => tr.insertText('x', 1))).toEqual(['b'])
    expect(pending()).toEqual(new Map([[8, promise]]))

    // A change in the pending code block parses it once.
    expect(t.apply((tr) => tr.insertText('c', 9))).toEqual(['cb'])
    expect(pending()).toEqual(new Map([[8, promise]]))

    ready = true
    expect(
      t.apply((tr) => tr.setMeta('prosemirror-highlight-refresh', true)),
    ).toEqual(['cb'])
    expect(pending()).toEqual(new Map())
    expect(t.decorations()).toEqual(t.fresh())
  })

  it('forgets a pending code block that is deleted', () => {
    const promise = Promise.resolve()
    const t = setup(doc, (options) => {
      return options.language === 'py' ? promise : parseWords(options)
    })
    expect(t.apply((tr) => tr.delete(7, 10))).toEqual([])
    expect(t.pluginState().pending).toEqual(new Map())
  })
})

describe('view', () => {
  it('refreshes when one promise resolves and another rejects', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => spy.mockRestore())

    const promises = {
      js: Promise.withResolvers<void>(),
      py: Promise.withResolvers<void>(),
    }
    const settled = new Set<string>()
    const plugin = createHighlightPlugin({
      parser: (options) => {
        const language = options.language as 'js' | 'py'
        if (!settled.has(language)) {
          return promises[language].promise
        }
        return language === 'js' ? parseWords(options) : []
      },
    })
    const doc = nodes.doc([
      nodes.codeBlock('js', 'a'),
      nodes.codeBlock('py', 'b'),
    ])
    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })
    onTestFinished(() => view.destroy())

    settled.add('js')
    promises.js.resolve()
    settled.add('py')
    promises.py.reject(new Error('test'))

    await expect
      .poll(() => describeDecorations(plugin, view.state))
      .toEqual(['0-3 node:js', '1-1 widget:js', '1-2 js:a'])
    expect(spy).toHaveBeenCalledTimes(1)
  })
})

describe('random transactions', () => {
  const words = ['a', 'bb', 'ccc', 'x1', 'foo bar', ' ', 'k v w', '=', 'q(z)']
  const languages = ['js', 'py', '', 'lazy']

  const lazy = new Promise<void>(() => {})
  const parseLazy: Parser = (options) => {
    return options.language === 'lazy' ? lazy : parseWords(options)
  }

  /**
   * Returns a random number generator (mulberry32) for the seed.
   */
  function createRandom(seed: number) {
    let state = seed >>> 0
    const next = () => {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const int = (max: number) => Math.floor(next() * max)
    const pick = <T>(items: T[]): T => items[int(items.length)]
    return { next, int, pick }
  }

  type Random = ReturnType<typeof createRandom>

  function createDoc(random: Random): ProseMirrorNode {
    const block = () => {
      const text = Array.from({ length: random.int(4) }, () => {
        return random.pick(words)
      })
        .join(' ')
        .trim()
      return random.next() < 0.5
        ? nodes.codeBlock(random.pick(languages), text)
        : nodes.paragraph(text ? [nodes.text(text)] : [])
    }
    const children = Array.from({ length: 2 + random.int(5) }, () => {
      return random.next() < 0.25
        ? nodes.blockquote(Array.from({ length: 1 + random.int(3) }, block))
        : block()
    })
    return nodes.doc(children)
  }

  function findTextblocks(doc: ProseMirrorNode) {
    const result: Array<[ProseMirrorNode, number]> = []
    doc.descendants((node, pos) => {
      if (node.isTextblock) {
        result.push([node, pos])
      }
    })
    return result
  }

  function randomRange(tr: Transaction, random: Random, length: number) {
    const size = tr.doc.content.size
    const from = random.int(size)
    return { from, to: Math.min(size, from + random.int(length)) }
  }

  const operations: Array<(tr: Transaction, random: Random) => void> = [
    function insertText(tr, random) {
      const pos = 1 + random.int(tr.doc.content.size - 1)
      if (tr.doc.resolve(pos).parent.inlineContent) {
        tr.insertText(random.pick(words), pos)
      }
    },
    function deleteText(tr, random) {
      const { from, to } = randomRange(tr, random, 6)
      tr.delete(from, to + 1)
    },
    function deleteRange(tr, random) {
      const { from, to } = randomRange(tr, random, 12)
      tr.deleteRange(from, to + 1)
    },
    function split(tr, random) {
      const pos = 1 + random.int(tr.doc.content.size - 1)
      if (tr.doc.resolve(pos).parent.inlineContent) {
        tr.split(pos)
      }
    },
    function join(tr, random) {
      const [node, pos] = random.pick(findTextblocks(tr.doc))
      const end = pos + node.nodeSize
      const after = tr.doc.resolve(end).nodeAfter
      if (after?.isTextblock && node.type === after.type) {
        // eslint-disable-next-line unicorn/no-unused-builtin-method-return -- This is `Transform.join`
        tr.join(end)
      }
    },
    function setNodeMarkup(tr, random) {
      const [, pos] = random.pick(findTextblocks(tr.doc))
      if (random.next() < 0.6) {
        const language = random.pick(languages)
        tr.setNodeMarkup(pos, schema.nodes.code_block, { language })
      } else {
        tr.setNodeMarkup(pos, schema.nodes.paragraph)
      }
    },
    function setLanguage(tr, random) {
      const [node, pos] = random.pick(findTextblocks(tr.doc))
      if (node.type === schema.nodes.code_block) {
        tr.setNodeAttribute(pos, 'language', random.pick(languages))
      }
    },
    function setMark(tr, random) {
      const { from, to } = randomRange(tr, random, 20)
      if (random.next() < 0.5) {
        tr.addMark(from, to, schema.marks.strong.create())
      } else {
        tr.removeMark(from, to, schema.marks.strong)
      }
    },
    function setBlockType(tr, random) {
      const { from, to } = randomRange(tr, random, 20)
      if (random.next() < 0.5) {
        tr.setBlockType(from, to, schema.nodes.code_block, { language: 'js' })
      } else {
        tr.setBlockType(from, to, schema.nodes.paragraph)
      }
    },
    function wrap(tr, random) {
      const { from, to } = randomRange(tr, random, 20)
      const range = tr.doc.resolve(from).blockRange(tr.doc.resolve(to))
      const wrapping = range && findWrapping(range, schema.nodes.blockquote)
      if (range && wrapping) {
        tr.wrap(range, wrapping)
      }
    },
    function lift(tr, random) {
      const { from, to } = randomRange(tr, random, 10)
      const range = tr.doc.resolve(from).blockRange(tr.doc.resolve(to))
      const target = range && liftTarget(range)
      if (range && target != null) {
        tr.lift(range, target)
      }
    },
    function insertCodeBlock(tr, random) {
      const [node, pos] = random.pick(findTextblocks(tr.doc))
      const insertPos = random.next() < 0.5 ? pos : pos + node.nodeSize
      tr.insert(insertPos, nodes.codeBlock(random.pick(languages), 'new v 1'))
    },
    function moveBlock(tr, random) {
      if (tr.doc.childCount < 2) {
        return
      }
      const index = random.int(tr.doc.childCount)
      const node = tr.doc.child(index)
      let pos = 0
      for (let i = 0; i < index; i++) {
        pos += tr.doc.child(i).nodeSize
      }
      tr.delete(pos, pos + node.nodeSize)
      tr.insert(random.next() < 0.5 ? 0 : tr.doc.content.size, node)
    },
  ]

  it('has the same decorations as a new plugin after every transaction', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const random = createRandom(seed)
      const t = setup(createDoc(random), parseLazy)

      for (let step = 0; step < 20; step++) {
        const log: string[] = []
        t.apply((tr) => {
          const count = 1 + random.int(4)
          for (let i = 0; i < count; i++) {
            const operation = random.pick(operations)
            const steps = tr.steps.length
            try {
              operation(tr, random)
            } catch {
              // The random operation does not fit this document.
            }
            if (tr.steps.length > steps) {
              log.push(operation.name)
            }
          }
        })
        const message = `seed ${seed}, transaction ${step}: ${log.join(', ')}`
        expect(t.decorations(), message).toEqual(t.fresh())
      }
    }
  })
})
