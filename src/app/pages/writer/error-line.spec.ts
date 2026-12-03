import { EditorView, lineNumbers } from '@codemirror/view';
import { ErrorKind, ErrorMessageManager } from '../../../scripting_language/error_message_manager';
import { errorLineExtension, lineFromError, setErrorLine } from './error-line';

describe('error-line', () => {
  let parent: HTMLElement;

  // the text of the line currently coloured as the error, or null when none is coloured
  function highlightedText(): string | null {
    return parent.querySelector('.cm-error-line')?.textContent ?? null;
  }

  // makes an editor with only the error line extension (plus line numbers for the gutter)
  function makeView(doc: string, onCleared: () => void = vi.fn()): EditorView {
    return new EditorView({
      doc,
      parent,
      extensions: [lineNumbers(), errorLineExtension(onCleared)],
    });
  }

  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  afterEach(() => {
    parent.remove();
  });

  describe('lineFromError', () => {
    it('returns the line of a parser error', () => {
      const error = new ErrorMessageManager().formatError(ErrorKind.MissingFlagName, 12);

      expect(lineFromError(error)).toBe(12);
    });

    it('returns null for an error that is not a parser error', () => {
      expect(lineFromError(new Error('Line 12 went wrong'))).toBeNull();
    });

    it('returns null for something that is not an error at all', () => {
      expect(lineFromError('Line 12')).toBeNull();
    });
  });

  describe('highlighting', () => {
    it('colours the line it is given, both in the text and the gutter', () => {
      const view = makeView('Hello.\nWorld.');

      view.dispatch({ effects: setErrorLine.of(2) });

      expect(highlightedText()).toBe('World.');
      expect(parent.querySelector('.cm-error-gutter')).not.toBeNull();
      view.destroy();
    });

    it('clears the colouring when given null', () => {
      const view = makeView('Hello.\nWorld.');
      view.dispatch({ effects: setErrorLine.of(2) });

      view.dispatch({ effects: setErrorLine.of(null) });

      expect(highlightedText()).toBeNull();
      expect(parent.querySelector('.cm-error-gutter')).toBeNull();
      view.destroy();
    });

    it('colours the last line when the error points past the end of the document', () => {
      const view = makeView('Hello.\nWorld.');

      view.dispatch({ effects: setErrorLine.of(50) });

      expect(highlightedText()).toBe('World.');
      view.destroy();
    });
  });

  describe('when the writer edits the document', () => {
    it('removes the highlight and calls onCleared when the error line is edited', () => {
      const onCleared = vi.fn();
      const view = makeView('Hello.\nWorld.', onCleared);
      view.dispatch({ effects: setErrorLine.of(2) });

      // insert a letter into "World." (which starts at position 7)
      view.dispatch({ changes: { from: 8, insert: 'x' } });

      expect(highlightedText()).toBeNull();
      expect(onCleared).toHaveBeenCalledTimes(1);
      view.destroy();
    });

    it('keeps the highlight on the same text when a line above it is edited', () => {
      const onCleared = vi.fn();
      const view = makeView('Hello.\nWorld.', onCleared);
      view.dispatch({ effects: setErrorLine.of(2) });

      // add a new line above, which pushes "World." down
      view.dispatch({ changes: { from: 0, insert: 'New line\n' } });

      expect(highlightedText()).toBe('World.');
      expect(onCleared).not.toHaveBeenCalled();
      view.destroy();
    });

    it('does not call onCleared when there is no highlight to clear', () => {
      const onCleared = vi.fn();
      const view = makeView('Hello.\nWorld.', onCleared);

      view.dispatch({ changes: { from: 0, insert: 'x' } });

      expect(onCleared).not.toHaveBeenCalled();
      view.destroy();
    });
  });
});
