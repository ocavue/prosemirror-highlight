import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Mapping, StepMap } from 'prosemirror-transform'
import { type Decoration, DecorationSet } from 'prosemirror-view'

import { findChangedRange } from './changed-range'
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
   * The nodes that wait for their highlighter to load: the promise that the
   * parser returned for each node, keyed by the position of the node.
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

  const isTarget = (node: ProseMirrorNode): boolean => {
    return node.inlineContent && nodeTypes.includes(node.type.name)
  }

  /**
   * Returns the target nodes between two positions of the document.
   */
  const findTargets = (
    doc: ProseMirrorNode,
    from: number,
    to: number,
  ): NodeWithPos[] => {
    const targets: NodeWithPos[] = []
    doc.nodesBetween(from, to, (node, pos) => {
      if (isTarget(node)) {
        targets.push([node, pos])
        return false
      }
    })
    return targets
  }

  /**
   * Parses the given target nodes and adds their decorations to the set. The
   * set must hold no decorations for these nodes.
   */
  const highlight = (
    doc: ProseMirrorNode,
    targets: NodeWithPos[],
    decorations: DecorationSet,
  ): HighlightPluginState => {
    const added: Decoration[] = []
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
          added.push(...parsed)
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

    return { decorations: decorations.add(doc, added), pending }
  }

  return new Plugin<HighlightPluginState>({
    key,
    state: {
      init(_, instance) {
        const doc = instance.doc
        const targets = findTargets(doc, 0, doc.content.size)
        return highlight(doc, targets, DecorationSet.empty)
      },
      apply: (tr, value) => {
        if (!tr.docChanged && !tr.getMeta(REFRESH_META)) {
          return value
        }

        const doc = tr.doc
        const range = findChangedRange(tr.before, doc)
        let decorations = value.decorations
        let targets: NodeWithPos[] = []
        let mapPending = (pos: number): number | undefined => pos

        if (range) {
          // Whatever the steps did, the transaction has the same effect as one
          // replacement of the changed range. Mapping through this replacement
          // removes every decoration in the range and moves the decorations
          // after it.
          const { from, oldTo, newTo } = range
          const map = new StepMap([from, oldTo - from, newTo - from])
          decorations = decorations.map(new Mapping([map]), doc)
          targets = findTargets(doc, from, newTo)
          mapPending = (pos) => {
            return pos >= from && pos < oldTo ? undefined : map.map(pos)
          }
        }

        // A node that waits for its highlighter has no decorations yet. Parse
        // it again, so that it gets them once the highlighter is ready. The
        // changed range already includes the pending nodes inside it.
        for (const oldPos of value.pending.keys()) {
          const pos = mapPending(oldPos)
          const node = pos == null ? null : doc.nodeAt(pos)
          if (pos != null && node && isTarget(node)) {
            targets.push([node, pos])
          }
        }

        return highlight(doc, targets, decorations)
      },
    },
    view: (view) => {
      const promises = new Set<Promise<void>>()

      // Refresh the decorations when all promises resolve
      const refresh = () => {
        if (promises.size > 0 || view.isDestroyed) {
          return
        }
        view.dispatch(view.state.tr.setMeta(REFRESH_META, true))
      }

      const check = () => {
        const pending = key.getState(view.state)?.pending
        if (!pending) {
          return
        }

        for (const promise of pending.values()) {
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
