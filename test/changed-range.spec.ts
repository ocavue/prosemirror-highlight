import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { EditorState, type Transaction } from 'prosemirror-state'
import { Step, StepMap, StepResult } from 'prosemirror-transform'
import { describe, expect, it } from 'vitest'

import { schema } from '../playground/schema'
import { findChangedRanges } from '../src/changed-range'

import { inlineSchema, setupNodes } from './helpers'

/**
 * A step that replaces the whole document and has no step map.
 */
class SetDocStep extends Step {
  constructor(readonly doc: ProseMirrorNode) {
    super()
  }
  override apply() {
    return StepResult.ok(this.doc)
  }
  override getMap() {
    return StepMap.empty
  }
  override invert(doc: ProseMirrorNode) {
    return new SetDocStep(doc)
  }
  override map() {
    return this
  }
  override toJSON() {
    return { stepType: 'setDoc' }
  }
}

describe('findChangedRanges', () => {
  const nodes = setupNodes(schema)
  // Positions: paragraph 0-4, code block 4-9, paragraph 9-13
  const doc = nodes.doc([
    nodes.paragraph([nodes.text('ab')]),
    nodes.codeBlock('js', 'a 1'),
    nodes.paragraph([nodes.text('cd')]),
  ])

  const run = (edit: (tr: Transaction) => void, base = doc) => {
    const tr = EditorState.create({ doc: base }).tr
    edit(tr)
    return findChangedRanges(tr)
  }

  it('returns nothing for an unchanged document', () => {
    expect(run(() => {})).toEqual([])
    expect(run((tr) => tr.insertText('x', 1).delete(1, 2))).toEqual([])
  })

  it('covers the whole textblock around a text change', () => {
    expect(run((tr) => tr.insertText('x', 6))).toEqual([
      { oldFrom: 4, oldTo: 9, newFrom: 4, newTo: 10 },
    ])
    expect(run((tr) => tr.delete(5, 7))).toEqual([
      { oldFrom: 4, oldTo: 9, newFrom: 4, newTo: 7 },
    ])
  })

  it('covers both halves of a split textblock', () => {
    expect(run((tr) => tr.split(6))).toEqual([
      { oldFrom: 4, oldTo: 9, newFrom: 4, newTo: 11 },
    ])
  })

  it('covers a node with a changed attribute', () => {
    expect(run((tr) => tr.setNodeAttribute(4, 'language', 'py'))).toEqual([
      { oldFrom: 4, oldTo: 9, newFrom: 4, newTo: 9 },
    ])
  })

  it('covers the paragraph of an inline node with a changed attribute or node mark', () => {
    const inlineNodes = setupNodes(inlineSchema)
    const inlineCode = inlineSchema.nodes.inline_code.createChecked(
      { language: 'js' },
      inlineSchema.text('a 1'),
    )
    // Positions: paragraph 0-11, inline node 3-8
    const base = inlineNodes.doc([
      inlineNodes.paragraph([
        inlineNodes.text('ab'),
        inlineCode,
        inlineNodes.text('cd'),
      ]),
    ])
    expect(run((tr) => tr.setNodeAttribute(3, 'language', 'py'), base)).toEqual(
      [{ oldFrom: 0, oldTo: 11, newFrom: 0, newTo: 11 }],
    )
    const strong = inlineSchema.marks.strong.create()
    expect(run((tr) => tr.addNodeMark(3, strong), base)).toEqual([
      { oldFrom: 0, oldTo: 11, newFrom: 0, newTo: 11 },
    ])
  })

  it('covers the textblocks of a mark change', () => {
    expect(
      run((tr) => tr.addMark(2, 11, schema.marks.strong.create())),
    ).toEqual([
      { oldFrom: 0, oldTo: 4, newFrom: 0, newTo: 4 },
      { oldFrom: 9, oldTo: 13, newFrom: 9, newTo: 13 },
    ])
  })

  it('covers a change from a step without a step map', () => {
    const after = nodes.doc([
      nodes.paragraph([nodes.text('ab')]),
      nodes.codeBlock('js', 'a 11'),
      nodes.paragraph([nodes.text('cd')]),
    ])
    expect(run((tr) => tr.step(new SetDocStep(after)))).toEqual([
      { oldFrom: 4, oldTo: 9, newFrom: 4, newTo: 10 },
    ])
  })

  it('covers an inserted node and nothing else', () => {
    expect(run((tr) => tr.insert(4, nodes.codeBlock('py', 'b')))).toEqual([
      { oldFrom: 4, oldTo: 4, newFrom: 4, newTo: 7 },
    ])
  })

  it('covers every node that a wrap moves', () => {
    const range = doc.resolve(5).blockRange(doc.resolve(10))!
    expect(
      run((tr) => tr.wrap(range, [{ type: schema.nodes.blockquote }])),
    ).toEqual([{ oldFrom: 4, oldTo: 13, newFrom: 4, newTo: 15 }])
  })

  it('returns one range for each separate change', () => {
    expect(run((tr) => tr.insertText('x', 11).insertText('y', 1))).toEqual([
      { oldFrom: 0, oldTo: 4, newFrom: 0, newTo: 5 },
      { oldFrom: 9, oldTo: 13, newFrom: 10, newTo: 15 },
    ])
  })

  it('merges two changes in one textblock', () => {
    expect(run((tr) => tr.insertText('x', 5).insertText('y', 8))).toEqual([
      { oldFrom: 4, oldTo: 9, newFrom: 4, newTo: 11 },
    ])
  })

  it('merges two inserted nodes that touch', () => {
    expect(
      run((tr) => {
        return tr
          .insert(4, nodes.codeBlock('py', 'b'))
          .insert(7, nodes.codeBlock('py', 'c'))
      }),
    ).toEqual([{ oldFrom: 4, oldTo: 4, newFrom: 4, newTo: 10 }])
  })

  it('merges the ranges of two neighboring textblocks', () => {
    expect(run((tr) => tr.insertText('x', 6).insertText('y', 1))).toEqual([
      { oldFrom: 0, oldTo: 9, newFrom: 0, newTo: 11 },
    ])
  })

  it('leaves the other textblocks of a parent node out', () => {
    // Positions: blockquote 0-11, paragraphs 1-5 and 5-10
    const nested = nodes.doc([
      nodes.blockquote([
        nodes.paragraph([nodes.text('ab')]),
        nodes.paragraph([nodes.text('cde')]),
      ]),
    ])
    expect(run((tr) => tr.insertText('x', 7), nested)).toEqual([
      { oldFrom: 5, oldTo: 10, newFrom: 5, newTo: 11 },
    ])
  })
})
