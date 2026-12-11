import { EditorState, type Transaction } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'

import { schema } from '../playground/schema'
import { findChangedRange } from '../src/changed-range'

import { setupNodes } from './helpers'

describe('findChangedRange', () => {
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
    return findChangedRange(base, tr.doc)
  }

  it('returns nothing for equal documents', () => {
    expect(findChangedRange(doc, doc)).toBe(undefined)
    expect(run((tr) => tr.insertText('x', 1).delete(1, 2))).toBe(undefined)
  })

  it('covers the whole textblock around a text change', () => {
    expect(run((tr) => tr.insertText('x', 6))).toEqual({
      from: 4,
      oldTo: 9,
      newTo: 10,
    })
    expect(run((tr) => tr.delete(5, 7))).toEqual({
      from: 4,
      oldTo: 9,
      newTo: 7,
    })
  })

  it('covers the textblock when the inserted text repeats its neighbor', () => {
    expect(run((tr) => tr.insertText('a', 5))).toEqual({
      from: 4,
      oldTo: 9,
      newTo: 10,
    })
  })

  it('covers both halves of a split textblock', () => {
    expect(run((tr) => tr.split(6))).toEqual({ from: 4, oldTo: 9, newTo: 11 })
  })

  it('covers a node with a changed attribute', () => {
    expect(run((tr) => tr.setNodeAttribute(4, 'language', 'py'))).toEqual({
      from: 4,
      oldTo: 9,
      newTo: 9,
    })
  })

  it('covers an inserted node and nothing else', () => {
    expect(run((tr) => tr.insert(4, nodes.codeBlock('py', 'b')))).toEqual({
      from: 4,
      oldTo: 4,
      newTo: 7,
    })
  })

  it('covers only an inserted node that equals its neighbor', () => {
    const paragraph = nodes.paragraph([nodes.text('ab')])
    expect(run((tr) => tr.insert(0, paragraph))).toEqual({
      from: 4,
      oldTo: 4,
      newTo: 8,
    })
  })

  it('covers every node that a wrap moves', () => {
    const range = doc.resolve(5).blockRange(doc.resolve(10))!
    expect(
      run((tr) => tr.wrap(range, [{ type: schema.nodes.blockquote }])),
    ).toEqual({ from: 4, oldTo: 13, newTo: 15 })
  })

  it('covers the content between two separate changes', () => {
    expect(run((tr) => tr.insertText('x', 11).insertText('y', 1))).toEqual({
      from: 0,
      oldTo: 13,
      newTo: 15,
    })
  })

  it('leaves the other textblocks of a parent node out', () => {
    // Positions: blockquote 0-11, paragraphs 1-5 and 5-10
    const nested = nodes.doc([
      nodes.blockquote([
        nodes.paragraph([nodes.text('ab')]),
        nodes.paragraph([nodes.text('cde')]),
      ]),
    ])
    expect(run((tr) => tr.insertText('x', 7), nested)).toEqual({
      from: 5,
      oldTo: 10,
      newTo: 11,
    })
  })
})
