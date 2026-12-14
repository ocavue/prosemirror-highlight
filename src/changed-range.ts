import type { Node as ProseMirrorNode } from 'prosemirror-model'
import {
  ReplaceAroundStep,
  StepMap,
  type Step,
  type Transform,
} from 'prosemirror-transform'

import { composeStepMaps } from './compose-step-maps'

export interface ChangedRange {
  oldFrom: number
  oldTo: number
  newFrom: number
  newTo: number
}

export function findChangedRanges(tr: Transform): ChangedRange[] {
  const map = composeStepMaps(
    tr.steps.map((step, i) => {
      const before = tr.docs[i]
      const after = tr.docs[i + 1] ?? tr.doc
      return mapStep(step, tr.mapping.maps[i], before, after)
    }),
  )

  const result: ChangedRange[] = []
  map.forEach((rawOldFrom, rawOldTo, rawNewFrom, rawNewTo) => {
    if (rawOldFrom === rawOldTo && rawNewFrom === rawNewTo) {
      return
    }
    let oldFrom = findTextblockBoundary(tr.before, rawOldFrom, -1)
    let oldTo = findTextblockBoundary(tr.before, rawOldTo, 1)
    let newFrom = findTextblockBoundary(tr.doc, rawNewFrom, -1)
    let newTo = findTextblockBoundary(tr.doc, rawNewTo, 1)
    while (
      result.length > 0 &&
      (oldFrom <= result.at(-1)!.oldTo || newFrom <= result.at(-1)!.newTo)
    ) {
      const prev = result.pop()!
      oldFrom = Math.min(prev.oldFrom, oldFrom)
      newFrom = Math.min(prev.newFrom, newFrom)
      oldTo = Math.max(prev.oldTo, oldTo)
      newTo = Math.max(prev.newTo, newTo)
    }
    result.push({ oldFrom, oldTo, newFrom, newTo })
  })
  return result
}

function mapStep(
  step: Step,
  map: StepMap,
  before: ProseMirrorNode,
  after: ProseMirrorNode,
): StepMap {
  if (step instanceof ReplaceAroundStep) {
    const size = step.to - step.from
    return new StepMap([
      step.from,
      size,
      size + after.content.size - before.content.size,
    ])
  }

  let hasRanges = false
  map.forEach(() => {
    hasRanges = true
  })
  return hasRanges ? map : diffDocs(before, after)
}

function diffDocs(before: ProseMirrorNode, after: ProseMirrorNode): StepMap {
  const start = before.content.findDiffStart(after.content)
  const end = before.content.findDiffEnd(after.content)
  if (start == null || end == null) {
    return StepMap.empty
  }
  const overlap = Math.max(0, start - Math.min(end.a, end.b))
  return new StepMap([start, end.a + overlap - start, end.b + overlap - start])
}

function findTextblockBoundary(
  doc: ProseMirrorNode,
  pos: number,
  side: -1 | 1,
): number {
  const $pos = doc.resolve(pos)
  for (let depth = 1; depth <= $pos.depth; depth++) {
    if ($pos.node(depth).inlineContent) {
      return side < 0 ? $pos.before(depth) : $pos.after(depth)
    }
  }
  return pos
}
