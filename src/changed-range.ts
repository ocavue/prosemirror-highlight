import type { Node as ProseMirrorNode } from 'prosemirror-model'

/**
 * The range that differs between two documents. The content before `from` is
 * the same in both documents, and so is the content after `oldTo` in the old
 * document and after `newTo` in the new document.
 */
export interface ChangedRange {
  from: number
  oldTo: number
  newTo: number
}

/**
 * Returns the range that differs between two documents, or `undefined` if the
 * documents are equal.
 *
 * An end of the range that falls inside a textblock moves out to the boundary
 * of that textblock. The range therefore holds whole textblocks, and a
 * decoration inside a textblock is either fully inside the range or fully
 * outside of it.
 */
export function findChangedRange(
  oldDoc: ProseMirrorNode,
  newDoc: ProseMirrorNode,
): ChangedRange | undefined {
  const start = oldDoc.content.findDiffStart(newDoc.content)
  const end = oldDoc.content.findDiffEnd(newDoc.content)
  if (start == null || end == null) {
    return
  }

  // The common prefix and the common suffix overlap when the changed content
  // repeats its neighbor, for example when "a" is inserted next to an "a".
  const overlap = Math.max(0, start - Math.min(end.a, end.b))
  const from = findTextblockBoundary(oldDoc, start, -1)
  const oldTo = findTextblockBoundary(oldDoc, end.a + overlap, 1)
  return { from, oldTo, newTo: oldTo + end.b - end.a }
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
