import { reactive } from 'vue'

export type EditorMode = 'edit' | 'create'

export const editorState = reactive({
  active: false,
  mode: 'edit' as EditorMode,
  saving: false,
  error: '',
})
