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
 * Every decoration must lie inside the node: a node decoration covers the
 * node from `pos` to `pos + size`, and any other decoration starts after
 * `pos` and ends before `pos + size`. An inline decoration must not set both
 * `inclusiveStart` and `inclusiveEnd`. The plugin removes the old decorations
 * of a changed node by mapping them through a replacement of the node. A
 * decoration that breaks these rules survives that mapping and stays as a
 * duplicate.
 */
export type Parser = (options: ParserOptions) => Decoration[] | Promise<void>

/**
 * A function that extracts the language of a code block node.
 */
export type LanguageExtractor = (node: ProseMirrorNode) => string | undefined
