import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { Plugin, PluginKey, type Transaction } from 'prosemirror-state'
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

  /**
   * The number of parser calls for each node in `pending` since the node
   * last changed, keyed by the position of the node.
   */
  attempts: Map<number, number>
}

type Target = [node: ProseMirrorNode, pos: number, attempts: number]

type SettledResult = 'resolved' | 'rejected'

type Settled = Map<Promise<void>, SettledResult>

const REFRESH_META = 'prosemirror-highlight-refresh'

const MAX_ATTEMPTS = 10

function getRefreshMeta(tr: Transaction): Settled | undefined {
  const meta: unknown = tr.getMeta(REFRESH_META)
  return meta instanceof Map ? (meta as Settled) : undefined
}

function setRefreshMeta(tr: Transaction, meta: Settled): Transaction {
  return tr.setMeta(REFRESH_META, meta)
}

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
  ): Target[] => {
    const targets: Target[] = []
    doc.nodesBetween(from, to, (node, pos) => {
      if (node.inlineContent && nodeTypes.includes(node.type.name)) {
        targets.push([node, pos, 0])
        return false
      }
    })
    return targets
  }

  /**
   * Parses the target nodes and adds their results to the state. The state
   * must hold no decorations and no promise for these nodes.
   */
  const parseTargets = (
    doc: ProseMirrorNode,
    targets: Target[],
    { decorations, pending, attempts }: HighlightPluginState,
  ): HighlightPluginState => {
    const added: Decoration[][] = []

    for (const [node, pos, previousAttempts] of targets) {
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
          attempts.set(pos, previousAttempts + 1)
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

    return {
      decorations: decorations.add(doc, added.flat()),
      pending,
      attempts,
    }
  }

  return new Plugin<HighlightPluginState>({
    key,
    state: {
      init(_, instance) {
        const doc = instance.doc
        const targets = findTargets(doc, 0, doc.content.size)
        return parseTargets(doc, targets, {
          decorations: DecorationSet.empty,
          pending: new Map(),
          attempts: new Map(),
        })
      },
      apply: (tr, value) => {
        const settled = getRefreshMeta(tr)
        if (!tr.docChanged && !settled) {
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

        // A pending node in a changed range maps as deleted. `findTargets`
        // already returned it if it still exists.
        const pending = new Map<number, Promise<void>>()
        const attempts = new Map<number, number>()
        for (const [oldPos, promise] of value.pending) {
          const { deleted, pos } = mapping.mapResult(oldPos, 1)
          const result = settled?.get(promise)
          const node = doc.nodeAt(pos)
          if (deleted || result === 'rejected' || !node) {
            continue
          }
          const count = value.attempts.get(oldPos) ?? 0
          if (!result) {
            pending.set(pos, promise)
            attempts.set(pos, count)
          } else if (count < MAX_ATTEMPTS) {
            targets.push([node, pos, count])
          } else {
            console.error(
              `[prosemirror-highlight] The parser returned a promise ${MAX_ATTEMPTS} times for the same node`,
            )
          }
        }

        return parseTargets(doc, targets, { decorations, pending, attempts })
      },
    },
    view: (view) => {
      const watched = new WeakSet<Promise<void>>()
      let settled: Settled = new Map()
      let destroyed = false

      const refresh = () => {
        if (destroyed) {
          return
        }
        const meta = settled
        settled = new Map()
        for (const promise of meta.keys()) {
          watched.delete(promise)
        }
        view.dispatch(setRefreshMeta(view.state.tr, meta))
      }

      const settle = (
        promise: Promise<void>,
        result: SettledResult,
        error: unknown,
      ) => {
        if (destroyed) {
          return
        }
        if (result === 'rejected') {
          console.error(
            '[prosemirror-highlight] Error resolving parser:',
            error,
          )
        }
        settled.set(promise, result)
        if (settled.size === 1) {
          view.dom.ownerDocument.defaultView?.requestAnimationFrame(refresh)
        }
      }

      const watch = () => {
        const pending = key.getState(view.state)?.pending.values() ?? []
        for (const promise of pending) {
          if (watched.has(promise)) {
            continue
          }
          watched.add(promise)
          promise.then(
            () => settle(promise, 'resolved', undefined),
            (error: unknown) => settle(promise, 'rejected', error),
          )
        }
      }

      watch()

      return {
        update: (_, prevState) => {
          if (key.getState(view.state) !== key.getState(prevState)) {
            watch()
          }
        },
        destroy: () => {
          destroyed = true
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
