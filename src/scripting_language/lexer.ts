import { ErrorKind, ErrorMessageManager } from './error_message_manager.ts';

const errors = new ErrorMessageManager();

const reservedStatements: string[] = ['choice:', '->', '#', 'end', '(', 'background:']; //keep all lowercase for case insenitivity, these strings can never be used to start dialogue in multiline dialogue
//TokenType: All of the types of data that we want present in our scripting language,
//in this case we want things like characters, dialogue, prose, backgrounds, bgm, etc...
export enum TokenType {
  ChoiceStart, //denoted by "Choice:" ignore case, up to 4 choices
  ChoiceOption,
  DialogueSpeaker,
  DialogueText,
  DialogueEmotion, //used to control shown character portrait with dialogue
  Exit, //used to make characters leave the scene
  Enter, //used to make characters leave the scene
  Background, //used to change the scene background
  Prose,
  Goto,
  Flag, // denoted by "#"
  End,
  EOF,
}

export interface Token {
  lineNumber: number;
  value: string;
  type: TokenType;
}

function token(lineNumber: number, value = '', type: TokenType): Token {
  return { lineNumber, value, type };
}

function extractEmotion(characterString: string, tokens: Token[], lineNum: number): boolean {
  const extraction = characterString.match(/^(.*?)\s*\bis\b\s*(.*)$/); //splits on the word " is " including whitespace
  if (extraction) {
    //error checking here for unexpected emotion syntax
    //if no emotion is provied but "is" keyword was there
    if (!extraction[2]?.trim()) {
      //throw no emotion provided here
      throw errors.formatError(ErrorKind.MissingEmotion, lineNum);
    } else if (!extraction[1]?.trim()) {
      //we tried to set an emotion without a speaker
      throw errors.formatError(ErrorKind.EmotionWithoutSpeaker, lineNum);
    }

    tokens.push(token(lineNum, extraction[1].trim(), TokenType.DialogueSpeaker));
    tokens.push(token(lineNum, extraction[2].trim(), TokenType.DialogueEmotion));
    return true;
  } else {
    return false;
  }
}

//a function to build multi line dialogue
function buildDialogue(
  dialogue: string,
  src: string[],
  origLineNum: number,
): { linesTraversed: number; dialogue: string } {
  //check single line dialogue
  let linesTraversed = 0;

  if (dialogue.endsWith('"') && dialogue.length > 1) {
    return { linesTraversed, dialogue };
  }
  src.shift(); //done with the speaker line, its text is already in dialogue
  linesTraversed++;
  while (true) {
    if (src.length === 0) {
      //at EOF, not good
      throw errors.formatError(ErrorKind.UnterminatedDialogue, origLineNum, ...reservedStatements);
    }

    const currentLine = src[0]; //extract current line

    if (checkReserved(currentLine.toLowerCase()) || checkDialogueStart(currentLine)) {
      //check if we encounter reserved tokens
      throw errors.formatError(ErrorKind.UnterminatedDialogue, origLineNum, ...reservedStatements);
    }

    if (currentLine.endsWith('"')) {
      //at end of dialogue
      if (currentLine.length > 1) {
        dialogue += ' ' + currentLine;
      } else {
        //if we only have a closing quotation, don't add space
        dialogue += currentLine;
      }
      break; //we are done with the dialogue
    }

    linesTraversed++; //only increment here as previous case is incremented by big loop
    if (dialogue === '"') {
      //if we only have an open quote so far, dont add a space
      dialogue += currentLine;
    } else {
      dialogue += ' ' + currentLine; //build dialogue
    }
    src.shift();
  }

  return { linesTraversed, dialogue };
}

//check if the line we are reading starts with a reserved statement(defined at top of file)
function checkReserved(line: string): boolean {
  return reservedStatements.some((statement) => line.trim().toLowerCase().startsWith(statement));
}

//check if this is charcter: dialogue format
function checkDialogueStart(line: string): boolean {
  return /^([A-Za-z][A-Za-z ]*):\s*(.*)$/.test(line.trim());
}

export function tokenize(sourceCode: string): Token[] {
  const tokens = new Array<Token>();
  const src = sourceCode.split('\n'); //split on newline so we get the source code line by line
  let lineNum = 1;
  //loop to tokenize each line
  while (src.length > 0) {
    if (!src[0].trim()) {
      //use .trim() to remove leading and trailing whitespace.
      src.shift();
      lineNum++; //going to next line
      continue; //skips the empty line and restarts loop
    }
    if (!src[0]) {
      src.shift();
      lineNum++; //going to next line
      continue; //skips the empty line and restarts loop
    }

    const lowercaseLine = src[0].toLowerCase().trim(); //make sure we are case insensitive

    if (lowercaseLine.startsWith('//')) {
      src.shift(); //skip right over comment line
    } else if (lowercaseLine.startsWith('background:')) {
      //writer wants to change the background
      const backgroundName = src[0].trim().substring(11).trim();
      if (backgroundName) {
        tokens.push(token(lineNum, backgroundName, TokenType.Background));
        src.shift();
      } else {
        throw errors.formatError(ErrorKind.MissingBackgroundName, lineNum);
      }
    } else if (lowercaseLine.startsWith('choice:')) {
      let numChoices = 0;
      //this line is the start of a choice selection
      tokens.push(token(lineNum++, src.shift(), TokenType.ChoiceStart)); //need lineNum++ since we evaluate choices next and linenumber will not be accurate without updating
      //Now we loop to get each option for this choice
      while (src.length > 0 && src[0].includes('->')) {
        //if the line has a goto, we know it's a choice option, we add the option and the Goto token right after
        const choiceSplit = src[0].split('->').map((str) => str.trim()); //split the choice text and goto token
        if (choiceSplit[0].length <= 0) {
          throw errors.formatError(ErrorKind.MissingChoiceText, lineNum);
        } else if (choiceSplit[1].length <= 0) {
          throw errors.formatError(ErrorKind.MissingChoiceDestination, lineNum);
        }
        tokens.push(token(lineNum, choiceSplit[0], TokenType.ChoiceOption));
        tokens.push(token(lineNum++, choiceSplit[1], TokenType.Goto)); //lineNum++ again
        numChoices++;
        src.shift(); //keep movin since not done in push() this time
      } //when no choices remain, continue back to start of loop to preserve lineNum
      if (numChoices == 0) {
        //user made a choice clause but provided no choices
        throw errors.formatError(ErrorKind.NoChoicesProvided, lineNum - 1);
      }
      continue;
    } else if (lowercaseLine.startsWith('#')) {
      //this line is a flag that we can jump to
      const flagName = src.shift()?.slice(1).trim(); //remove the # and trim to be cleaner
      if (flagName == undefined || flagName?.length <= 0) {
        //check if we have a name
        throw errors.formatError(ErrorKind.MissingFlagName, lineNum);
      }
      tokens.push(token(lineNum, flagName, TokenType.Flag));
    } else if (lowercaseLine.startsWith('(')) {
      //this line contains a enter/exit token: (exit character_name)
      //check clause is closed
      if (!lowercaseLine.endsWith(')')) {
        //throw missing closing paren error
        throw errors.formatError(ErrorKind.MissingClosingParen, lineNum);
      }
      //check proper enter/exit format
      const information = src[0].substring(1, lowercaseLine.length - 1).trim(); //get rid of parentheses
      const actionAndName = information.match(/^(\S*)\s+(.*)$/);

      //make sure non-null match
      if (!actionAndName || !actionAndName[1] || !actionAndName[2]) {
        throw errors.formatError(ErrorKind.MalformedEnterOrExit, lineNum);
      }
      const action = actionAndName[1].toLowerCase();
      const characterName = actionAndName[2];

      //check if allowed action is present
      if (action === 'exit') {
        tokens.push(token(lineNum, characterName, TokenType.Exit));
      } else if (action === 'enter') {
        tokens.push(token(lineNum, characterName, TokenType.Enter));
      } else {
        throw errors.formatError(ErrorKind.MalformedEnterOrExit, lineNum);
      }
      src.shift(); //move array forward in happy path
    } else if (lowercaseLine == 'end') {
      //this line is an END token if the whole line is "END/end"
      tokens.push(token(lineNum, src.shift(), TokenType.End));
    } else if (lowercaseLine.startsWith('->')) {
      //this line is a standalone goto token if the line starts with '->'
      const cleanedToken = src[0].slice(2).trim();
      if (cleanedToken?.length <= 0) {
        //check if we have a destination
        throw errors.formatError(ErrorKind.MissingGotoDestination, lineNum);
      }
      tokens.push(token(lineNum, cleanedToken, TokenType.Goto));
      src.shift();
    } else if (lowercaseLine.startsWith('"')) {
      //this line is dialogue but now we need to look for the ending line.
      const dialogue = src[0]; //start the dialogue line
      const originalLineNum = lineNum;
      //function to build dialogue line
      const { linesTraversed, dialogue: completeDialogue } = buildDialogue(
        dialogue,
        src,
        originalLineNum,
      );
      lineNum += linesTraversed;
      tokens.push(token(originalLineNum, completeDialogue, TokenType.DialogueText));
      src.shift();
    } else {
      //we want to check now that its dialogue by ensuring it follows dialogue format of: Colin: "heyo guys"
      const dialogueMatch = src[0].match(/^([A-Za-z][A-Za-z ]*):\s*(.*)$/);
      if (dialogueMatch) {
        if (dialogueMatch && !dialogueMatch[2]) {
          //no dialogue text provided, this is only a speaker switch
          if (extractEmotion(dialogueMatch[1].trim(), tokens, lineNum) == false) {
            tokens.push(token(lineNum, dialogueMatch[1].trim(), TokenType.DialogueSpeaker));
          }
          src.shift();
        } else {
          //we have some dialogue
          if (extractEmotion(dialogueMatch[1].trim(), tokens, lineNum) == false) {
            tokens.push(token(lineNum, dialogueMatch[1].trim(), TokenType.DialogueSpeaker));
          }

          if (!dialogueMatch[2].startsWith('"')) {
            //make sure open quotations are used
            throw errors.formatError(ErrorKind.MissingOpenQuotation, lineNum);
          }

          const originalLineNum = lineNum;
          const { linesTraversed, dialogue: completeDialogue } = buildDialogue(
            dialogueMatch[2],
            src,
            originalLineNum,
          );

          lineNum += linesTraversed;
          tokens.push(token(originalLineNum, completeDialogue, TokenType.DialogueText));
          src.shift();
        }
      } else {
        //if all checks fail, then the line MUST be prose
        tokens.push(token(lineNum, src.shift(), TokenType.Prose));
      }
    }

    lineNum++; //going to next line
  }
  tokens.push(token(lineNum, 'EndOfFile', TokenType.EOF));
  return tokens;
}
