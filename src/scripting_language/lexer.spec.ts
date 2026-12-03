import { tokenize, Token, TokenType } from './lexer.ts';
import { ErrorKind, ErrorMessageManager } from './error_message_manager.ts';

const errors = new ErrorMessageManager();

//shorthand for writing the tokens we expect
function tok(lineNumber: number, value: string, type: TokenType): Token {
  return { lineNumber, value, type };
}

describe('tokenize', () => {
  it('turns a plain line into a prose token', () => {
    const tokens = tokenize('The sun rises.');

    expect(tokens).toEqual([
      tok(1, 'The sun rises.', TokenType.Prose),
      tok(2, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('always ends with an EOF token', () => {
    const tokens = tokenize('');

    expect(tokens).toEqual([tok(2, 'EndOfFile', TokenType.EOF)]);
  });

  it('splits dialogue into a speaker token and a text token', () => {
    const tokens = tokenize('Grandpa: "Hello."');

    expect(tokens).toEqual([
      tok(1, 'Grandpa', TokenType.DialogueSpeaker),
      tok(1, '"Hello."', TokenType.DialogueText), //quotes are kept, to_json removes them
      tok(2, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('accepts quotes in dialogue', () => {
    const tokens = tokenize('Krupal: "Wake up dude.."');

    expect(tokens[1]).toEqual(tok(1, '"Wake up dude.."', TokenType.DialogueText));
  });

  it('turns END into an end token, ignoring case', () => {
    const tokens = tokenize('END\nend');

    expect(tokens).toEqual([
      tok(1, 'END', TokenType.End),
      tok(2, 'end', TokenType.End),
      tok(3, 'EndOfFile', TokenType.EOF),
    ]);
  });

  // ---------- Flags and gotos ----------

  it('removes the # from a flag', () => {
    const tokens = tokenize('#   ending  ');

    expect(tokens[0]).toEqual(tok(1, 'ending', TokenType.Flag));
  });

  it('removes the arrow from a goto', () => {
    const tokens = tokenize('-> place');

    expect(tokens[0]).toEqual(tok(1, 'place', TokenType.Goto));
  });

  // ---------- Choices ----------

  it('turns a choice block into a start token with options on each line', () => {
    const tokens = tokenize('Choice:\n Go left -> left \n Go right -> right');

    expect(tokens).toEqual([
      tok(1, 'Choice:', TokenType.ChoiceStart),
      tok(2, 'Go left', TokenType.ChoiceOption),
      tok(2, 'left', TokenType.Goto),
      tok(3, 'Go right', TokenType.ChoiceOption),
      tok(3, 'right', TokenType.Goto),
      tok(4, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('recognises Choice: regardless of case', () => {
    const tokens = tokenize('CHOICE:\n Go -> left');

    expect(tokens[0]).toEqual(tok(1, 'CHOICE:', TokenType.ChoiceStart));
  });

  it('stops reading options at the first line without an arrow', () => {
    const tokens = tokenize('Choice: \n Go -> left \n The sun rises.');

    expect(tokens.map((token) => token.type)).toEqual([
      TokenType.ChoiceStart,
      TokenType.ChoiceOption,
      TokenType.Goto,
      TokenType.Prose,
      TokenType.EOF,
    ]);
  });

  // ---------- Line numbers ----------

  it('counts and skips blank lines', () => {
    const tokens = tokenize('One.\n\n   \nTwo.');

    expect(tokens).toEqual([
      tok(1, 'One.', TokenType.Prose),
      tok(4, 'Two.', TokenType.Prose),
      tok(5, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('consistent line numbers after a choice block', () => {
    const tokens = tokenize('Choice:\nGo -> left\n# left');

    expect(tokens[3]).toEqual(tok(3, 'left', TokenType.Flag));
  });

  // ---------- Dialogue across lines ----------

  it('joins dialogue that continues onto the next line', () => {
    const tokens = tokenize('Grandpa: "Hello\nthere."');

    expect(tokens).toEqual([
      tok(1, 'Grandpa', TokenType.DialogueSpeaker),
      tok(1, '"Hello there."', TokenType.DialogueText),
      tok(3, 'EndOfFile', TokenType.EOF),
    ]);
  });

  // ---------- Dialogue without a speaker ----------
  // the lexer just makes a DialogueText token, the parser gives it to the last speaker

  it('turns a quoted line with no speaker into a dialogue text token', () => {
    const tokens = tokenize('"Hello."');

    expect(tokens[0]).toEqual(tok(1, '"Hello."', TokenType.DialogueText));
  });

  it('joins speakerless dialogue that continues onto the next line', () => {
    const tokens = tokenize('"Hello\nthere."');

    expect(tokens[0]).toEqual(tok(1, '"Hello there."', TokenType.DialogueText));
  });

  // ---------- Errors ----------

  it('throws an error when a flag has no name', () => {
    expect(() => tokenize('#')).toThrow(errors.formatError(ErrorKind.MissingFlagName, 1).message);
  });

  it('throws an error when a goto has no destination', () => {
    expect(() => tokenize('->')).toThrow(
      errors.formatError(ErrorKind.MissingGotoDestination, 1).message,
    );
  });

  it('throws an error when a choice option has no text', () => {
    expect(() => tokenize('Choice:\n-> left')).toThrow(
      errors.formatError(ErrorKind.MissingChoiceText, 2).message,
    );
  });

  it('throws an error when a choice option has no destination', () => {
    expect(() => tokenize('Choice:\nGo left ->')).toThrow(
      errors.formatError(ErrorKind.MissingChoiceDestination, 2).message,
    );
  });

  it('throws an error when dialogue is missing its opening quote', () => {
    expect(() => tokenize('Grandpa: Hello."')).toThrow(
      errors.formatError(ErrorKind.MissingOpenQuotation, 1).message,
    );
  });

  it('throws an error when dialogue is missing its closing quote at EOF', () => {
    expect(() => tokenize('Grandpa: "Hello')).toThrow(
      errors.formatError(
        ErrorKind.UnterminatedDialogue,
        1,
        'choice:',
        '->',
        '#',
        'end',
        '(',
        'background:',
      ).message,
    );
  });

  it('throws an error when dialogue is cut off by a reserved statement', () => {
    expect(() => tokenize('Grandpa: "Hello\n# flag')).toThrow(
      errors.formatError(
        ErrorKind.UnterminatedDialogue,
        1,
        'choice:',
        '->',
        '#',
        'end',
        '(',
        'background:',
      ).message,
    );
  });

  it('throws an error when a choice block is started and no options are present', () => {
    expect(() => tokenize('Choice:\n')).toThrow(
      errors.formatError(ErrorKind.NoChoicesProvided, 1).message,
    );
  });

  // ---------- Emotions ----------

  it('extracts character and emotion from the speaker prefix before the colon', () => {
    const tokens = tokenize('Alice is happy: "Hello."');

    expect(tokens).toEqual([
      tok(1, 'Alice', TokenType.DialogueSpeaker),
      tok(1, 'happy', TokenType.DialogueEmotion),
      tok(1, '"Hello."', TokenType.DialogueText),
      tok(2, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('splits only on the first "is" when the emotion phrase contains "is"', () => {
    const tokens = tokenize('Alice is sure this is fine: "Totally fine."');

    expect(tokens).toEqual([
      tok(1, 'Alice', TokenType.DialogueSpeaker),
      tok(1, 'sure this is fine', TokenType.DialogueEmotion),
      tok(1, '"Totally fine."', TokenType.DialogueText),
      tok(2, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('keeps line numbers consistent when dialogue with an emotion spans multiple lines', () => {
    const tokens = tokenize('Alice is happy: "Hello\nthere."\nThe sun rises.');

    expect(tokens).toEqual([
      tok(1, 'Alice', TokenType.DialogueSpeaker),
      tok(1, 'happy', TokenType.DialogueEmotion),
      tok(1, '"Hello there."', TokenType.DialogueText),
      tok(3, 'The sun rises.', TokenType.Prose),
      tok(4, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('treats lines with "is" but no colon as plain prose', () => {
    const tokens = tokenize('Alice is happy');

    expect(tokens).toEqual([
      tok(1, 'Alice is happy', TokenType.Prose),
      tok(2, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('throws an error when "is" is present in the speaker section with no emotion before the colon', () => {
    expect(() => tokenize('Alice is: "Hello."')).toThrow(
      errors.formatError(ErrorKind.MissingEmotion, 1).message,
    );
  });

  it('throws an error when an emotion change has no speaker name', () => {
    expect(() => tokenize('is happy: "Hello."')).toThrow(
      errors.formatError(ErrorKind.EmotionWithoutSpeaker, 1).message,
    );
  });

  it('throws an error when an emotion change has no speaker name even after another character spoke', () => {
    expect(() => tokenize('Grandpa: "Hello."\nis angry: "Hey!"')).toThrow(
      errors.formatError(ErrorKind.EmotionWithoutSpeaker, 2).message,
    );
  });

  // ---------- Backgrounds ----------

  it('extracts the background name and preserves its casing', () => {
    const tokens = tokenize('background: Forest_Night_01');

    expect(tokens).toEqual([
      tok(1, 'Forest_Night_01', TokenType.Background),
      tok(2, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('recognises background: regardless of case and trims surrounding whitespace', () => {
    const tokens = tokenize('   BACKGROUND:    Castle Throne Room   ');

    expect(tokens).toEqual([
      tok(1, 'Castle Throne Room', TokenType.Background),
      tok(2, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('advances past a background line and keeps line numbers consistent', () => {
    const tokens = tokenize('background: Beach_Day\nThe sun rises.');

    expect(tokens).toEqual([
      tok(1, 'Beach_Day', TokenType.Background),
      tok(2, 'The sun rises.', TokenType.Prose),
      tok(3, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('throws an error when a background has no name', () => {
    expect(() => tokenize('background:')).toThrow(
      errors.formatError(ErrorKind.MissingBackgroundName, 1).message,
    );
  });

  it('throws an error when a background only has spaces after the colon', () => {
    expect(() => tokenize('background:    ')).toThrow(
      errors.formatError(ErrorKind.MissingBackgroundName, 1).message,
    );
  });

  // ---------- Enter and Exit ----------

  it('creates an Enter token with the character name', () => {
    const tokens = tokenize('(enter Alice)');

    expect(tokens).toEqual([tok(1, 'Alice', TokenType.Enter), tok(2, 'EndOfFile', TokenType.EOF)]);
  });

  it('creates an Exit token with the character name', () => {
    const tokens = tokenize('(exit Grandpa)');

    expect(tokens).toEqual([tok(1, 'Grandpa', TokenType.Exit), tok(2, 'EndOfFile', TokenType.EOF)]);
  });

  it('recognises ENTER and EXIT regardless of case and supports multi-word names', () => {
    const tokens = tokenize('(ENTER Captain Jack)\n(EXIT Old Man)');

    expect(tokens).toEqual([
      tok(1, 'Captain Jack', TokenType.Enter),
      tok(2, 'Old Man', TokenType.Exit),
      tok(3, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('keeps line numbers consistent after enter and exit lines', () => {
    const tokens = tokenize('(enter Alice)\nThe sun rises.\n(exit Alice)');

    expect(tokens).toEqual([
      tok(1, 'Alice', TokenType.Enter),
      tok(2, 'The sun rises.', TokenType.Prose),
      tok(3, 'Alice', TokenType.Exit),
      tok(4, 'EndOfFile', TokenType.EOF),
    ]);
  });

  it('throws an error when closing parenthesis is missing', () => {
    expect(() => tokenize('(enter Alice')).toThrow(
      errors.formatError(ErrorKind.MissingClosingParen, 1).message,
    );
  });

  it('throws an error when parentheses are empty', () => {
    expect(() => tokenize('()')).toThrow(
      errors.formatError(ErrorKind.MalformedEnterOrExit, 1).message,
    );
  });

  it('throws an error when character name is missing after enter or exit', () => {
    expect(() => tokenize('(enter)')).toThrow(
      errors.formatError(ErrorKind.MalformedEnterOrExit, 1).message,
    );

    expect(() => tokenize('(exit   )')).toThrow(
      errors.formatError(ErrorKind.MalformedEnterOrExit, 1).message,
    );
  });

  it('throws an error when the keyword inside parentheses is not enter or exit', () => {
    expect(() => tokenize('(jump Alice)')).toThrow(
      errors.formatError(ErrorKind.MalformedEnterOrExit, 1).message,
    );
  });

  it('throws an error when dialogue is cut off by an enter or exit statement', () => {
    expect(() => tokenize('Grandpa: "Hello\n(enter Alice)')).toThrow(
      errors.formatError(
        ErrorKind.UnterminatedDialogue,
        1,
        'choice:',
        '->',
        '#',
        'end',
        '(',
        'background:',
      ).message,
    );
  });
});
