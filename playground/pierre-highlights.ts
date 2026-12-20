import { createHighlighter } from '@pierre/highlights/core'
import typescript from '@pierre/highlights/langs/typescript'
import pierreDark from '@pierre/highlights/themes/pierre-dark'
import { createHighlightPlugin, withLineNumbers } from 'prosemirror-highlight'
import { createParser } from 'prosemirror-highlight/pierre-highlights'

const highlighter = await createHighlighter({
  themes: [pierreDark],
  langs: [typescript],
})
const parser = withLineNumbers(
  createParser(highlighter, { theme: 'pierre-dark' }),
)
export const pierreHighlightsPlugin = createHighlightPlugin({ parser })
