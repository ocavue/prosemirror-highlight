import { Schema, type Node as ProseMirrorNode } from 'prosemirror-model'

import { schema } from '../playground/schema'

/**
 * The playground schema with an inline node that holds text.
 */
export const inlineSchema: Schema = new Schema({
  nodes: schema.spec.nodes.addToEnd('inline_code', {
    inline: true,
    group: 'inline',
    content: 'text*',
    code: true,
    marks: '',
    attrs: {
      language: { default: '' },
    },
    toDOM(node) {
      return ['code', { 'data-language': node.attrs.language as string }, 0]
    },
  }),
  marks: schema.spec.marks,
})

export function setupNodes(schema: Schema) {
  const doc = (nodes: ProseMirrorNode[]) => {
    return schema.nodes.doc.createChecked({}, nodes)
  }
  const codeBlock = (language: string, text: string) => {
    return schema.nodes.code_block.createChecked(
      { language },
      text ? schema.text(text) : null,
    )
  }
  const paragraph = (content: ProseMirrorNode[]) => {
    return schema.nodes.paragraph.createChecked({}, content)
  }
  const text = (value: string) => {
    return schema.text(value)
  }

  const blockquote = (content: ProseMirrorNode[]) => {
    return schema.nodes.blockquote.createChecked({}, content)
  }

  return { doc, codeBlock, paragraph, text, blockquote }
}

export function waitForFrame(): Promise<void> {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}
