import 'prosemirror-view/style/prosemirror.css'

import { exampleSetup } from 'prosemirror-example-setup'
import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { EditorState, type Plugin } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'

import { schema } from './schema'

export function createCodeDoc(
  code: string,
  language = 'typescript',
): ProseMirrorNode {
  const text = code.trim()
  const codeBlock = schema.node(
    'code_block',
    { language },
    text ? [schema.text(text)] : [],
  )
  return schema.node('doc', null, [codeBlock])
}

export function createBasePlugins(): Plugin[] {
  return exampleSetup({ schema, menuBar: false })
}

export async function setupView({
  mount,
  plugin,
  code,
  language = 'typescript',
}: {
  mount: HTMLElement
  plugin: () => Promise<Plugin>
  code: string
  language?: string
}): Promise<EditorView> {
  const highlightPlugin = await plugin()
  return new EditorView(mount, {
    state: EditorState.create({
      doc: createCodeDoc(code, language),
      plugins: [...createBasePlugins(), highlightPlugin],
    }),
  })
}
