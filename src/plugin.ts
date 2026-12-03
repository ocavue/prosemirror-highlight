import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { Plugin, PluginKey, type Transaction } from 'prosemirror-state'
import { type Decoration, DecorationSet } from 'prosemirror-view'

import type { LanguageExtractor, Parser } from './types'

/**
 * Describes the current state of the highlightPlugin
 */
export interface HighlightPluginState {
  decorations: DecorationSet | undefined
  promises: Promise<void>[]
}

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

  const isTarget = (node: ProseMirrorNode): boolean => {
    return node.type.inlineContent && nodeTypes.includes(node.type.name)
  }

  /**
   * Removes the decorations inside each of the given nodes, then highlights
   * the target nodes inside them again.
   */
  const rehighlight = (
    doc: ProseMirrorNode,
    decorations: DecorationSet,
    nodes: Map<number, ProseMirrorNode>,
  ): HighlightPluginState => {
    const stale: Decoration[] = []
    const fresh: Decoration[] = []
    const promises: Promise<void>[] = []

    for (const [pos, node] of nodes) {
      const end = pos + node.nodeSize
      for (const decoration of decorations.find(pos, end)) {
        if (decoration.from >= pos && decoration.to <= end) {
          stale.push(decoration)
        }
      }

      for (const [target, targetPos] of collectTargets(node, pos, isTarget)) {
        try {
          const parsed = parser({
            content: target.textContent,
            language: languageExtractor(target) || undefined,
            pos: targetPos,
            size: target.nodeSize,
          })
          if (parsed && Array.isArray(parsed)) {
            fresh.push(...parsed)
          } else if (parsed instanceof Promise) {
            promises.push(parsed)
          } else {
            console.error(
              `[prosemirror-highlight] Invalid parser result:`,
              parsed,
            )
          }
        } catch (error) {
          // Keep highlighting the other nodes.
          console.error(
            `[prosemirror-highlight] Error parsing code blocks:`,
            error,
          )
        }
      }
    }

    return {
      decorations: decorations.remove(stale).add(doc, fresh),
      promises,
    }
  }

  return new Plugin<HighlightPluginState>({
    key,
    state: {
      init(_, instance) {
        const nodes = new Map<number, ProseMirrorNode>()
        for (const [node, pos] of collectTargets(instance.doc, -1, isTarget)) {
          nodes.set(pos, node)
        }
        return rehighlight(instance.doc, DecorationSet.empty, nodes)
      },
      apply: (tr, data) => {
        const refresh = !!tr.getMeta('prosemirror-highlight-refresh')

        if (!tr.docChanged && !refresh) {
          return data
        }

        // Mapping keeps the decorations of every node the transaction didn't
        // touch, so only the changed nodes need to be highlighted again.
        const decorations = (data.decorations ?? DecorationSet.empty).map(
          tr.mapping,
          tr.doc,
        )
        const nodes = tr.docChanged
          ? collectChangedNodes(tr)
          : new Map<number, ProseMirrorNode>()

        if (refresh) {
          // A parser finished loading, so highlight the nodes that couldn't be
          // highlighted before.
          for (const [node, pos] of collectTargets(tr.doc, -1, isTarget)) {
            const highlighted = decorations
              .find(pos, pos + node.nodeSize)
              .some((d) => d.from >= pos && d.to <= pos + node.nodeSize)
            if (!highlighted) {
              nodes.set(pos, node)
            }
          }
        }

        return rehighlight(tr.doc, decorations, nodes)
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

        for (const promise of state?.promises ?? []) {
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
 * Returns the target nodes inside the given node (or the node itself if it's a
 * target), with their positions. `pos` is the position of `node`, or -1 if it's
 * the document.
 */
function collectTargets(
  node: ProseMirrorNode,
  pos: number,
  isTarget: (node: ProseMirrorNode) => boolean,
): Array<[node: ProseMirrorNode, pos: number]> {
  if (isTarget(node)) {
    return [[node, pos]]
  }
  const targets: Array<[node: ProseMirrorNode, pos: number]> = []
  node.descendants((child, childPos) => {
    if (isTarget(child)) {
      targets.push([child, pos + 1 + childPos])
      return false
    }
  })
  return targets
}

/**
 * Returns the outermost nodes with inline content in `tr.doc` that the
 * transaction inserted or changed, keyed by their position.
 */
function collectChangedNodes(tr: Transaction): Map<number, ProseMirrorNode> {
  const ranges: Array<[from: number, to: number]> = []

  for (let i = 0; i < tr.steps.length; i++) {
    const rest = tr.mapping.slice(i + 1)
    const count = ranges.length

    tr.mapping.maps[i].forEach((_oldStart, _oldEnd, newStart, newEnd) => {
      ranges.push([rest.map(newStart, -1), rest.map(newEnd, 1)])
    })

    if (ranges.length === count) {
      // Steps like `AttrStep` change nodes without moving any position, so
      // their step map is empty. Compare the documents to find those nodes.
      const before = tr.docs[i]
      const after = tr.docs[i + 1] ?? tr.doc
      findChangedNodes(before, after, 0, (node, pos) => {
        ranges.push([rest.map(pos, 1), rest.map(pos + node.nodeSize, -1)])
      })
    }
  }

  const nodes = new Map<number, ProseMirrorNode>()
  const size = tr.doc.content.size
  for (const [from, to] of ranges) {
    if (from > to) {
      // The changed node was deleted by a later step.
      continue
    }
    tr.doc.nodesBetween(Math.max(0, from), Math.min(size, to), (node, pos) => {
      if (node.inlineContent) {
        nodes.set(pos, node)
        return false
      }
    })
  }
  return nodes
}

/**
 * Calls `f` for the outermost nodes with inline content that differ between
 * two documents with the same positions.
 */
function findChangedNodes(
  before: ProseMirrorNode,
  after: ProseMirrorNode,
  offset: number,
  f: (node: ProseMirrorNode, pos: number) => void,
): void {
  if (before.childCount !== after.childCount) {
    f(after, offset - 1)
    return
  }
  after.forEach((child, childOffset, index) => {
    const beforeChild = before.child(index)
    if (beforeChild === child) {
      return
    }
    const pos = offset + childOffset
    if (child.inlineContent) {
      f(child, pos)
    } else {
      findChangedNodes(beforeChild, child, pos + 1, f)
    }
  })
}
