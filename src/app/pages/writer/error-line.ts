// a CodeMirror extension that colours the line the parser found a mistake on,
import { EditorState, RangeSet, StateEffect, StateField, Text } from '@codemirror/state';
import { Decoration, EditorView, GutterMarker, gutterLineClass } from '@codemirror/view';
import { ErrorMessageManager } from '../../../scripting_language/error_message_manager';

// sent to the editor with dispatch() to say which line has the error, or null to clear it
export const setErrorLine = StateEffect.define<number | null>();

// the line number of a parser error, read from the ScriptError instead of the message text.
// null for any other error
const errors = new ErrorMessageManager();
export function lineFromError(error: unknown): number | null {
  return errors.lineOf(error);
}

// the css classes that get added, styled in writer.css
const errorLine = Decoration.line({ class: 'cm-error-line' });

class ErrorGutterMarker extends GutterMarker {
  override elementClass = 'cm-error-gutter';
}
const errorGutter = new ErrorGutterMarker();

// where the error line starts in the document (null when there's no error)
// line numbers are given in, but the position is stored so the highlight follows the line
// when the writer types above it and the line moves down
const errorLineField = StateField.define<number | null>({
  create: () => null,

  update(position, transaction) {
    const doc = transaction.state.doc;

    if (position !== null && transaction.docChanged) {
      const errorLine = transaction.startState.doc.lineAt(position);
      if (transaction.changes.touchesRange(errorLine.from, errorLine.to)) {
        // the writer edited (or deleted) the line with the mistake, so the error is out of date
        position = null;
      } else {
        // an edit somewhere else, move the highlight along with its line
        position = doc.lineAt(transaction.changes.mapPos(position)).from;
      }
    }

    // a new error line from preview(), or null to clear it
    for (const effect of transaction.effects) {
      if (effect.is(setErrorLine)) {
        position = effect.value === null ? null : lineStart(doc, effect.value);
      }
    }
    return position;
  },

  // turn the stored position into the actual colouring in the editor and the gutter
  provide: (field) => [
    EditorView.decorations.from(field, (position) =>
      position === null ? Decoration.none : Decoration.set(errorLine.range(position)),
    ),
    gutterLineClass.from(field, (position) =>
      position === null ? RangeSet.empty : RangeSet.of(errorGutter.range(position)),
    ),
  ],
});

// the position where a line starts, kept inside the document in case the error
// points past the last line (e.g. an unexpected end of file)
function lineStart(doc: Text, lineNumber: number): number {
  const line = Math.min(Math.max(lineNumber, 1), doc.lines);
  return doc.line(line).from;
}

// whether a line is still highlighted. it gets cleared when the writer edits that line,
// so the listener below uses this to know when to hide the error message too
function hasErrorLine(state: EditorState): boolean {
  return state.field(errorLineField, false) != null;
}

// onCleared is called when an edit removes the highlight (the writer changed the line with the
// mistake), so the page can hide the error message too
export function errorLineExtension(onCleared: () => void) {
  return [
    errorLineField,
    EditorView.updateListener.of((update) => {
      // hide the error message once its line has been edited, since it's out of date.
      // (edits to other lines keep it, unless the error didn't say which line it was on)
      // only when this edit is the one that removed the highlight, not on every edit after that
      if (update.docChanged && hasErrorLine(update.startState) && !hasErrorLine(update.state)) {
        onCleared();
      }
    }),
  ];
}
