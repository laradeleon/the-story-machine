import { createEditor } from './editor-setup';
import { setErrorLine } from './error-line';

describe('createEditor', () => {
  let parent: HTMLElement;

  beforeEach(() => {
    // the div the editor is put into, attached to the page so it's really rendered
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  afterEach(() => {
    parent.remove();
  });

  it('should make an editor showing the text, with the error line extension added', () => {
    const view = createEditor(parent, 'Hello.\nWorld.', vi.fn(), vi.fn());

    // the editor is on the page and shows the text it was given
    expect(parent.querySelector('.cm-editor')).not.toBeNull();
    expect(view.state.doc.toString()).toBe('Hello.\nWorld.');

    // the error line extension is in place, so highlighting line 2 colours it
    view.dispatch({ effects: setErrorLine.of(2) });
    expect(parent.querySelector('.cm-error-line')).not.toBeNull();

    view.destroy();
  });

  it('should pass the new text on after an edit, but not when only the cursor moves', () => {
    const onChange = vi.fn();
    const view = createEditor(parent, 'Hello.', vi.fn(), onChange);

    view.dispatch({ selection: { anchor: 2 } });
    expect(onChange).not.toHaveBeenCalled();

    view.dispatch({ changes: { from: 6, insert: ' World.' } });
    expect(onChange).toHaveBeenCalledWith('Hello. World.');

    view.destroy();
  });
});
