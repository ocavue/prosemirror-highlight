import {
  Fragment,
  Schema,
  Slice,
  type Node as ProseMirrorNode,
} from 'prosemirror-model'
import {
  EditorState,
  TextSelection,
  type Plugin,
  type Transaction,
} from 'prosemirror-state'
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view'
import { describe, expect, it, vi } from 'vitest'

import { schema as playgroundSchema } from '../playground/schema'
import { createHighlightPlugin, type HighlightPluginState } from '../src/plugin'
import type { Parser } from '../src/types'

const schema: Schema = new Schema({
  nodes: playgroundSchema.spec.nodes.addToEnd('inline_code', {
    inline: true,
    group: 'inline',
    content: 'text*',
    code: true,
    marks: '',
    attrs: { language: { default: '' } },
    toDOM: () => ['code', 0],
  }),
  marks: playgroundSchema.spec.marks,
})

/**
 * A parser that decorates every word, so that decorations depend on the text
 * and the language, and that labels each decoration so that tests can compare
 * them.
 */
const wordParser: Parser = ({ content, language, pos, size }) => {
  const decorations = [
    Decoration.node(pos, pos + size, {}, { label: `node:${language}` }),
  ]
  for (const match of content.matchAll(/\w+/g)) {
    const from = pos + 1 + match.index
    const to = from + match[0].length
    decorations.push(
      Decoration.inline(from, to, {}, { label: `${language}:${match[0]}` }),
    )
  }
  return decorations
}

function describeDecorations(
  plugin: Plugin<HighlightPluginState>,
  state: EditorState,
): string[] {
  const decorations = plugin.getState(state)?.decorations?.find() ?? []
  return decorations
    .map((d) => `${d.from}-${d.to} ${(d.spec as { label: string }).label}`)
    .sort()
}

function setup(doc: ProseMirrorNode) {
  const parser = vi.fn(wordParser)
  const plugin = createHighlightPlugin({
    parser,
    nodeTypes: ['code_block', 'inline_code'],
  })
  let state = EditorState.create({ doc, plugins: [plugin] })

  const snapshot = (s: EditorState) => describeDecorations(plugin, s)

  /**
   * Applies the transaction and checks that the decorations are the same as
   * the ones computed from scratch for the new document.
   */
  const apply = (fn: (tr: Transaction) => void) => {
    const tr = state.tr
    fn(tr)
    state = state.apply(tr)

    const freshPlugin = createHighlightPlugin({
      parser: wordParser,
      nodeTypes: ['code_block', 'inline_code'],
    })
    const fresh = EditorState.create({ doc: state.doc, plugins: [freshPlugin] })
    expect(snapshot(state)).toEqual(describeDecorations(freshPlugin, fresh))
    return state
  }

  return { parser, plugin, apply, getState: () => state, snapshot }
}

function p(text: string): ProseMirrorNode {
  return schema.nodes.paragraph.create(null, text ? schema.text(text) : null)
}

function code(language: string, text: string): ProseMirrorNode {
  return schema.nodes.code_block.create(
    { language },
    text ? schema.text(text) : null,
  )
}

function positionOf(
  doc: ProseMirrorNode,
  predicate: (node: ProseMirrorNode) => boolean,
): number {
  let found = -1
  doc.descendants((node, pos) => {
    if (found < 0 && predicate(node)) {
      found = pos
    }
    return found < 0
  })
  expect(found).toBeGreaterThanOrEqual(0)
  return found
}

function isCode(text: string) {
  return (node: ProseMirrorNode) => {
    return node.type.name === 'code_block' && node.textContent === text
  }
}

function isParagraph(text: string) {
  return (node: ProseMirrorNode) => {
    return node.type.name === 'paragraph' && node.textContent === text
  }
}

describe('incremental highlighting', () => {
  const doc = schema.nodes.doc.create(null, [
    p('intro'),
    code('js', 'const a = 1'),
    p('middle'),
    code('py', 'print(a)'),
    p('outro'),
  ])

  it('does not rebuild the decorations when typing outside of code blocks', () => {
    const t = setup(doc)
    expect(t.parser).toHaveBeenCalledTimes(2)

    // Rebuilding the whole decoration set costs time proportional to the size
    // of the document and the number of decorations, on every keystroke.
    const create = vi.spyOn(DecorationSet, 'create')
    const tr = t.getState().tr.insertText('!', 1)
    t.getState().apply(tr)
    expect(create).not.toHaveBeenCalled()
    create.mockRestore()

    t.apply((tr) => tr.insertText('!', 1))
    t.apply((tr) => {
      return tr.insertText('!', positionOf(tr.doc, isParagraph('middle')) + 1)
    })
    // Pressing Enter in a paragraph and deleting a paragraph change the number
    // of top-level nodes, but must not parse the code blocks again either.
    t.apply((tr) => tr.split(positionOf(tr.doc, isParagraph('!middle')) + 3))
    t.apply((tr) => {
      const pos = positionOf(tr.doc, isParagraph('outro'))
      tr.delete(pos, pos + tr.doc.nodeAt(pos)!.nodeSize)
    })
    expect(t.parser).toHaveBeenCalledTimes(2)
  })

  it('parses only the code block that was edited', () => {
    const t = setup(doc)
    t.apply((tr) => {
      return tr.insertText(
        ' + b',
        positionOf(tr.doc, isCode('const a = 1')) + 12,
      )
    })
    expect(t.parser).toHaveBeenCalledTimes(3)
    expect(t.parser).toHaveBeenLastCalledWith(
      expect.objectContaining({ content: 'const a = 1 + b', language: 'js' }),
    )
  })

  it('handles deleting text and joining blocks', () => {
    const t = setup(doc)
    t.apply((tr) => {
      return tr.delete(
        positionOf(tr.doc, isCode('const a = 1')) + 1,
        positionOf(tr.doc, isCode('const a = 1')) + 7,
      )
    })
    // Join the paragraph after the first code block into it.
    t.apply((tr) => tr.join(positionOf(tr.doc, isParagraph('middle'))))
  })

  it('handles changing the language with setNodeMarkup and setNodeAttribute', () => {
    const t = setup(doc)
    t.apply((tr) => {
      return tr.setNodeMarkup(
        positionOf(tr.doc, isCode('print(a)')),
        undefined,
        {
          language: 'ruby',
        },
      )
    })
    t.apply((tr) => {
      return tr.setNodeAttribute(
        positionOf(tr.doc, isCode('const a = 1')),
        'language',
        'ts',
      )
    })
    expect(t.snapshot(t.getState())).toContain(
      `${positionOf(t.getState().doc, isCode('const a = 1')) + 1}-${positionOf(t.getState().doc, isCode('const a = 1')) + 6} ts:const`,
    )
  })

  it('handles converting between code blocks and paragraphs', () => {
    const t = setup(doc)
    t.apply((tr) => {
      const pos = positionOf(tr.doc, isCode('print(a)'))
      tr.setBlockType(pos + 1, pos + 1, schema.nodes.paragraph)
    })
    t.apply((tr) => {
      const pos = positionOf(tr.doc, isParagraph('intro'))
      tr.setBlockType(pos + 1, pos + 1, schema.nodes.code_block, {
        language: 'go',
      })
    })
  })

  it('handles deleting and moving code blocks', () => {
    const t = setup(doc)
    t.apply((tr) => {
      const pos = positionOf(tr.doc, isCode('print(a)'))
      tr.delete(pos, pos + tr.doc.nodeAt(pos)!.nodeSize)
    })
    // Move the remaining code block (the same node object) to the start.
    t.apply((tr) => {
      const pos = positionOf(tr.doc, isCode('const a = 1'))
      const node = tr.doc.nodeAt(pos)!
      tr.delete(pos, pos + node.nodeSize)
      tr.insert(0, node)
    })
  })

  it('handles pasting several code blocks and multi-step transactions', () => {
    const t = setup(doc)
    t.apply((tr) => {
      const pos = positionOf(tr.doc, isParagraph('middle'))
      tr.replace(
        pos,
        pos,
        new Slice(
          Fragment.from([
            code('rs', 'let x = 2'),
            p('between'),
            code('c', 'int y'),
          ]),
          0,
          0,
        ),
      )
    })
    t.apply((tr) => {
      tr.insertText('X', positionOf(tr.doc, isCode('let x = 2')) + 1)
      tr.insertText('Y', positionOf(tr.doc, isCode('int y')) + 1)
      tr.insertText('Z', 1)
    })
  })

  it('handles inline code nodes', () => {
    const inlineCode = schema.nodes.inline_code.create(
      { language: 'sh' },
      schema.text('ls -la'),
    )
    const t = setup(
      schema.nodes.doc.create(null, [
        schema.nodes.paragraph.create(null, [
          schema.text('run '),
          inlineCode,
          schema.text(' now'),
        ]),
        code('js', 'x'),
      ]),
    )
    t.apply((tr) => tr.insertText('please ', 1))
    t.apply((tr) => {
      return tr.insertText(
        'h',
        positionOf(tr.doc, (node) => node.type.name === 'inline_code') + 3,
      )
    })
  })
})

describe('asynchronous parsers', () => {
  it('highlights code blocks after the parser finishes loading', async () => {
    let loaded = false
    let resolveLoad!: () => void
    const loading = new Promise<void>((resolve) => {
      resolveLoad = () => {
        loaded = true
        resolve()
      }
    })
    const parser: Parser = (options) => (loaded ? wordParser(options) : loading)
    const plugin = createHighlightPlugin({ parser })

    const doc = schema.nodes.doc.create(null, [
      p('intro'),
      code('js', 'one'),
      code('js', 'two'),
    ])
    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })

    // Edit something else while the parser is loading.
    view.dispatch(
      view.state.tr
        .setSelection(TextSelection.create(view.state.doc, 1))
        .insertText('x'),
    )
    expect(plugin.getState(view.state)?.decorations?.find() ?? []).toEqual([])

    resolveLoad()
    await expect
      .poll(
        () => (plugin.getState(view.state)?.decorations?.find() ?? []).length,
      )
      .toBe(4)
    view.destroy()
  })
})
