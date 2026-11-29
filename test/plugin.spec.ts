import { formatHTML } from 'diffable-html-snapshot'
import { Schema, type Node as ProseMirrorNode } from 'prosemirror-model'
import { EditorState, type Transaction } from 'prosemirror-state'
import { Decoration, EditorView } from 'prosemirror-view'
import { describe, expect, it } from 'vitest'

import { schema } from '../playground/schema'
import { withLineNumbers } from '../src/line-number'
import { createHighlightPlugin } from '../src/plugin'
import type { Parser } from '../src/types'

import { setupNodes } from './helpers'

const inlineSchema: Schema = new Schema({
  nodes: schema.spec.nodes.addToEnd('inline_code', {
    inline: true,
    group: 'inline',
    content: 'text*',
    code: true,
    marks: '',
    attrs: {
      language: { default: '' },
    },
    toDOM(node) {
      return ['code', { 'data-language': node.attrs.language as string }, 0]
    },
  }),
  marks: schema.spec.marks,
})

describe('createHighlightPlugin', () => {
  const nodes = setupNodes(schema)

  const doc = nodes.doc([
    nodes.codeBlock('typescript', 'console.log(123+"456");'),
    nodes.codeBlock('python', 'print("1+1","=",2)'),
  ])

  it('can highlight code blocks with lowlight', async () => {
    const { createParser } = await import('../src/lowlight')
    const { common, createLowlight } = await import('lowlight')

    const lowlight = createLowlight(common)
    const parser = createParser(lowlight)
    const plugin = createHighlightPlugin({ parser })

    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })

    const html = formatHTML(view.dom.outerHTML)
    expect(html).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre data-language="typescript">
          <code>
            <span class="hljs-variable language_">
              console
            </span>
            .
            <span class="hljs-title function_">
              log
            </span>
            (
            <span class="hljs-number">
              123
            </span>
            +
            <span class="hljs-string">
              "456"
            </span>
            );
          </code>
        </pre>
        <pre data-language="python">
          <code>
            <span class="hljs-built_in">
              print
            </span>
            (
            <span class="hljs-string">
              "1+1"
            </span>
            ,
            <span class="hljs-string">
              "="
            </span>
            ,
            <span class="hljs-number">
              2
            </span>
            )
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight code blocks with refractor', async () => {
    const { createParser } = await import('../src/refractor')
    const { refractor } = await import('refractor/all')

    const parser = createParser(refractor)
    const plugin = createHighlightPlugin({ parser })

    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })

    const html = formatHTML(view.dom.outerHTML)
    expect(html).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre data-language="typescript">
          <code>
            <span class="token builtin">
              console
            </span>
            <span class="token punctuation">
              .
            </span>
            <span class="token function">
              log
            </span>
            <span class="token punctuation">
              (
            </span>
            <span class="token number">
              123
            </span>
            <span class="token operator">
              +
            </span>
            <span class="token string">
              "456"
            </span>
            <span class="token punctuation">
              )
            </span>
            <span class="token punctuation">
              ;
            </span>
          </code>
        </pre>
        <pre data-language="python">
          <code>
            <span class="token keyword">
              print
            </span>
            <span class="token punctuation">
              (
            </span>
            <span class="token string">
              "1+1"
            </span>
            <span class="token punctuation">
              ,
            </span>
            <span class="token string">
              "="
            </span>
            <span class="token punctuation">
              ,
            </span>
            <span class="token number">
              2
            </span>
            <span class="token punctuation">
              )
            </span>
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight code blocks with sugar-high', async () => {
    const { createParser } = await import('../src/sugar-high')

    const parser = createParser()
    const plugin = createHighlightPlugin({ parser })

    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })

    const html = formatHTML(view.dom.outerHTML)
    expect(html).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre data-language="typescript">
          <code>
            <span
              class="sh__token--identifier"
              style="color: var(--sh-identifier);"
            >
              console
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              .
            </span>
            <span
              class="sh__token--property"
              style="color: var(--sh-property);"
            >
              log
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              (
            </span>
            <span
              class="sh__token--class"
              style="color: var(--sh-class);"
            >
              123
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              +
            </span>
            <span
              class="sh__token--string"
              style="color: var(--sh-string);"
            >
              "
            </span>
            <span
              class="sh__token--string"
              style="color: var(--sh-string);"
            >
              456
            </span>
            <span
              class="sh__token--string"
              style="color: var(--sh-string);"
            >
              "
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              )
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              ;
            </span>
          </code>
        </pre>
        <pre data-language="python">
          <code>
            <span
              class="sh__token--identifier"
              style="color: var(--sh-identifier);"
            >
              print
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              (
            </span>
            <span
              class="sh__token--string"
              style="color: var(--sh-string);"
            >
              "1+1"
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              ,
            </span>
            <span
              class="sh__token--string"
              style="color: var(--sh-string);"
            >
              "="
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              ,
            </span>
            <span
              class="sh__token--class"
              style="color: var(--sh-class);"
            >
              2
            </span>
            <span
              class="sh__token--sign"
              style="color: var(--sh-sign);"
            >
              )
            </span>
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight code blocks with lezer', async () => {
    const { lezerPlugin } = await import('../playground/lezer')
    const state = EditorState.create({ doc, plugins: [lezerPlugin] })
    const view = new EditorView(document.createElement('div'), { state })

    const html = formatHTML(view.dom.outerHTML)
    expect(html).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre data-language="typescript">
          <code>
            <span class="tok-variableName">
              console
            </span>
            <span class="tok-operator">
              .
            </span>
            <span class="tok-propertyName">
              log
            </span>
            <span class="tok-punctuation">
              (
            </span>
            <span class="tok-number">
              123
            </span>
            <span class="tok-operator">
              +
            </span>
            <span class="tok-string">
              "456"
            </span>
            <span class="tok-punctuation">
              )
            </span>
            <span class="tok-punctuation">
              ;
            </span>
          </code>
        </pre>
        <pre data-language="python">
          <code>
            print("1+1","=",2)
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight code blocks with shiki', async () => {
    const { createParser } = await import('../src/shiki')
    const { createHighlighter } = await import('shiki')

    const highlighter = await createHighlighter({
      themes: ['github-dark'],
      langs: ['typescript', 'python'],
    })

    const parser = createParser(highlighter, {
      theme: 'github-dark',
      defaultColor: false,
    })
    const plugin = createHighlightPlugin({ parser })

    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })

    const html = formatHTML(view.dom.outerHTML)
    expect(html).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre
          data-language="typescript"
          style="--prosemirror-highlight: #e1e4e8; --prosemirror-highlight-bg: #24292e;"
        >
          <code>
            <span
              class="shiki"
              style="color: rgb(225, 228, 232);"
            >
              console.
            </span>
            <span
              class="shiki"
              style="color: rgb(179, 146, 240);"
            >
              log
            </span>
            <span
              class="shiki"
              style="color: rgb(225, 228, 232);"
            >
              (
            </span>
            <span
              class="shiki"
              style="color: rgb(121, 184, 255);"
            >
              123
            </span>
            <span
              class="shiki"
              style="color: rgb(249, 117, 131);"
            >
              +
            </span>
            <span
              class="shiki"
              style="color: rgb(158, 203, 255);"
            >
              "456"
            </span>
            <span
              class="shiki"
              style="color: rgb(225, 228, 232);"
            >
              );
            </span>
          </code>
        </pre>
        <pre
          data-language="python"
          style="--prosemirror-highlight: #e1e4e8; --prosemirror-highlight-bg: #24292e;"
        >
          <code>
            <span
              class="shiki"
              style="color: rgb(121, 184, 255);"
            >
              print
            </span>
            <span
              class="shiki"
              style="color: rgb(225, 228, 232);"
            >
              (
            </span>
            <span
              class="shiki"
              style="color: rgb(158, 203, 255);"
            >
              "1+1"
            </span>
            <span
              class="shiki"
              style="color: rgb(225, 228, 232);"
            >
              ,
            </span>
            <span
              class="shiki"
              style="color: rgb(158, 203, 255);"
            >
              "="
            </span>
            <span
              class="shiki"
              style="color: rgb(225, 228, 232);"
            >
              ,
            </span>
            <span
              class="shiki"
              style="color: rgb(121, 184, 255);"
            >
              2
            </span>
            <span
              class="shiki"
              style="color: rgb(225, 228, 232);"
            >
              )
            </span>
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight code blocks with shiki and multiple themes', async () => {
    const { createParser } = await import('../src/shiki')
    const { createHighlighter } = await import('shiki')

    const highlighter = await createHighlighter({
      themes: ['github-light', 'github-dark', 'github-dark-dimmed'],
      langs: ['typescript', 'python'],
    })

    const parser = createParser(highlighter, {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
        dim: 'github-dark-dimmed',
      },
      defaultColor: false,
      cssVariablePrefix: '--custom-prefix-',
    })
    const plugin = createHighlightPlugin({ parser })

    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })

    const html = formatHTML(view.dom.outerHTML)
    expect(html).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre
          data-language="typescript"
          style="--custom-prefix-light: #24292e; --custom-prefix-dark: #e1e4e8; --custom-prefix-dim: #adbac7; --custom-prefix-light-bg: #fff; --custom-prefix-dark-bg: #24292e; --custom-prefix-dim-bg: #22272e;"
        >
          <code>
            <span
              class="shiki"
              style="--custom-prefix-light: #24292E; --custom-prefix-dark: #E1E4E8; --custom-prefix-dim: #ADBAC7;"
            >
              console.
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #6F42C1; --custom-prefix-dark: #B392F0; --custom-prefix-dim: #DCBDFB;"
            >
              log
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #24292E; --custom-prefix-dark: #E1E4E8; --custom-prefix-dim: #ADBAC7;"
            >
              (
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #005CC5; --custom-prefix-dark: #79B8FF; --custom-prefix-dim: #6CB6FF;"
            >
              123
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #D73A49; --custom-prefix-dark: #F97583; --custom-prefix-dim: #F47067;"
            >
              +
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #032F62; --custom-prefix-dark: #9ECBFF; --custom-prefix-dim: #96D0FF;"
            >
              "456"
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #24292E; --custom-prefix-dark: #E1E4E8; --custom-prefix-dim: #ADBAC7;"
            >
              );
            </span>
          </code>
        </pre>
        <pre
          data-language="python"
          style="--custom-prefix-light: #24292e; --custom-prefix-dark: #e1e4e8; --custom-prefix-dim: #adbac7; --custom-prefix-light-bg: #fff; --custom-prefix-dark-bg: #24292e; --custom-prefix-dim-bg: #22272e;"
        >
          <code>
            <span
              class="shiki"
              style="--custom-prefix-light: #005CC5; --custom-prefix-dark: #79B8FF; --custom-prefix-dim: #6CB6FF;"
            >
              print
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #24292E; --custom-prefix-dark: #E1E4E8; --custom-prefix-dim: #ADBAC7;"
            >
              (
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #032F62; --custom-prefix-dark: #9ECBFF; --custom-prefix-dim: #96D0FF;"
            >
              "1+1"
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #24292E; --custom-prefix-dark: #E1E4E8; --custom-prefix-dim: #ADBAC7;"
            >
              ,
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #032F62; --custom-prefix-dark: #9ECBFF; --custom-prefix-dim: #96D0FF;"
            >
              "="
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #24292E; --custom-prefix-dark: #E1E4E8; --custom-prefix-dim: #ADBAC7;"
            >
              ,
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #005CC5; --custom-prefix-dark: #79B8FF; --custom-prefix-dim: #6CB6FF;"
            >
              2
            </span>
            <span
              class="shiki"
              style="--custom-prefix-light: #24292E; --custom-prefix-dark: #E1E4E8; --custom-prefix-dim: #ADBAC7;"
            >
              )
            </span>
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight inline nodes with inline content', async () => {
    const { createParser } = await import('../src/lowlight')
    const { common, createLowlight } = await import('lowlight')

    const inlineNodes = setupNodes(inlineSchema)
    const inlineDoc = inlineNodes.doc([
      inlineNodes.paragraph([
        inlineNodes.text('before '),
        inlineSchema.nodes.inline_code.createChecked(
          { language: 'javascript' },
          inlineSchema.text('1 + "a"'),
        ),
        inlineNodes.text(' after'),
      ]),
    ])

    const lowlight = createLowlight(common)
    const parser = createParser(lowlight)
    const plugin = createHighlightPlugin({
      parser,
      nodeTypes: ['inline_code'],
    })

    const state = EditorState.create({ doc: inlineDoc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })

    const html = formatHTML(view.dom.outerHTML)
    expect(html).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <p>
          before
          <code data-language="javascript">
            <span class="hljs-number">
              1
            </span>
            +
            <span class="hljs-string">
              "a"
            </span>
          </code>
          after
        </p>
      </div>
      "
    `)
  })
})

const wordParser: Parser = ({ content, language, pos, size }) => {
  const decorations = [
    Decoration.node(pos, pos + size, { class: `lang-${language ?? ''}` }),
  ]
  for (const match of content.matchAll(/\w+/g)) {
    const from = pos + 1 + match.index
    decorations.push(
      Decoration.inline(from, from + match[0].length, {
        class: `${language ?? ''}-${match[0]}`,
      }),
    )
  }
  return decorations
}

const wordPlugin = createHighlightPlugin({
  parser: withLineNumbers(wordParser),
})
const randomNodes = setupNodes(schema)

function describeDecorations(state: EditorState): string[] {
  const set = wordPlugin.getState(state)!.decorations
  return set
    .find()
    .map((d) => {
      const spec = d as unknown as { type: { attrs?: { class: string } } }
      return `${d.from}-${d.to} ${spec.type.attrs?.class ?? 'widget'}`
    })
    .sort()
}

function createRandom(seed: number) {
  let value = seed
  return (max: number) => {
    value = (value * 1664525 + 1013904223) % 4294967296
    return Math.floor((value / 4294967296) * max)
  }
}

const WORDS = ['let a', 'b = 1', '\n', 'x', ' ', 'foo(bar)\nbaz']
const LANGUAGES = ['js', 'py', '']

function randomBlock(random: (max: number) => number): ProseMirrorNode {
  const text = WORDS[random(WORDS.length)]
  return random(2) === 0
    ? randomNodes.codeBlock(LANGUAGES[random(LANGUAGES.length)], text)
    : randomNodes.paragraph(text.includes('\n') ? [] : [randomNodes.text(text)])
}

function blockPositions(doc: ProseMirrorNode): number[] {
  const positions: number[] = []
  doc.descendants((node, pos) => {
    if (node.isTextblock) positions.push(pos)
  })
  return positions
}

function randomStep(tr: Transaction, random: (max: number) => number): void {
  const doc = tr.doc
  const positions = blockPositions(doc)
  const pos = positions[random(positions.length)]
  const node = doc.nodeAt(pos)!
  const inside = pos + 1 + random(node.content.size + 1)
  try {
    switch (random(11)) {
      case 0:
      case 1:
        tr.insertText(
          WORDS[random(WORDS.length)].replace(
            '\n',
            node.type.spec.code ? '\n' : ' ',
          ),
          inside,
        )
        break
      case 2: {
        const to = pos + 1 + random(node.content.size + 1)
        tr.delete(Math.min(inside, to), Math.max(inside, to))
        break
      }
      case 3:
        tr.split(inside)
        break
      case 4:
        if (pos > 0) tr.join(pos)
        break
      case 5:
        tr.setBlockType(
          pos,
          pos + node.nodeSize,
          random(2) === 0 ? schema.nodes.code_block : schema.nodes.paragraph,
          { language: LANGUAGES[random(3)] },
        )
        break
      case 6:
        if (node.type === schema.nodes.code_block)
          tr.setNodeAttribute(pos, 'language', LANGUAGES[random(3)])
        break
      case 7: {
        const $from = doc.resolve(pos + 1)
        const other = positions[random(positions.length)]
        const range = $from.blockRange(doc.resolve(Math.max(pos, other) + 1))
        if (range) tr.wrap(range, [{ type: schema.nodes.blockquote }])
        break
      }
      case 8: {
        const range = doc.resolve(pos + 1).blockRange()
        if (range && range.depth > 0) tr.lift(range, range.depth - 1)
        break
      }
      case 9:
        // Insert the same node object before itself, or a new block.
        tr.insert(
          doc.resolve(pos).depth === 0 ? pos : 0,
          random(2) === 0 ? node : randomBlock(random),
        )
        break
      case 10: {
        // Move a top-level block: delete it, then insert the same node object.
        const index = random(doc.childCount)
        let from = 0
        for (let i = 0; i < index; i++) from += doc.child(i).nodeSize
        const child = doc.child(index)
        if (doc.childCount > 1) {
          tr.delete(from, from + child.nodeSize)
          tr.insert(random(2) === 0 ? 0 : tr.doc.content.size, child)
        }
        break
      }
    }
  } catch {
    // An invalid random step is skipped.
  }
}

describe('incremental highlight', () => {
  it('matches a full highlight after random transactions', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const random = createRandom(seed)
      const doc = randomNodes.doc(
        Array.from({ length: 1 + random(6) }, () => randomBlock(random)),
      )
      let state = EditorState.create({ doc, plugins: [wordPlugin] })
      for (let round = 0; round < 40; round++) {
        const tr = state.tr
        const steps = 1 + random(3)
        for (let i = 0; i < steps; i++) randomStep(tr, random)
        state = state.apply(tr)
        const fresh = EditorState.create({
          doc: state.doc,
          plugins: [wordPlugin],
        })
        expect(
          describeDecorations(state),
          `seed ${seed} round ${round}`,
        ).toEqual(describeDecorations(fresh))
      }
    }
  })
})
