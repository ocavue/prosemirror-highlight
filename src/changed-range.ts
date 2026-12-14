import type { Node as ProseMirrorNode } from 'prosemirror-model'
import {
  ReplaceAroundStep,
  StepMap,
  type Step,
  type Transform,
} from 'prosemirror-transform'

/**
 * A range that a transform changed. `oldFrom` and `oldTo` are positions in
 * the document before the transform, and `newFrom` and `newTo` are positions
 * in the document after it.
 */
export interface ChangedRange {
  oldFrom: number
  oldTo: number
  newFrom: number
  newTo: number
}

/**
 * Returns the disjoint ranges that a transform changed, sorted by position.
 *
 * An end of a range that falls inside a textblock moves out to the boundary
 * of that textblock, so that a decoration inside a textblock is either fully
 * inside a range or fully outside of all ranges. Ranges that then overlap or
 * touch merge into one.
 */
export function findChangedRanges(tr: Transform): ChangedRange[] {
  const map = tr.steps.reduce((composed, step, i) => {
    const before = tr.docs[i]
    const after = tr.docs[i + 1] ?? tr.doc
    return composed.compose(mapStep(step, tr.mapping.maps[i], before, after))
  }, StepMap.empty)

  const ranges: ChangedRange[] = []
  map.forEach((oldFrom, oldTo, newFrom, newTo) => {
    if (oldFrom < oldTo || newFrom < newTo) {
      ranges.push({ oldFrom, oldTo, newFrom, newTo })
    }
  })
  return widenRanges(tr.before, tr.doc, ranges)
}

/**
 * Returns a step map that covers every position that the step changed.
 */
function mapStep(
  step: Step,
  map: StepMap,
  before: ProseMirrorNode,
  after: ProseMirrorNode,
): StepMap {
  // The step moves the content of its gap into another parent node, which
  // its own step map does not show.
  if (step instanceof ReplaceAroundStep) {
    const size = step.to - step.from
    const added = after.content.size - before.content.size
    return new StepMap([step.from, size, size + added])
  }

  let hasRanges = false
  map.forEach(() => {
    hasRanges = true
  })
  // A step such as `AttrStep` changes the document without a step map.
  return hasRanges ? map : diffDocs(before, after)
}

/**
 * Returns a step map with one range that covers the difference between two
 * documents.
 */
function diffDocs(before: ProseMirrorNode, after: ProseMirrorNode): StepMap {
  const start = before.content.findDiffStart(after.content)
  const end = before.content.findDiffEnd(after.content)
  if (start == null || end == null) {
    return StepMap.empty
  }
  // The common prefix and the common suffix overlap when the changed content
  // repeats its neighbor.
  const overlap = Math.max(0, start - Math.min(end.a, end.b))
  return new StepMap([start, end.a + overlap - start, end.b + overlap - start])
}

/**
 * Moves the ends of each range out to the textblock boundaries, and merges
 * the ranges that then overlap or touch.
 */
function widenRanges(
  oldDoc: ProseMirrorNode,
  newDoc: ProseMirrorNode,
  ranges: ChangedRange[],
): ChangedRange[] {
  const result: ChangedRange[] = []

  for (let i = 0; i < ranges.length; i++) {
    const range = { ...ranges[i] }

    // The content between two ranges is the same in both documents, so a
    // range grows by the same size in both documents until it reaches its
    // neighbor. Then the two ranges merge.
    while (true) {
      const shift = Math.max(
        range.oldFrom - findTextblockBoundary(oldDoc, range.oldFrom, -1),
        range.newFrom - findTextblockBoundary(newDoc, range.newFrom, -1),
      )
      if (shift === 0) {
        break
      }
      const prev = result.at(-1)
      if (prev && range.oldFrom - shift <= prev.oldTo) {
        result.pop()
        range.oldFrom = prev.oldFrom
        range.newFrom = prev.newFrom
      } else {
        range.oldFrom -= shift
        range.newFrom -= shift
      }
    }

    while (true) {
      const shift = Math.max(
        findTextblockBoundary(oldDoc, range.oldTo, 1) - range.oldTo,
        findTextblockBoundary(newDoc, range.newTo, 1) - range.newTo,
      )
      if (shift === 0) {
        break
      }
      const next = ranges.at(i + 1)
      if (next && range.oldTo + shift >= next.oldFrom) {
        i++
        range.oldTo = next.oldTo
        range.newTo = next.newTo
      } else {
        range.oldTo += shift
        range.newTo += shift
      }
    }

    const prev = result.at(-1)
    if (prev && range.oldFrom <= prev.oldTo) {
      prev.oldTo = range.oldTo
      prev.newTo = range.newTo
    } else {
      result.push(range)
    }
  }

  return result
}

/**
 * Returns the start (`side` -1) or the end (`side` 1) of the textblock around
 * the position, or the position itself if it is not inside a textblock. The
 * textblock is the outermost node with inline content, so that an inline node
 * with its own inline content counts as part of its paragraph.
 */
function findTextblockBoundary(
  doc: ProseMirrorNode,
  pos: number,
  side: -1 | 1,
): number {
  const $pos = doc.resolve(pos)
  // Depth 0 is the document, which has no position before or after it.
  for (let depth = 1; depth <= $pos.depth; depth++) {
    if ($pos.node(depth).inlineContent) {
      return side < 0 ? $pos.before(depth) : $pos.after(depth)
    }
  }
  return pos
}
