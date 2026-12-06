// Centralized class to track all error messages
// error-line.ts uses this class to track error line numbers

export enum ErrorKind {
  // lexer.ts
  MissingChoiceText = 'missing_choice_text',
  MissingChoiceDestination = 'missing_choice_destination',
  NoChoicesProvided = 'no_choices_provided',
  MissingFlagName = 'missing_flag_name',
  MissingGotoDestination = 'missing_goto_destination',
  MissingOpenQuotation = 'missing_open_quotation',
  UnterminatedDialogue = 'unterminated_dialogue',
  MissingEmotion = 'missing_emotion',
  EmotionWithoutSpeaker = 'emotion_without_speaker',
  MissingClosingParen = 'missing_closing_parentheses',
  MalformedEnterOrExit = 'malformed_enter_or_exit',
  MissingBackgroundName = 'missing_background_name',

  // parser.ts
  UnexpectedToken = 'unexpected_token',
  DialogueMissingSpeaker = 'dialogue_missing_speaker',
  ChoiceOptionMissingDestination = 'choice_option_missing_destination',
  TooManyChoiceOptions = 'too_many_choice_options',

  // to_json.ts
  FlagAlreadyExists = 'flag_already_exists',
  FlagDoesNotExist = 'flag_does_not_exist',
  CharacterDoesNotExist = 'character_does_not_exist',
  BackgroundDoesNotExist = 'background_does_not_exist',
}

const messageTemplates: Record<ErrorKind, (line: number, ...details: string[]) => string> = {
  // lexer.ts
  [ErrorKind.MissingChoiceText]: (line) =>
    `Line ${line} is missing choice text. Choice syntax: choice text -> destination flag`,
  [ErrorKind.MissingChoiceDestination]: (line) =>
    `Line ${line} has a choice missing a destination. Choice syntax: choice text -> destination flag`,
  [ErrorKind.MissingFlagName]: (line) =>
    `Line ${line} has a flag with no name. flag syntax: # flag name`,
  [ErrorKind.MissingGotoDestination]: (line) =>
    `Line ${line} has a goto without a destination. Goto syntax: -> destination name`,
  [ErrorKind.MissingOpenQuotation]: (line) =>
    `Line ${line} is missing quotation marks. Dialogue syntax: Character name: "dialogue"`,
  [ErrorKind.UnterminatedDialogue]: (line, ...reservedStatements: string[]) =>
    `Line ${line} has dialogue that is missing a closing quotation mark. Also make sure no dialogue line begins with reserved statements: '${reservedStatements.join(', ')}'`,
  [ErrorKind.NoChoicesProvided]: (line) =>
    `Line ${line} starts a choice block but has zero choices, please add choices. Choice syntax: choice text -> destination flag'`,
  [ErrorKind.MissingEmotion]: (line) =>
    `Line ${line} starts a dialogue and expects an emotion after "is", please add an emotion or remove "is". Emotion syntax: Character name is emotion: "dialogue"'`,
  [ErrorKind.EmotionWithoutSpeaker]: (line) =>
    `Line ${line} starts a dialogue and expects a character name preceeding "is", please add a name or remove "is" and emotion. Emotion syntax: Character name is emotion: "dialogue"'`,
  [ErrorKind.MissingClosingParen]: (line) =>
    `Line ${line} starts a Enter/Exit scene action but is missing a closing parentheses. Enter/Exit syntax: (enter Character_Name) OR (exit Character_name)'`,
  [ErrorKind.MalformedEnterOrExit]: (line) =>
    `Line ${line} starts a Enter/Exit scene action but is malformed, please refer to the valid syntax. Enter/Exit syntax: (enter Character_Name) OR (exit Character_name)'`,
  [ErrorKind.MissingBackgroundName]: (line) =>
    `Line ${line} starts a background change but no background name is provided, please add a background name. Background syntax: background: background name'`,

  // parser.ts
  [ErrorKind.UnexpectedToken]: (line, token) => `Line ${line} has an unexpected token: '${token}'`,
  [ErrorKind.DialogueMissingSpeaker]: (line) =>
    `Line ${line} has a dialogue but no speaker. Dialogue syntax: Character name: "dialogue"`,
  [ErrorKind.ChoiceOptionMissingDestination]: (line, token, option) =>
    `Line ${line} has an unexpected token: '${token}'\nNo destination provided for choice option: '${option}'`,
  [ErrorKind.TooManyChoiceOptions]: (line, token, option, max) =>
    `Line ${line} has an unexpected token: '${token}'\nToo many options, maximum of '${max}' options per choice: '${option}'`,

  // to_json.ts
  [ErrorKind.FlagAlreadyExists]: (line) => `Line ${line} has a Flag that already exists`,
  [ErrorKind.FlagDoesNotExist]: (line) => `Line ${line} has a goto with a flag that does not exist`,
  [ErrorKind.CharacterDoesNotExist]: (line, name) =>
    `Line ${line} has dialogue by '${name}', who isn't one of the story's characters. Add them in Characters, or check the spelling and capital letters`,
  [ErrorKind.BackgroundDoesNotExist]: (line, name) =>
    `Line ${line} shows the background '${name}', which isn't one of the story's backgrounds. Add it in Backgrounds, or check the spelling`,
};

// the error the lexer, parser and to_json throw instead of a plain Error.
// the message comes from messageTemplates, and line is stored as an integer so
// error-line.ts can read it without parsing the text
export class ScriptError extends Error {
  readonly kind: ErrorKind;
  readonly line: number;

  constructor(kind: ErrorKind, line: number, ...details: string[]) {
    super(messageTemplates[kind](line, ...details));
    this.name = 'ScriptError';
    this.kind = kind;
    this.line = line;
    // keeps instanceof ScriptError working when the code is compiled to older targets
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// the one place the lexer, parser and to_json get their errors from, and where
// error-line.ts reads the line number back out of them
export class ErrorMessageManager {
  // builds the error for a kind, the message text comes from messageTemplates
  formatError(kind: ErrorKind, line: number, ...details: string[]): ScriptError {
    return new ScriptError(kind, line, ...details);
  }

  // the line number of a ScriptError, or null for any other error (e.g. a plain Error)
  lineOf(error: unknown): number | null {
    return error instanceof ScriptError ? error.line : null;
  }
}
