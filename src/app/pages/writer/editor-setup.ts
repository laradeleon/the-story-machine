// builds the CodeMirror editor the writer page types into
import { basicSetup } from 'codemirror';
import { EditorView } from '@codemirror/view';
import { errorLineExtension } from './error-line';

// makes a new editor inside parent, starting with doc as its text.
// onErrorLineCleared is passed on to the error highlight, see errorLineExtension().
// onChange gets the new text after every edit
export function createEditor(
  parent: HTMLElement,
  doc: string,
  onErrorLineCleared: () => void,
  onChange: (text: string) => void,
): EditorView {
  return new EditorView({
    doc,
    parent,
    extensions: [
      // some basic extensions for the codemirror (line numbers, undo, brackets...)
      basicSetup,
      // colouring the line a preview error is on, and hiding its message once it's edited
      errorLineExtension(onErrorLineCleared),
      // tells the page about every edit, so the autosave picks up typing
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChange(update.state.doc.toString());
        }
      }),
    ],
  });
}
