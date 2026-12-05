import Parser, { MAX_OPTIONS } from './parser.ts';
import { ErrorKind, ErrorMessageManager } from './error_message_manager.ts';

const errors = new ErrorMessageManager();

//new Parser each time, it remembers the last speaker between produceAST calls
function parse(source: string) {
  return new Parser().produceAST(source);
}

describe('Parser', () => {
  // ---------- Story ----------

  it('wraps everything in a StoryNode', () => {
    const story = parse('The sun rises.');

    expect(story.kind).toBe('StoryNode');
    expect(story.lineNumber).toBe(0);
    expect(story.body.length).toBe(1);
  });

  it('gives an empty body to an empty script', () => {
    expect(parse('').body).toEqual([]);
  });

  it('keeps nodes in the same order as the script', () => {
    const story = parse('# start\nThe sun rises.\nGrandpa: "Hello."\nEND');

    expect(story.body.map((node) => node.kind)).toEqual([
      'FlagNode',
      'ProseNode',
      'DialogueNode',
      'EndNode',
    ]);
  });

  // ---------- Single nodes ----------

  it('turns prose into a ProseNode', () => {
    expect(parse('The sun rises.').body).toEqual([
      { kind: 'ProseNode', lineNumber: 1, text: 'The sun rises.' },
    ]);
  });

  it('turns dialogue into a DialogueNode', () => {
    expect(parse('Grandpa: "Hello."').body).toEqual([
      {
        kind: 'DialogueNode',
        lineNumber: 1,
        speaker: 'Grandpa',
        emotion: null,
        text: '"Hello."',
      },
    ]);
  });

  it('turns dialogue into a DialogueNode with correct emotion', () => {
    expect(parse('Grandpa is angry: "Hello."').body).toEqual([
      {
        kind: 'DialogueNode',
        lineNumber: 1,
        speaker: 'Grandpa',
        emotion: 'angry',
        text: '"Hello."',
      },
    ]);
  });

  it('turns a flag into a FlagNode', () => {
    expect(parse('# ending').body).toEqual([{ kind: 'FlagNode', lineNumber: 1, name: 'ending' }]);
  });

  it('turns a goto into a GotoNode', () => {
    expect(parse('-> ending').body).toEqual([
      { kind: 'GotoNode', lineNumber: 1, destination: 'ending' },
    ]);
  });

  it('turns END into an EndNode', () => {
    expect(parse('END').body).toEqual([{ kind: 'EndNode', lineNumber: 1 }]);
  });

  // ---------- Dialogue speakers ----------

  it('gives each line of dialogue its own speaker', () => {
    const story = parse('Grandpa: "Hello."\nFisherman: "Huh?"');

    expect(story.body).toMatchObject([
      { kind: 'DialogueNode', speaker: 'Grandpa', emotion: null, text: '"Hello."' },
      { kind: 'DialogueNode', speaker: 'Fisherman', emotion: null, text: '"Huh?"' },
    ]);
  });

  it('gives speakerless dialogue to whoever spoke last', () => {
    const story = parse('Grandpa: "Hello."\n"Get off my lawn."');

    expect(story.body[1]).toMatchObject({
      kind: 'DialogueNode',
      speaker: 'Grandpa',
      emotion: null,
      text: '"Get off my lawn."',
    });
  });

  it('switches the last speaker when a new one is named', () => {
    const story = parse('Grandpa: "Hello."\nFisherman: "Huh?"\n"What?"');

    expect(story.body[2]).toMatchObject({ speaker: 'Fisherman', text: '"What?"' });
  });

  // ---------- Choices ----------

  it('turns a choice into a ChoiceNode with its options', () => {
    const story = parse('Choice:\nGo left -> left\nGo right -> right');

    expect(story.body).toEqual([
      {
        kind: 'ChoiceNode',
        lineNumber: 1,
        options: [
          { kind: 'ChoiceOptionNode', lineNumber: 2, text: 'Go left', destination: 'left' },
          { kind: 'ChoiceOptionNode', lineNumber: 3, text: 'Go right', destination: 'right' },
        ],
      },
    ]);
  });

  it('parsing continues after a choice', () => {
    const story = parse('Choice:\nGo -> left\n# left\nEND');

    expect(story.body.map((node) => node.kind)).toEqual(['ChoiceNode', 'FlagNode', 'EndNode']);
  });

  it(`allows up to ${MAX_OPTIONS} options`, () => {
    const options = Array.from({ length: MAX_OPTIONS }, (_, i) => `Option ${i + 1} -> f${i + 1}`);

    const story = parse('Choice:\n' + options.join('\n'));

    expect(story.body[0]).toMatchObject({ kind: 'ChoiceNode' });
    expect((story.body[0] as { options: unknown[] }).options.length).toBe(MAX_OPTIONS);
  });

  // ---------- Dialogue emotions ----------

  it('gives no emotion to dialogue that names none', () => {
    const story = parse('Grandpa: "Hello."\nFisherman: "Morning."');

    expect(story.body).toMatchObject([
      {
        kind: 'DialogueNode',
        lineNumber: 1,
        speaker: 'Grandpa',
        emotion: null,
        text: '"Hello."',
      },
      {
        kind: 'DialogueNode',
        lineNumber: 2,
        speaker: 'Fisherman',
        emotion: null,
        text: '"Morning."',
      },
    ]);
  });

  // the reader keeps the emotion going along the path it plays, so the parser doesn't carry it on
  it('gives an emotion only to the line that names it, not to later lines by the same speaker', () => {
    const story = parse('Grandpa is angry: "Hello."\nGrandpa: "Get off my lawn."');

    expect(story.body).toMatchObject([
      {
        kind: 'DialogueNode',
        lineNumber: 1,
        speaker: 'Grandpa',
        emotion: 'angry',
        text: '"Hello."',
      },
      {
        kind: 'DialogueNode',
        lineNumber: 2,
        speaker: 'Grandpa',
        emotion: null,
        text: '"Get off my lawn."',
      },
    ]);
  });

  it('gives the speaker but not the emotion to speakerless dialogue', () => {
    const story = parse('Grandpa is sad: "Hello."\n"It has been a long day."');

    expect(story.body).toMatchObject([
      { kind: 'DialogueNode', lineNumber: 1, speaker: 'Grandpa', emotion: 'sad', text: '"Hello."' },
      {
        kind: 'DialogueNode',
        lineNumber: 2,
        speaker: 'Grandpa',
        emotion: null,
        text: '"It has been a long day."',
      },
    ]);
  });

  it("doesn't carry an emotion from one branch into a later one", () => {
    const story = parse('# a\nDave is angry: "Go away."\n-> done\n# b\nDave: "Hi."\n# done\nEND');

    expect(story.body[4]).toMatchObject({ speaker: 'Dave', emotion: null, text: '"Hi."' });
  });

  it('gives each character only the emotions named on their own lines', () => {
    const story = parse(
      'Grandpa is angry: "Hello."\nFisherman: "Huh?"\nGrandpa: "You heard me."\nFisherman is confused: "Wait what?"\n"Say that again?"',
    );

    expect(story.body).toMatchObject([
      { speaker: 'Grandpa', emotion: 'angry', text: '"Hello."' },
      { speaker: 'Fisherman', emotion: null, text: '"Huh?"' },
      { speaker: 'Grandpa', emotion: null, text: '"You heard me."' },
      { speaker: 'Fisherman', emotion: 'confused', text: '"Wait what?"' },
      { speaker: 'Fisherman', emotion: null, text: '"Say that again?"' },
    ]);
  });

  it('gives a line the new emotion when one is named', () => {
    const story = parse(
      'Grandpa is angry: "Get out!"\nGrandpa is happy: "Oh, it is just you."\n"Come on in."',
    );

    expect(story.body).toMatchObject([
      { lineNumber: 1, speaker: 'Grandpa', emotion: 'angry', text: '"Get out!"' },
      { lineNumber: 2, speaker: 'Grandpa', emotion: 'happy', text: '"Oh, it is just you."' },
      { lineNumber: 3, speaker: 'Grandpa', emotion: null, text: '"Come on in."' },
    ]);
  });

  it('preserves multi-word emotions containing "is" and keeps line numbers accurate', () => {
    const story = parse('Grandpa is sure this is fine: "No problem."\n\nGrandpa: "Really."');

    expect(story.body).toEqual([
      {
        kind: 'DialogueNode',
        lineNumber: 1,
        speaker: 'Grandpa',
        emotion: 'sure this is fine',
        text: '"No problem."',
      },
      {
        kind: 'DialogueNode',
        lineNumber: 3,
        speaker: 'Grandpa',
        emotion: null,
        text: '"Really."',
      },
    ]);
  });

  // ---------- Errors ----------

  it('throws an error when dialogue has no speaker and no one has spoken yet', () => {
    expect(() => parse('"Hello."')).toThrow(
      errors.formatError(ErrorKind.DialogueMissingSpeaker, 1).message,
    );
  });

  it('throws an error when the first speaker is only named after speakerless dialogue', () => {
    //the speaker has to come before, not after
    expect(() => parse('"Hello."\nGrandpa: "Hi."')).toThrow(
      errors.formatError(ErrorKind.DialogueMissingSpeaker, 1).message,
    );
  });

  it(`throws an error when a choice has more than ${MAX_OPTIONS} options`, () => {
    const options = Array.from(
      { length: MAX_OPTIONS + 1 },
      (_, i) => `Option ${i + 1} -> f${i + 1}`,
    );

    expect(() => parse('Choice:\n' + options.join('\n'))).toThrow(
      // the error points at the goto after the extra option, which is on line MAX_OPTIONS + 2
      errors.formatError(
        ErrorKind.TooManyChoiceOptions,
        MAX_OPTIONS + 2,
        `f${MAX_OPTIONS + 1}`,
        `Option ${MAX_OPTIONS + 1}`,
        String(MAX_OPTIONS),
      ).message,
    );
  });

  // ---------- Backgrounds ----------

  it('turns a background statement into a BackgroundNode', () => {
    expect(parse('background: Forest_Night').body).toEqual([
      { kind: 'BackgroundNode', lineNumber: 1, background: 'Forest_Night' },
    ]);
  });

  it('preserves line numbers accurately across blank lines with backgrounds', () => {
    const story = parse('background: Cabin\n\nThe sun rises.');

    expect(story.body).toEqual([
      { kind: 'BackgroundNode', lineNumber: 1, background: 'Cabin' },
      { kind: 'ProseNode', lineNumber: 3, text: 'The sun rises.' },
    ]);
  });

  // ---------- Enter and Exit ----------

  it('turns an enter statement into an EnterNode and preserves name casing', () => {
    expect(parse('(enter Alice)').body).toEqual([
      { kind: 'EnterNode', lineNumber: 1, character: 'Alice' },
    ]);
  });

  it('turns an exit statement into an ExitNode and preserves name casing', () => {
    expect(parse('(exit Grandpa)').body).toEqual([
      { kind: 'ExitNode', lineNumber: 1, character: 'Grandpa' },
    ]);
  });

  it('preserves multi-word names and original casing in enter and exit nodes', () => {
    const story = parse('(enter Captain Jack)\n(exit Old Man)');

    expect(story.body).toEqual([
      { kind: 'EnterNode', lineNumber: 1, character: 'Captain Jack' },
      { kind: 'ExitNode', lineNumber: 2, character: 'Old Man' },
    ]);
  });

  it('keeps background, enter, and exit nodes in script order alongside other nodes', () => {
    const story = parse('background: Beach_Day\n(enter Alice)\nAlice: "Hello."\n(exit Alice)\nEND');

    expect(story.body).toEqual([
      { kind: 'BackgroundNode', lineNumber: 1, background: 'Beach_Day' },
      { kind: 'EnterNode', lineNumber: 2, character: 'Alice' },
      {
        kind: 'DialogueNode',
        lineNumber: 3,
        speaker: 'Alice',
        emotion: null,
        text: '"Hello."',
      },
      { kind: 'ExitNode', lineNumber: 4, character: 'Alice' },
      { kind: 'EndNode', lineNumber: 5 },
    ]);
  });

  it('preserves line numbers accurately across blank lines with enter and exit nodes', () => {
    const story = parse('(enter Grandpa)\n\n(exit Grandpa)');

    expect(story.body).toEqual([
      { kind: 'EnterNode', lineNumber: 1, character: 'Grandpa' },
      { kind: 'ExitNode', lineNumber: 3, character: 'Grandpa' },
    ]);
  });
});
