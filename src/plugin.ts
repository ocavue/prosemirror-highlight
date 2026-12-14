import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Mapping, StepMap } from 'prosemirror-transform'
import { type Decoration, DecorationSet } from 'prosemirror-view'

import { findChangedRanges } from './changed-range'
import type { LanguageExtractor, Parser } from './types'

/**
 * Describes the current state of the highlightPlugin
 */
export interface HighlightPluginState {
  /**
   * The decorations of every highlighted node.
   */
  decorations: DecorationSet

  /**
   * The promise that the parser returned for each node that waits for its
   * highlighter, keyed by the position of the node.
   */
  pending: Map<number, Promise<void>>
}

type NodeWithPos = [node: ProseMirrorNode, pos: number]

const REFRESH_META = 'prosemirror-highlight-refresh'

/**
 * Creates a plugin that highlights the contents of all nodes (via Decorations)
 * with a type passed in nodeTypes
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

  const findTargets = (
    doc: ProseMirrorNode,
    from: number,
    to: number,
  ): NodeWithPos[] => {
    const targets: NodeWithPos[] = []
    doc.nodesBetween(from, to, (node, pos) => {
      if (node.inlineContent && nodeTypes.includes(node.type.name)) {
        targets.push([node, pos])
        return false
      }
    })
    return targets
  }

  /**
   * Parses the target nodes and adds their decorations to the set. The set
   * must hold no decorations for these nodes.
   */
  const parseTargets = (
    doc: ProseMirrorNode,
    targets: NodeWithPos[],
    decorations: DecorationSet,
  ): HighlightPluginState => {
    const added: Decoration[][] = []
    const pending = new Map<number, Promise<void>>()

    for (const [node, pos] of targets) {
      try {
        const parsed = parser({
          content: node.textContent,
          language: languageExtractor(node) || undefined,
          pos,
          size: node.nodeSize,
        })
        if (Array.isArray(parsed)) {
          added.push(parsed)
        } else if (parsed instanceof Promise) {
          pending.set(pos, parsed)
        } else {
          console.error(
            `[prosemirror-highlight] Invalid parser result:`,
            parsed,
          )
        }
      } catch (error) {
        console.error(
          `[prosemirror-highlight] Error parsing code blocks:`,
          error,
        )
      }
    }

    return { decorations: decorations.add(doc, added.flat()), pending }
  }

  return new Plugin<HighlightPluginState>({
    key,
    state: {
      init(_, instance) {
        const doc = instance.doc
        const targets = findTargets(doc, 0, doc.content.size)
        return parseTargets(doc, targets, DecorationSet.empty)
      },
      apply: (tr, value) => {
        if (!tr.docChanged && !tr.getMeta(REFRESH_META)) {
          return value
        }

        const doc = tr.doc
        const ranges = findChangedRanges(tr)
        // One step map for each changed range, from left to right. Each one
        // replaces its range, which removes every decoration in it.
        // `tr.mapping` keeps some of them. `DecorationSet.map` can return a
        // wrong position for a step map with several ranges, and for a step
        // map that replaces the start of a node that an earlier one changed.
        const mapping = new Mapping(
          ranges.map((range) => {
            return new StepMap([
              range.newFrom,
              range.oldTo - range.oldFrom,
              range.newTo - range.newFrom,
            ])
          }),
        )
        const decorations = value.decorations.map(mapping, doc)
        const targets = ranges.flatMap((range) => {
          return findTargets(doc, range.newFrom, range.newTo)
        })

        // Parse every pending node again: its highlighter may be ready now. A
        // pending node in a changed range maps as deleted. `findTargets`
        // already returned it if it still exists.
        for (const oldPos of value.pending.keys()) {
          const { deleted, pos } = mapping.mapResult(oldPos, 1)
          if (!deleted) {
            targets.push([doc.nodeAt(pos)!, pos])
          }
        }

        return parseTargets(doc, targets, decorations)
      },
    },
    view: (view) => {
      const seen = new WeakSet<Promise<void>>()
      let waiting = 0

      // Refreshes the decorations when every promise has settled.
      const settle = () => {
        waiting--
        if (waiting === 0 && !view.isDestroyed) {
          view.dispatch(view.state.tr.setMeta(REFRESH_META, true))
        }
      }

      const check = () => {
        for (const promise of key.getState(view.state)!.pending.values()) {
          if (seen.has(promise)) {
            continue
          }
          seen.add(promise)
          waiting++
          promise.then(settle, (error) => {
            console.error(
              '[prosemirror-highlight] Error resolving parser:',
              error,
            )
            settle()
          })
        }
      }

      check()

      return { update: check }
    },
    props: {
      decorations(this, state) {
        return this.getState(state)!.decorations
      },
    },
  })
}
