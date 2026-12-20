import * as highlights from '@pierre/highlights'
import { createHighlighter } from '@pierre/highlights/core'
import python from '@pierre/highlights/langs/python'
import typescript from '@pierre/highlights/langs/typescript'
import { pierreDark, pierreLight } from '@pierre/highlights/themes'
import { formatHTML } from 'diffable-html-snapshot'
import { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { describe, expect, it } from 'vitest'

import { schema } from '../playground/schema'
import { createParser, type Parser } from '../src/pierre-highlights'
import { createHighlightPlugin } from '../src/plugin'

import { setupNodes } from './helpers'

describe('pierre-highlights', () => {
  const nodes = setupNodes(schema)

  const render = (parser: Parser, language: string, code: string) => {
    const doc = nodes.doc([nodes.codeBlock(language, code)])
    const plugin = createHighlightPlugin({ parser })
    const state = EditorState.create({ doc, plugins: [plugin] })
    return new EditorView(document.createElement('div'), { state }).dom
  }

  const getTokens = (dom: HTMLElement) => {
    return Array.from(
      dom.querySelectorAll<HTMLElement>('.pierre-highlights'),
      (element) => element.textContent,
    )
  }

  it('can highlight code blocks with a configured highlighter', async () => {
    const highlighter = await createHighlighter({
      themes: [pierreDark],
      langs: [typescript, python],
    })
    const parser = createParser(highlighter, { theme: 'pierre-dark' })

    const ts = render(parser, 'typescript', 'console.log(123+"456");')
    expect(formatHTML(ts.outerHTML)).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre
          data-language="typescript"
          style="--prosemirror-highlight: #fafafa; --prosemirror-highlight-bg: #0a0a0a;"
        >
          <code>
            <span
              class="pierre-highlights"
              style="color: rgb(255, 163, 89);"
            >
              console
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              .
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(157, 106, 251);"
            >
              log
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              (
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(104, 205, 242);"
            >
              123
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(8, 192, 239);"
            >
              +
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(94, 204, 113);"
            >
              "456"
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              )
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              ;
            </span>
          </code>
        </pre>
      </div>
      "
    `)

    const py = render(parser, 'python', 'print("1+1","=",2)')
    expect(formatHTML(py.outerHTML)).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre
          data-language="python"
          style="--prosemirror-highlight: #fafafa; --prosemirror-highlight-bg: #0a0a0a;"
        >
          <code>
            <span
              class="pierre-highlights"
              style="color: rgb(157, 106, 251);"
            >
              print
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              (
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(94, 204, 113);"
            >
              "1+1"
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              ,
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(94, 204, 113);"
            >
              "="
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              ,
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(104, 205, 242);"
            >
              2
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(99, 99, 99);"
            >
              )
            </span>
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight code blocks with multiple themes', async () => {
    const highlighter = await createHighlighter({
      themes: [pierreLight, pierreDark],
      langs: [typescript],
    })
    const parser = createParser(highlighter, {
      themes: { light: 'pierre-light', dark: 'pierre-dark' },
      defaultColor: false,
      cssVariablePrefix: '--custom-prefix-',
    })

    const dom = render(parser, 'typescript', 'let a = 1')
    expect(formatHTML(dom.outerHTML)).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre
          data-language="typescript"
          style="--custom-prefix-dark: #fafafa; --custom-prefix-light: #0a0a0a; --custom-prefix-dark-bg: #0a0a0a; --custom-prefix-light-bg: #ffffff;"
        >
          <code>
            <span
              class="pierre-highlights"
              style="--custom-prefix-dark: #ff678d; --custom-prefix-light: #d32a61;"
            >
              let
            </span>
            <span
              class="pierre-highlights"
              style="--custom-prefix-dark: #ffa359; --custom-prefix-light: #d47628;"
            >
              a
            </span>
            <span
              class="pierre-highlights"
              style="--custom-prefix-dark: #08c0ef; --custom-prefix-light: #08c0ef;"
            >
              =
            </span>
            <span
              class="pierre-highlights"
              style="--custom-prefix-dark: #68cdf2; --custom-prefix-light: #1ca1c7;"
            >
              1
            </span>
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can apply font styles with the shared highlighter', () => {
    const parser = createParser(highlights, { theme: pierreDark })
    const dom = render(parser, 'markdown', '***a*** ~~b~~')
    expect(formatHTML(dom.outerHTML)).toMatchInlineSnapshot(`
      "
      <div
        class="ProseMirror"
        contenteditable="true"
        translate="no"
      >
        <pre
          data-language="markdown"
          style="--prosemirror-highlight: #fafafa; --prosemirror-highlight-bg: #0a0a0a;"
        >
          <code>
            <span
              class="pierre-highlights"
              style="color: rgb(250, 250, 250); font-style: italic; font-weight: bold;"
            >
              ***a***
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(250, 250, 250);"
            >
            </span>
            <span
              class="pierre-highlights"
              style="color: rgb(115, 115, 115); text-decoration: line-through;"
            >
              ~~b~~
            </span>
          </code>
        </pre>
      </div>
      "
    `)
  })

  it('can highlight code blocks without a language', () => {
    const parser = createParser(highlights, { theme: pierreDark })
    const dom = render(parser, '', 'let a = 1')
    expect(getTokens(dom)).toEqual(['let a = 1'])
  })

  it('can align tokens after CRLF line breaks and astral characters', () => {
    const parser = createParser(highlights, { theme: pierreDark })
    const dom = render(parser, 'typescript', '"😀"\r\nlet\n\n1')
    expect(getTokens(dom)).toEqual(['"😀"', 'let', '1'])
  })

  it('can align tokens after ANSI escape sequences', () => {
    const parser = createParser(highlights, { theme: pierreDark })
    const dom = render(parser, 'ansi', '\u{1B}[31mred\u{1B}[0m plain')
    expect(getTokens(dom)).toEqual(['red', ' plain'])
  })
})
