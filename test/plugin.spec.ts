import { formatHTML } from 'diffable-html-snapshot'
import { Schema, type Node as ProseMirrorNode } from 'prosemirror-model'
import { EditorState } from 'prosemirror-state'
import { Decoration, EditorView } from 'prosemirror-view'
import { describe, expect, it, vi } from 'vitest'

import { schema } from '../playground/schema'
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

describe('document changes', () => {
  const nodes = setupNodes(schema)

  function setup(doc: ProseMirrorNode) {
    const parser = vi.fn<Parser>(({ content, language, pos, size }) => {
      const decorations = [
        Decoration.node(pos, pos + size, { class: `highlighted-${language}` }),
      ]
      for (const match of content.matchAll(/\d+/g)) {
        const from = pos + 1 + match.index
        const to = from + match[0].length
        decorations.push(Decoration.inline(from, to, { class: 'number' }))
      }
      return decorations
    })
    const plugin = createHighlightPlugin({ parser })
    const state = EditorState.create({ doc, plugins: [plugin] })
    const view = new EditorView(document.createElement('div'), { state })
    parser.mockClear()
    const parsed = () => parser.mock.calls.map(([options]) => options.content)
    const html = () => formatHTML(view.dom.innerHTML)
    return { view, parsed, html }
  }

  it('parses only the code block that changed', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('py', 'b 2')]),
    )

    view.dispatch(view.state.tr.insertText('3 ', 1))

    expect(parsed()).toEqual(['3 a 1'])
    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          <span class="number">
            3
          </span>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      <pre
        class="highlighted-py"
        data-language="py"
      >
        <code>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('keeps the highlights when a paragraph changes', () => {
    const { view, parsed, html } = setup(
      nodes.doc([
        nodes.paragraph([nodes.text('p 0')]),
        nodes.codeBlock('js', 'a 1'),
      ]),
    )

    view.dispatch(view.state.tr.insertText('new ', 1))

    expect(parsed()).toEqual([])
    expect(html()).toMatchInlineSnapshot(`
      "
      <p>
        new p 0
      </p>
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('keeps the highlights when the block before is deleted', () => {
    const { view, html } = setup(
      nodes.doc([
        nodes.paragraph([nodes.text('p 0')]),
        nodes.codeBlock('js', 'a 1'),
      ]),
    )

    view.dispatch(view.state.tr.delete(0, 5))

    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can split a code block', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.codeBlock('js', '12')]),
    )

    view.dispatch(view.state.tr.split(2))

    expect(parsed()).toEqual(['1', '2'])
    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          <span class="number">
            1
          </span>
        </code>
      </pre>
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can join two code blocks', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.codeBlock('js', '1'), nodes.codeBlock('py', '2')]),
    )

    view.dispatch(view.state.tr.join(3))

    expect(parsed()).toEqual(['12'])
    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          <span class="number">
            12
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can change the language of a code block', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('js', 'b 2')]),
    )

    view.dispatch(view.state.tr.setNodeAttribute(0, 'language', 'py'))

    expect(parsed()).toEqual(['a 1'])
    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-py"
        data-language="py"
      >
        <code>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can turn a code block into a paragraph', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('js', 'b 2')]),
    )

    view.dispatch(view.state.tr.setBlockType(1, 1, schema.nodes.paragraph))

    expect(parsed()).toEqual([])
    expect(html()).toMatchInlineSnapshot(`
      "
      <p>
        a 1
      </p>
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can turn a paragraph into a code block', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.paragraph([nodes.text('a 1')])]),
    )

    view.dispatch(
      view.state.tr.setBlockType(1, 1, schema.nodes.code_block, {
        language: 'js',
      }),
    )

    expect(parsed()).toEqual(['a 1'])
    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can wrap code blocks in a blockquote', () => {
    const { view, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('py', 'b 2')]),
    )

    const range = view.state.doc
      .resolve(1)
      .blockRange(view.state.doc.resolve(6))
    view.dispatch(
      view.state.tr.wrap(range!, [{ type: schema.nodes.blockquote }]),
    )

    expect(html()).toMatchInlineSnapshot(`
      "
      <blockquote>
        <pre
          class="highlighted-js"
          data-language="js"
        >
          <code>
            a
            <span class="number">
              1
            </span>
          </code>
        </pre>
        <pre
          class="highlighted-py"
          data-language="py"
        >
          <code>
            b
            <span class="number">
              2
            </span>
          </code>
        </pre>
      </blockquote>
      "
    `)
  })

  it('can lift code blocks out of a blockquote', () => {
    const { view, html } = setup(
      nodes.doc([
        schema.nodes.blockquote.createChecked({}, [
          nodes.codeBlock('js', 'a 1'),
          nodes.codeBlock('py', 'b 2'),
        ]),
      ]),
    )

    const range = view.state.doc
      .resolve(2)
      .blockRange(view.state.doc.resolve(7))
    view.dispatch(view.state.tr.lift(range!, 0))

    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      <pre
        class="highlighted-py"
        data-language="py"
      >
        <code>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can wrap a code block and delete text in one transaction', () => {
    const { view, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('py', 'b 2')]),
    )

    const range = view.state.doc.resolve(1).blockRange()
    const tr = view.state.tr.wrap(range!, [{ type: schema.nodes.blockquote }])
    view.dispatch(tr.delete(2, 4))

    expect(html()).toMatchInlineSnapshot(`
      "
      <blockquote>
        <pre
          class="highlighted-js"
          data-language="js"
        >
          <code>
            <span class="number">
              1
            </span>
          </code>
        </pre>
      </blockquote>
      <pre
        class="highlighted-py"
        data-language="py"
      >
        <code>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can move a code block', () => {
    const { view, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('py', 'b 2')]),
    )

    const first = view.state.doc.child(0)
    const tr = view.state.tr.delete(0, first.nodeSize)
    view.dispatch(tr.insert(tr.doc.content.size, first))

    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-py"
        data-language="py"
      >
        <code>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can apply two steps inside a blockquote', () => {
    const { view, html } = setup(
      nodes.doc([
        nodes.paragraph([nodes.text('ab')]),
        schema.nodes.blockquote.createChecked({}, [
          nodes.paragraph([nodes.text('cd')]),
          nodes.paragraph([nodes.text('ef')]),
          nodes.codeBlock('js', 'a 1'),
        ]),
      ]),
    )

    view.dispatch(view.state.tr.insertText('Q', 6).deleteRange(6, 11))

    expect(html()).toMatchInlineSnapshot(`
      "
      <p>
        ab
      </p>
      <blockquote>
        <p>
          ef
        </p>
        <pre
          class="highlighted-js"
          data-language="js"
        >
          <code>
            a
            <span class="number">
              1
            </span>
          </code>
        </pre>
      </blockquote>
      "
    `)
  })

  it('can edit two code blocks in reverse order', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('py', 'b 2')]),
    )

    view.dispatch(view.state.tr.insertText('3 ', 6).insertText('4 ', 1))

    expect(parsed()).toEqual(['4 a 1', '3 b 2'])
    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          <span class="number">
            4
          </span>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      <pre
        class="highlighted-py"
        data-language="py"
      >
        <code>
          <span class="number">
            3
          </span>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can edit a code block and insert a block before it', () => {
    const { view, parsed, html } = setup(
      nodes.doc([nodes.codeBlock('js', 'a 1'), nodes.codeBlock('py', 'b 2')]),
    )

    const tr = view.state.tr.insertText('3 ', 6)
    view.dispatch(tr.insert(0, nodes.paragraph([nodes.text('p 0')])))

    expect(parsed()).toEqual(['3 b 2'])
    expect(html()).toMatchInlineSnapshot(`
      "
      <p>
        p 0
      </p>
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          a
          <span class="number">
            1
          </span>
        </code>
      </pre>
      <pre
        class="highlighted-py"
        data-language="py"
      >
        <code>
          <span class="number">
            3
          </span>
          b
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can split a code block and insert a paragraph in between', () => {
    const { view, html } = setup(nodes.doc([nodes.codeBlock('js', '12')]))

    const tr = view.state.tr.split(2)
    view.dispatch(tr.insert(3, nodes.paragraph([nodes.text('p 0')])))

    expect(html()).toMatchInlineSnapshot(`
      "
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          <span class="number">
            1
          </span>
        </code>
      </pre>
      <p>
        p 0
      </p>
      <pre
        class="highlighted-js"
        data-language="js"
      >
        <code>
          <span class="number">
            2
          </span>
        </code>
      </pre>
      "
    `)
  })

  it('can wrap code blocks with widgets and insert text', () => {
    const parser: Parser = ({ pos, size }) => [
      Decoration.node(pos, pos + size, { class: 'highlighted' }),
      Decoration.widget(pos + 1, () => document.createElement('i')),
    ]
    const doc = nodes.doc([
      nodes.paragraph([nodes.text('p 0')]),
      nodes.codeBlock('js', ''),
      nodes.codeBlock('py', 'b 2'),
    ])
    const state = EditorState.create({
      doc,
      plugins: [createHighlightPlugin({ parser })],
    })
    const view = new EditorView(document.createElement('div'), { state })

    const range = view.state.doc
      .resolve(1)
      .blockRange(view.state.doc.resolve(8))
    const tr = view.state.tr.wrap(range!, [{ type: schema.nodes.blockquote }])
    view.dispatch(tr.insertText('a 1', 7))

    expect(formatHTML(view.dom.innerHTML)).toMatchInlineSnapshot(`
      "
      <blockquote>
        <p>
          p 0
        </p>
        <pre
          class="highlighted"
          data-language="js"
        >
          <code>
            <i
              class="ProseMirror-widget"
              contenteditable="false"
            >
            </i>
            a 1
          </code>
        </pre>
        <pre
          class="highlighted"
          data-language="py"
        >
          <code>
            <i
              class="ProseMirror-widget"
              contenteditable="false"
            >
            </i>
            b 2
          </code>
        </pre>
      </blockquote>
      "
    `)
  })

  it('parses every code block when a transaction has many steps', () => {
    const { view, parsed } = setup(
      nodes.doc([nodes.codeBlock('js', 'a'), nodes.codeBlock('py', 'b')]),
    )

    const tr = view.state.tr
    for (let i = 0; i < 101; i++) {
      tr.insertText('1', 1)
    }
    view.dispatch(tr)

    expect(parsed()).toEqual(['1'.repeat(101) + 'a', 'b'])
  })

  it('parses a pending code block again when another block changes', () => {
    let ready = false
    const loading = new Promise<void>(() => {})
    const parser: Parser = ({ pos, size }) => {
      return ready
        ? [Decoration.node(pos, pos + size, { class: 'highlighted' })]
        : loading
    }
    const doc = nodes.doc([
      nodes.paragraph([nodes.text('p 0')]),
      nodes.codeBlock('js', 'a 1'),
    ])
    const state = EditorState.create({
      doc,
      plugins: [createHighlightPlugin({ parser })],
    })
    const view = new EditorView(document.createElement('div'), { state })

    ready = true
    view.dispatch(view.state.tr.insertText('new ', 1))

    expect(formatHTML(view.dom.innerHTML)).toMatchInlineSnapshot(`
      "
      <p>
        new p 0
      </p>
      <pre
        class="highlighted"
        data-language="js"
      >
        <code>
          a 1
        </code>
      </pre>
      "
    `)
  })

  it('refreshes once when a parser promise resolves', async () => {
    let ready = false
    let resolveLoading: () => void = () => {}
    const loading = new Promise<void>((resolve) => {
      resolveLoading = resolve
    })
    const parser: Parser = () => (ready ? [] : loading)
    const doc = nodes.doc([nodes.codeBlock('js', 'a 1')])
    const state = EditorState.create({
      doc,
      plugins: [createHighlightPlugin({ parser })],
    })
    const view = new EditorView(document.createElement('div'), { state })
    const dispatch = vi.spyOn(view, 'dispatch')

    view.dispatch(view.state.tr.insertText('b', 1))
    view.dispatch(view.state.tr.insertText('c', 1))
    ready = true
    resolveLoading()
    await new Promise<void>((resolve) => setTimeout(resolve, 0))

    expect(dispatch).toHaveBeenCalledTimes(3)
  })
})
