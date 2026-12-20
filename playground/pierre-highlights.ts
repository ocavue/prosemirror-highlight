import { createHighlighter } from '@pierre/highlights/core'
import typescript from '@pierre/highlights/langs/typescript'
import pierreLight from '@pierre/highlights/themes/pierre-light'
import { createHighlightPlugin, withLineNumbers } from 'prosemirror-highlight'
import { createParser } from 'prosemirror-highlight/pierre-highlights'

const highlighter = await createHighlighter({
  themes: [pierreLight],
  langs: [typescript],
})
const parser = withLineNumbers(
  createParser(highlighter, { theme: 'pierre-light' }),
)
export const pierreHighlightsPlugin = createHighlightPlugin({ parser })
