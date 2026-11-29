import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { Plugin, PluginKey, type Transaction } from 'prosemirror-state'
import { Mapping, StepMap } from 'prosemirror-transform'
import { type Decoration, DecorationSet } from 'prosemirror-view'

import type { LanguageExtractor, Parser } from './types'

/**
 * Describes the current state of the highlightPlugin
 */
export interface HighlightPluginState {
  decorations: DecorationSet

  /**
   * The parser promise of each code block that waits for its highlighter,
   * keyed by the position of the code block.
   */
  pending: Map<number, Promise<void>>
}

type Blocks = Map<number, ProseMirrorNode>

// A transaction with more steps than this highlights the whole document again.
const MAX_INCREMENTAL_STEPS = 100

/**
 * Creates a plugin that highlights the contents of all nodes (via Decorations)
 * with a type passed in blockTypes
 */
export function createHighlightPlugin({
  parser,
  nodeTypes = ['code_block', 'codeBlock'],
  languageExtractor = (node) => node.attrs.language as string | undefined,
}: {
  /**
   * A function that returns an array of decorations for the given node text
   * content, language, and position.
   */
  parser: Parser

  /**
   * An array containing all the node type name to target for highlighting.
   *
   * @default ['code_block', 'codeBlock']
   */
  nodeTypes?: string[]

  /**
   * A function that returns the language string to use when highlighting that
   * node. By default, it returns `node.attrs.language`.
   */
  languageExtractor?: LanguageExtractor
}): Plugin<HighlightPluginState> {
  const key = new PluginKey<HighlightPluginState>('prosemirror-highlight')

  const isCodeBlock = (node: ProseMirrorNode): boolean => {
    return node.type.inlineContent && nodeTypes.includes(node.type.name)
  }

  /**
   * Replaces the decorations inside every given textblock with the parser
   * output of the code blocks that it holds.
   *
   * With `rebuild`, it builds a new decoration set from the decorations
   * outside the textblocks. Otherwise it updates the given set.
   */
  const highlight = (
    doc: ProseMirrorNode,
    textblocks: Blocks,
    decorations: DecorationSet,
    rebuild: boolean,
  ): HighlightPluginState => {
    const sorted = [...textblocks].sort((a, b) => a[0] - b[0])
    // A decoration of a split code block can reach into the next textblock.
    const findStale = (pos: number, node: ProseMirrorNode) => {
      const end = pos + node.nodeSize
      return decorations
        .find(pos, end)
        .some((decoration) => decoration.from < end && decoration.to > pos)
    }

    if (!rebuild) {
      // Mapping through a replacement of a whole node drops every decoration
      // in that node. `DecorationSet.remove` takes quadratic time for a node
      // with many decorations.
      const ranges: number[] = []
      for (const [pos, node] of sorted) {
        if (findStale(pos, node)) {
          ranges.push(pos, node.nodeSize, node.nodeSize)
        }
      }
      if (ranges.length > 0) {
        decorations = decorations.map(new Mapping([new StepMap(ranges)]), doc)
        // Mapping can leave a decoration that reaches out of its node. Build
        // a new set in that case.
        rebuild = sorted.some(([pos, node]) => findStale(pos, node))
      }
    }

    const pending = new Map<number, Promise<void>>()
    const parsed: Decoration[] = []
    for (const [pos, textblock] of sorted) {
      for (const [blockPos, node] of collectCodeBlocks(textblock, pos)) {
        try {
          const result = parser({
            content: node.textContent,
            language: languageExtractor(node) || undefined,
            pos: blockPos,
            size: node.nodeSize,
          })
          if (Array.isArray(result)) {
            for (const decoration of result) {
              parsed.push(decoration)
            }
          } else if (result instanceof Promise) {
            pending.set(blockPos, result)
          } else {
            console.error(
              `[prosemirror-highlight] Invalid parser result:`,
              result,
            )
          }
        } catch (error) {
          console.error(
            `[prosemirror-highlight] Error parsing code blocks:`,
            error,
          )
        }
      }
    }

    if (rebuild) {
      const kept = decorations.find().filter((decoration) => {
        return !isInBlocks(sorted, decoration.from, decoration.to)
      })
      for (const decoration of parsed) {
        kept.push(decoration)
      }
      decorations = DecorationSet.create(doc, kept)
    } else if (parsed.length > 0) {
      decorations = decorations.add(doc, parsed)
    }
    return { decorations, pending }
  }

  const highlightAll = (doc: ProseMirrorNode): HighlightPluginState => {
    const textblocks: Blocks = new Map()
    doc.descendants((node, pos) => {
      if (node.type.inlineContent) {
        textblocks.set(pos, node)
        return false
      }
    })
    return highlight(doc, textblocks, DecorationSet.empty, true)
  }

  const collectCodeBlocks = (
    node: ProseMirrorNode,
    pos: number,
  ): Array<[pos: number, node: ProseMirrorNode]> => {
    if (isCodeBlock(node)) {
      return [[pos, node]]
    }
    const blocks: Array<[pos: number, node: ProseMirrorNode]> = []
    node.descendants((child, childPos) => {
      if (isCodeBlock(child)) {
        blocks.push([pos + 1 + childPos, child])
        return false
      }
    })
    return blocks
  }

  return new Plugin<HighlightPluginState>({
    key,
    state: {
      init(_, instance) {
        return highlightAll(instance.doc)
      },
      apply: (tr, data) => {
        const refresh = !!tr.getMeta('prosemirror-highlight-refresh')
        if (!tr.docChanged && !refresh) {
          return data
        }
        if (tr.steps.length > MAX_INCREMENTAL_STEPS) {
          return highlightAll(tr.doc)
        }

        // A code block that waits for its highlighter is parsed again on
        // each change, so that it gets its decorations once the parser is ready.
        const { textblocks, moved } = collectChangedTextblocks(tr)
        for (const oldPos of data.pending.keys()) {
          const $pos = tr.doc.resolve(tr.mapping.map(oldPos, 1))
          const textblock = $pos.parent.type.inlineContent
            ? $pos.parent
            : $pos.nodeAfter
          if (textblock?.type.inlineContent) {
            textblocks.set(
              textblock === $pos.parent ? $pos.before() : $pos.pos,
              textblock,
            )
          }
        }

        // `DecorationSet.map` can misplace decorations when the mapping has
        // more than one step, so each step maps the set on its own.
        let decorations = data.decorations
        for (const [index, map] of tr.mapping.maps.entries()) {
          decorations = decorations.map(
            new Mapping([map]),
            tr.docs[index + 1] ?? tr.doc,
          )
        }

        return highlight(tr.doc, textblocks, decorations, moved)
      },
    },
    view: (view) => {
      const promises = new Set<Promise<void>>()

      // Refresh the decorations when all promises resolve
      const refresh = () => {
        if (promises.size > 0 || view.isDestroyed) {
          return
        }
        const tr = view.state.tr.setMeta('prosemirror-highlight-refresh', true)
        view.dispatch(tr)
      }

      const check = () => {
        const state = key.getState(view.state)

        for (const promise of state?.pending.values() ?? []) {
          if (promises.has(promise)) {
            continue
          }
          promises.add(promise)
          promise
            .then(() => {
              promises.delete(promise)
              refresh()
            })
            .catch((error) => {
              console.error(
                '[prosemirror-highlight] Error resolving parser:',
                error,
              )
              promises.delete(promise)
            })
        }
      }

      check()

      return {
        update: () => {
          check()
        },
      }
    },
    props: {
      decorations(this, state) {
        return this.getState(state)?.decorations
      },
    },
  })
}

/**
 * Returns the textblocks of the new document that the transaction changed.
 * `moved` is true when a step moved content (a wrap or a lift).
 */
function collectChangedTextblocks(tr: Transaction): {
  textblocks: Blocks
  moved: boolean
} {
  const textblocks: Blocks = new Map()
  let moved = false
  const collect = (from: number, to: number) => {
    tr.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type.inlineContent) {
        textblocks.set(pos, node)
        return false
      }
    })
  }

  for (const [index, map] of tr.mapping.maps.entries()) {
    const rest = tr.mapping.slice(index + 1)
    // A step that moves content has one range on each side of that content.
    // Mapping drops node decorations in between and leaves a decoration set
    // that `remove` cannot update, so the whole span of the step counts as
    // changed and the caller builds a new set.
    let from = Infinity
    let to = -Infinity
    let ranges = 0
    map.forEach((_oldStart, _oldEnd, newStart, newEnd) => {
      from = Math.min(from, newStart)
      to = Math.max(to, newEnd)
      ranges++
    })
    moved ||= ranges > 1
    if (ranges > 0) {
      collect(rest.map(from, -1), rest.map(to, 1))
      continue
    }
    // A step without a position map (an attribute step) keeps every position,
    // so a document diff finds the range that it changed.
    const before = tr.docs[index]
    const after = tr.docs[index + 1] ?? tr.doc
    const start = before.content.findDiffStart(after.content)
    const end = before.content.findDiffEnd(after.content)
    if (start != null && end) {
      collect(rest.map(start, -1), rest.map(Math.max(start, end.b), 1))
    }
  }
  return { textblocks, moved }
}

/**
 * Returns true if the range overlaps one of the blocks, which are sorted by
 * position.
 */
function isInBlocks(
  blocks: Array<[pos: number, node: ProseMirrorNode]>,
  from: number,
  to: number,
): boolean {
  let low = 0
  let high = blocks.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (blocks[middle][0] < to) {
      low = middle + 1
    } else {
      high = middle
    }
  }
  if (low === 0) {
    return false
  }
  const [pos, node] = blocks[low - 1]
  return pos + node.nodeSize > from
}
