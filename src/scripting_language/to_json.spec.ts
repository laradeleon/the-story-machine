import { toJSON } from './to_json.ts';
import { ASTNode, StoryNode } from './ast.ts';
import { StoryInfo } from '../models/story.ts';
import { ErrorKind, ErrorMessageManager } from './error_message_manager.ts';

const errors = new ErrorMessageManager();

//info for toJSON call, values don't matter for these tests
const info: StoryInfo = {
  title: 'Test Story',
  author: 'test-author',
  story_id: 'test-id',
};

//the story's characters, everyone who speaks in these tests
const characters = ['Logan', 'Grandpa', 'Krupal'];

//wraps a list of nodes in a StoryNode so each test only has to write the body
function story(body: ASTNode[]): StoryNode {
  //lineNumber 0 because the story node isn't a real line in the script
  return { kind: 'StoryNode', lineNumber: 0, body: body };
}

describe('toJSON', () => {
  // Each test follows: arrange (build the AST) -> act (call toJSON) -> assert (expect)

  // ---------- Basic lines ----------

  it('converts a ProseNode into a prose line', () => {
    const input = story([{ kind: 'ProseNode', lineNumber: 1, text: 'Earth to Logan.' }]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines).toEqual([
      {
        line_id: 0,
        prose: { text: { words: ['Earth', 'to', 'Logan.'] }, text_color: null },
      },
    ]);
  });

  it('converts a DialogueNode into a dialogue line', () => {
    const input = story([
      {
        kind: 'DialogueNode',
        lineNumber: 1,
        speaker: 'Logan',
        emotion: null,
        text: '"Good morning!"',
      },
    ]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines).toEqual([
      {
        line_id: 0,
        dialogue: {
          name: 'Logan',
          portrait: null,
          text: { words: ['Good', 'morning!'] }, //the outer quotes get removed
          text_color: null,
        },
      },
    ]);
  });

  it("uses the dialogue's emotion as its portrait", () => {
    const input = story([
      { kind: 'DialogueNode', lineNumber: 1, speaker: 'Logan', emotion: 'angry', text: '"No!"' },
    ]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines[0]).toEqual({
      line_id: 0,
      dialogue: {
        name: 'Logan',
        portrait: 'angry',
        text: { words: ['No!'] },
        text_color: null,
      },
    });
  });

  it('converts a BackgroundNode into a background line', () => {
    const input = story([{ kind: 'BackgroundNode', lineNumber: 1, background: 'forest.jpg' }]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines).toEqual([{ line_id: 0, background: 'forest.jpg' }]);
  });

  it('accepts a background named in the list ignoring case and spaces, writing the list name', () => {
    const input = story([{ kind: 'BackgroundNode', lineNumber: 1, background: 'cabin INTERIOR' }]);

    const result = toJSON(input, info, characters, ['  Cabin interior ']);

    // the backend matches names exactly, so the line gets the trimmed name from the list
    expect(result.story.lines).toEqual([{ line_id: 0, background: 'Cabin interior' }]);
  });

  it('throws when a background is not in the list', () => {
    const input = story([{ kind: 'BackgroundNode', lineNumber: 3, background: 'cabin interor' }]);

    expect(() => toJSON(input, info, characters, ['Cabin interior'])).toThrow(
      errors.formatError(ErrorKind.BackgroundDoesNotExist, 3, 'cabin interor'),
    );
  });

  it('converts EnterNode and ExitNode into enter and exit lines', () => {
    const input = story([
      { kind: 'EnterNode', lineNumber: 1, character: 'Logan' },
      { kind: 'ExitNode', lineNumber: 2, character: 'Logan' },
    ]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines).toEqual([
      { line_id: 0, enter: 'Logan' },
      { line_id: 1, exit: 'Logan' },
    ]);
  });

  it('converts an EndNode into an end line', () => {
    const input = story([{ kind: 'EndNode', lineNumber: 1 }]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines).toEqual([{ line_id: 0, end: true }]);
  });

  it('increasing line_id', () => {
    const input = story([
      { kind: 'ProseNode', lineNumber: 1, text: 'One.' },
      { kind: 'DialogueNode', lineNumber: 2, speaker: 'Grandpa', emotion: null, text: '"Two."' },
      { kind: 'EndNode', lineNumber: 3 },
    ]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines.map((line) => line.line_id)).toEqual([0, 1, 2]);
  });

  it('copies the story info onto the result', () => {
    const input = story([{ kind: 'EndNode', lineNumber: 1 }]);

    const result = toJSON(input, info, characters);

    expect(result.title).toBe('Test Story');
    expect(result.author).toBe('test-author');
    expect(result.story_id).toBe('test-id');
  });

  // ---------- Text ----------

  it('ignores extra whitespace between words', () => {
    const input = story([{ kind: 'ProseNode', lineNumber: 1, text: '  Hello    there  ' }]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines[0]).toEqual({
      line_id: 0,
      prose: { text: { words: ['Hello', 'there'] }, text_color: null },
    });
  });

  it('removes curly quotes from the edges of text', () => {
    const input = story([
      {
        kind: 'DialogueNode',
        lineNumber: 1,
        speaker: 'Krupal',
        emotion: null,
        text: '“Wake up dude..”',
      },
    ]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines[0]).toEqual({
      line_id: 0,
      dialogue: {
        name: 'Krupal',
        portrait: null,
        text: { words: ['Wake', 'up', 'dude..'] },
        text_color: null,
      },
    });
  });

  // ---------- Flags, choices and gotos ----------

  it('points a flag at the line right after it', () => {
    const input = story([
      { kind: 'ProseNode', lineNumber: 1, text: 'Before.' },
      { kind: 'FlagNode', lineNumber: 2, name: 'ending' },
      { kind: 'ProseNode', lineNumber: 3, text: 'After.' },
    ]);

    const result = toJSON(input, info, characters);

    //the flag doesn't create a line, so "After." is line 1
    expect(result.story.flags).toEqual({ ending: { line_id: 1 } });
    expect(result.story.lines.length).toBe(2);
  });

  it('counts background, enter and exit lines when pointing a flag', () => {
    const input = story([
      { kind: 'BackgroundNode', lineNumber: 1, background: 'forest.jpg' },
      { kind: 'EnterNode', lineNumber: 2, character: 'Logan' },
      { kind: 'ExitNode', lineNumber: 3, character: 'Logan' },
      { kind: 'FlagNode', lineNumber: 4, name: 'ending' },
      { kind: 'EndNode', lineNumber: 5 },
    ]);

    const result = toJSON(input, info, characters);

    //lines: 0 = background, 1 = enter, 2 = exit, 3 = END
    expect(result.story.flags).toEqual({ ending: { line_id: 3 } });
    expect(result.story.lines[3]).toEqual({ line_id: 3, end: true });
  });

  it('resolves choice destinations to line ids', () => {
    const input = story([
      {
        kind: 'ChoiceNode',
        lineNumber: 1,
        options: [
          { kind: 'ChoiceOptionNode', lineNumber: 2, text: 'Go left', destination: 'left' },
          { kind: 'ChoiceOptionNode', lineNumber: 3, text: 'Go right', destination: 'right' },
        ],
      },
      { kind: 'FlagNode', lineNumber: 4, name: 'left' },
      { kind: 'ProseNode', lineNumber: 5, text: 'You went left.' },
      { kind: 'FlagNode', lineNumber: 6, name: 'right' },
      { kind: 'EndNode', lineNumber: 7 },
    ]);

    const result = toJSON(input, info, characters);

    //lines: 0 = choice, 1 = "You went left.", 2 = END
    expect(result.story.lines[0]).toEqual({
      line_id: 0,
      choice: [
        { goto_line: 1, option_body: 'Go left', condition: null },
        { goto_line: 2, option_body: 'Go right', condition: null },
      ],
    });
  });

  it('resolves a goto destination to a line id', () => {
    const input = story([
      { kind: 'GotoNode', lineNumber: 1, destination: 'ending' },
      { kind: 'ProseNode', lineNumber: 2, text: 'Skipped.' },
      { kind: 'FlagNode', lineNumber: 3, name: 'ending' },
      { kind: 'EndNode', lineNumber: 4 },
    ]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines[0]).toEqual({ line_id: 0, goto_line: 2 });
  });

  it('matches flag names regardless of case', () => {
    const input = story([
      { kind: 'GotoNode', lineNumber: 1, destination: 'ENDING' },
      { kind: 'FlagNode', lineNumber: 2, name: 'Ending' },
      { kind: 'EndNode', lineNumber: 3 },
    ]);

    const result = toJSON(input, info, characters);

    expect(result.story.lines[0]).toEqual({ line_id: 0, goto_line: 1 });
    //flag names are stored lowercased
    expect(result.story.flags).toEqual({ ending: { line_id: 1 } });
  });

  // ---------- Errors ----------

  it('throws on duplicate flag names', () => {
    const input = story([
      { kind: 'FlagNode', lineNumber: 1, name: 'ending' },
      { kind: 'EndNode', lineNumber: 2 },
      { kind: 'FlagNode', lineNumber: 3, name: 'Ending' },
      { kind: 'EndNode', lineNumber: 4 },
    ]);

    //the arrow function matters, without it the error is thrown before expect can catch it
    expect(() => toJSON(input, info, characters)).toThrow(
      errors.formatError(ErrorKind.FlagAlreadyExists, 3).message,
    );
  });

  it('throws when a goto points at a missing flag', () => {
    const input = story([{ kind: 'GotoNode', lineNumber: 1, destination: 'nowhere' }]);

    expect(() => toJSON(input, info, characters)).toThrow(
      errors.formatError(ErrorKind.FlagDoesNotExist, 1).message,
    );
  });

  it('throws when a choice option points at a missing flag', () => {
    const input = story([
      {
        kind: 'ChoiceNode',
        lineNumber: 1,
        options: [
          { kind: 'ChoiceOptionNode', lineNumber: 2, text: 'Go nowhere', destination: 'nowhere' },
        ],
      },
    ]);

    //the error uses the option's line number, not the choice's
    expect(() => toJSON(input, info, characters)).toThrow(
      errors.formatError(ErrorKind.FlagDoesNotExist, 2).message,
    );
  });

  it("throws when dialogue is by someone who isn't one of the characters", () => {
    const input = story([
      { kind: 'ProseNode', lineNumber: 1, text: 'Hello.' },
      { kind: 'DialogueNode', lineNumber: 2, speaker: 'Arthur', emotion: null, text: '"Hi!"' },
    ]);

    expect(() => toJSON(input, info, characters)).toThrow(
      errors.formatError(ErrorKind.CharacterDoesNotExist, 2, 'Arthur').message,
    );
  });

  it('throws when the speaker is spelled with different capitals, like the backend', () => {
    const input = story([
      { kind: 'DialogueNode', lineNumber: 1, speaker: 'logan', emotion: null, text: '"Hi!"' },
    ]);

    expect(() => toJSON(input, info, characters)).toThrow(
      errors.formatError(ErrorKind.CharacterDoesNotExist, 1, 'logan').message,
    );
  });

  it("throws when someone who isn't one of the characters enters", () => {
    const input = story([{ kind: 'EnterNode', lineNumber: 1, character: 'Arthur' }]);

    expect(() => toJSON(input, info, characters)).toThrow(
      errors.formatError(ErrorKind.CharacterDoesNotExist, 1, 'Arthur').message,
    );
  });

  it("throws when someone who isn't one of the characters exits", () => {
    const input = story([{ kind: 'ExitNode', lineNumber: 1, character: 'Arthur' }]);

    expect(() => toJSON(input, info, characters)).toThrow(
      errors.formatError(ErrorKind.CharacterDoesNotExist, 1, 'Arthur').message,
    );
  });

  it('needs no characters for a script without dialogue', () => {
    const input = story([{ kind: 'ProseNode', lineNumber: 1, text: 'Hello.' }]);

    expect(toJSON(input, info, []).story.lines).toHaveLength(1);
  });
});
