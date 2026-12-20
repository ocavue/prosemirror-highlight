import type {
  CodeToTokensBaseOptions,
  Highlighter,
  Theme,
  ThemedToken,
  ThemeFamily,
  ThemeOptions,
} from '@pierre/highlights/core'
import { Decoration } from 'prosemirror-view'

import type { Parser } from './types'

export type { Parser }

export function createParser<
  Language extends string = string,
  HighlightTheme = Theme | ThemeFamily,
>(
  highlighter: Pick<Highlighter<HighlightTheme, Language>, 'codeToTokens'>,
  options: Omit<CodeToTokensBaseOptions<Language>, 'lang'> &
    ThemeOptions<HighlightTheme>,
): Parser {
  return function parser({ content, language, pos, size }) {
    const decorations: Decoration[] = []

    const { tokens, fg, bg, rootStyle } = highlighter.codeToTokens(content, {
      ...options,
      lang: (language || 'plain') as Language,
    })

    const style =
      rootStyle ||
      (fg && bg
        ? `--prosemirror-highlight:${fg};--prosemirror-highlight-bg:${bg}`
        : '')

    if (style) {
      decorations.push(Decoration.node(pos, pos + size, { style }))
    }

    for (const token of tokens.flat()) {
      const from = pos + 1 + token.offset
      const to = from + token.content.length
      decorations.push(
        Decoration.inline(from, to, {
          style: getTokenStyle(token),
          class: 'pierre-highlights',
        }),
      )
    }

    return decorations
  }
}

function getTokenStyle(token: ThemedToken): string {
  return Object.entries(token.htmlStyle ?? getSingleThemeStyle(token))
    .map(([key, value]) => `${key}:${value}`)
    .join(';')
}

function getSingleThemeStyle({
  color,
  bgColor,
  fontStyle = 0,
}: ThemedToken): Record<string, string> {
  const style: Record<string, string> = {}
  if (color) style['color'] = color
  if (bgColor) style['background-color'] = bgColor
  if (fontStyle & 1) style['font-style'] = 'italic'
  if (fontStyle & 2) style['font-weight'] = 'bold'

  const lines: string[] = []
  if (fontStyle & 4) lines.push('underline')
  if (fontStyle & 8) lines.push('line-through')
  if (lines.length > 0) style['text-decoration'] = lines.join(' ')

  return style
}
