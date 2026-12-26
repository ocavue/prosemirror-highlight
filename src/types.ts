import type { Node as ProseMirrorNode } from 'prosemirror-model'
import type { Decoration } from 'prosemirror-view'

export interface ParserOptions {
  /**
   * The text content of the code block node.
   */
  content: string

  /**
   * The start position of the code block node.
   */
  pos: number

  /**
   * The language of the code block node.
   */
  language?: string

  /**
   * The size of the code block node.
   */
  size: number
}

/**
 * A function that parses the text content of a code block node and returns an
 * array of ProseMirror decorations. If the underlying syntax highlighter is
 * still loading, you can return a promise that will be resolved when the
 * highlighter is ready.
 *
 * When the promise resolves, the plugin calls the parser again for the node.
 * The plugin stops when the promise rejects, or when the parser has returned
 * a promise 10 times for the node. It starts again when the node changes.
 *
 * Every decoration must lie inside the node. A node decoration covers the
 * node from `pos` to `pos + size`. Any other decoration starts after `pos`
 * and ends before `pos + size`. An inline decoration must not set both
 * `inclusiveStart` and `inclusiveEnd`. A decoration that breaks these rules
 * stays as a duplicate when the node changes.
 */
export type Parser = (options: ParserOptions) => Decoration[] | Promise<void>

/**
 * A function that extracts the language of a code block node.
 */
export type LanguageExtractor = (node: ProseMirrorNode) => string | undefined
