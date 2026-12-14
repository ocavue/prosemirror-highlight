import type { Node as ProseMirrorNode } from 'prosemirror-model'
import {
  AddMarkStep,
  AddNodeMarkStep,
  AttrStep,
  RemoveMarkStep,
  RemoveNodeMarkStep,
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
  const map = composeMaps(
    tr.steps.map((step, i) => {
      const before = tr.docs[i]
      const after = tr.docs[i + 1] ?? tr.doc
      return mapStep(step, tr.mapping.maps[i], before, after)
    }),
  )

  const ranges: ChangedRange[] = []
  map.forEach((oldFrom, oldTo, newFrom, newTo) => {
    if (oldFrom < oldTo || newFrom < newTo) {
      ranges.push({ oldFrom, oldTo, newFrom, newTo })
    }
  })
  return widenRanges(tr.before, tr.doc, ranges)
}

/**
 * Composes the step maps in pairs. A left fold costs quadratic time in the
 * number of steps.
 */
function composeMaps(maps: StepMap[]): StepMap {
  while (maps.length > 1) {
    const pairs: StepMap[] = []
    for (let i = 0; i < maps.length; i += 2) {
      pairs.push(i + 1 < maps.length ? maps[i].compose(maps[i + 1]) : maps[i])
    }
    maps = pairs
  }
  return maps[0] ?? StepMap.empty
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

  if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) {
    const size = step.to - step.from
    return new StepMap([step.from, size, size])
  }

  if (
    step instanceof AttrStep ||
    step instanceof AddNodeMarkStep ||
    step instanceof RemoveNodeMarkStep
  ) {
    const size = before.nodeAt(step.pos)!.nodeSize
    return new StepMap([step.pos, size, size])
  }

  let hasRanges = false
  map.forEach(() => {
    hasRanges = true
  })
  // A custom step can change the document without a step map.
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
  const findOldBoundary = createBoundaryFinder(oldDoc)
  const findNewBoundary = createBoundaryFinder(newDoc)

  for (let i = 0; i < ranges.length; i++) {
    const range = { ...ranges[i] }

    // The content between two ranges is the same in both documents, so a
    // range grows by the same size in both documents until it reaches its
    // neighbor. Then the two ranges merge.
    while (true) {
      const shift = Math.max(
        range.oldFrom - findOldBoundary(range.oldFrom, -1),
        range.newFrom - findNewBoundary(range.newFrom, -1),
      )
      if (shift === 0) {
        break
      }
      const prev = result.at(-1)
      if (prev && range.oldFrom - shift <= prev.oldTo) {
        result.pop()
        range.oldFrom = prev.oldFrom
        range.newFrom = prev.newFrom
        // `prev` starts at a textblock boundary in both documents.
        break
      } else {
        range.oldFrom -= shift
        range.newFrom -= shift
      }
    }

    while (true) {
      const shift = Math.max(
        findOldBoundary(range.oldTo, 1) - range.oldTo,
        findNewBoundary(range.newTo, 1) - range.newTo,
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
  // Depth 0 is `doc` itself, which has no position before or after it.
  for (let depth = 1; depth <= $pos.depth; depth++) {
    if ($pos.node(depth).inlineContent) {
      return side < 0 ? $pos.before(depth) : $pos.after(depth)
    }
  }
  return pos
}

/**
 * Returns a function that finds the textblock boundary around a position in
 * one document. It keeps a cursor over the top-level nodes, so that a run of
 * increasing positions costs one pass.
 */
function createBoundaryFinder(doc: ProseMirrorNode) {
  let index = 0
  let offset = 0
  return (pos: number, side: -1 | 1): number => {
    while (index > 0 && offset >= pos) {
      index--
      offset -= doc.child(index).nodeSize
    }
    while (
      index < doc.childCount &&
      offset + doc.child(index).nodeSize <= pos
    ) {
      offset += doc.child(index).nodeSize
      index++
    }
    if (index === doc.childCount || pos <= offset) {
      return pos
    }
    const child = doc.child(index)
    if (child.inlineContent) {
      return side < 0 ? offset : offset + child.nodeSize
    }
    return offset + 1 + findTextblockBoundary(child, pos - offset - 1, side)
  }
}
