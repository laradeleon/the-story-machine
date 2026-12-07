import {
  StoryNode,
  DialogueNode,
  ProseNode,
  BackgroundNode,
  EnterNode,
  ExitNode,
  ChoiceNode,
  ChoiceOptionNode,
  FlagNode,
  EndNode,
  ASTNode,
  GotoNode,
} from './ast.ts';
import { tokenize, Token, TokenType } from './lexer.ts';
import { ErrorKind, ErrorMessageManager } from './error_message_manager.ts';

export const MAX_OPTIONS = 4;

const errors = new ErrorMessageManager();

export default class Parser {
  private tokens: Token[] = [];
  private currentSpeaker: Token | null = null;
  // the emotion named in the speaker prefix just read, given only to the dialogue line right after it.
  // not carried on to later lines: which emotion a character shows depends on the path the reader takes
  private pendingEmotion: string | null = null;

  //checks to see if we got to end of file
  private notEof(): boolean {
    return this.tokens[0].type != TokenType.EOF;
  }

  private at() {
    return this.tokens[0] as Token;
  }

  //pops token at 0 off and returns it
  private pop() {
    const prev = this.tokens.shift() as Token;
    return prev;
  }

  public produceAST(sourceCode: string): StoryNode {
    this.tokens = tokenize(sourceCode);

    const story: StoryNode = {
      kind: 'StoryNode',
      body: [],
      lineNumber: 0, //default line number to start
    };

    //loop to parse till EOF
    while (this.notEof()) {
      story.body.push(this.parseNode());
    }
    return story;
  }

  private parseNode(): ASTNode {
    const token = this.at();

    switch (token.type) {
      case TokenType.Prose:
        return this.parseProse();

      case TokenType.DialogueSpeaker:
        this.switchSpeaker();
        return this.parseNode();

      case TokenType.DialogueText:
        return this.parseDialogue();

      case TokenType.Background:
        return this.parseBackground();

      case TokenType.Enter:
        return this.parseEnter();

      case TokenType.Exit:
        return this.parseExit();

      case TokenType.ChoiceStart:
        return this.parseChoice();

      case TokenType.Flag:
        return this.parseFlag();

      case TokenType.End:
        return this.parseEnd();

      case TokenType.Goto:
        return this.parseGoto();

      default:
        throw errors.formatError(ErrorKind.UnexpectedToken, token.lineNumber, token.value);
    }
  }

  private parseProse(): ProseNode {
    const token = this.pop();
    return { lineNumber: token.lineNumber, kind: 'ProseNode', text: token.value };
  }

  private parseGoto(): GotoNode {
    const token = this.pop();
    return { lineNumber: token.lineNumber, kind: 'GotoNode', destination: token.value };
  }

  private switchSpeaker() {
    const speakerToken = this.pop();
    this.currentSpeaker = speakerToken;
    //need to see if writer assigned this speaker an emotion
    if (this.at().type == TokenType.DialogueEmotion) {
      this.pendingEmotion = this.pop().value;
    } else {
      this.pendingEmotion = null;
    }
  }

  //construct a dialogue node by popping off the speaker token and dialogue text token
  private parseDialogue(): DialogueNode {
    const speakerToken = this.currentSpeaker;
    if (speakerToken == null) {
      throw errors.formatError(ErrorKind.DialogueMissingSpeaker, this.at().lineNumber);
    }

    const dialogueToken = this.pop(); //now the actual dialogue
    const emotion = this.pendingEmotion;
    this.pendingEmotion = null; // the next line by the same speaker keeps whatever they show

    return {
      lineNumber: dialogueToken.lineNumber,
      kind: 'DialogueNode',
      speaker: speakerToken.value,
      emotion: emotion,
      text: dialogueToken.value,
    };
  }

  //construct a choice node by popping off the choice start and adding all the subsequent choice option nodes tokens to its array
  private parseChoice(): ChoiceNode {
    const choiceStartToken = this.pop();
    const chioceOptions: ChoiceOptionNode[] = [];
    let numOptions = 0;
    //loop to parse each option we have for this specific choice
    while (this.at().type == TokenType.ChoiceOption) {
      numOptions++;
      const optionToken = this.pop(); //get the option information
      //check to see if we have a destination for the choice or if we have too many choices
      if (this.at().type != TokenType.Goto) {
        throw errors.formatError(
          ErrorKind.ChoiceOptionMissingDestination,
          this.at().lineNumber,
          this.at().value,
          optionToken.value,
        );
      } else if (numOptions > MAX_OPTIONS) {
        throw errors.formatError(
          ErrorKind.TooManyChoiceOptions,
          this.at().lineNumber,
          this.at().value,
          optionToken.value,
          String(MAX_OPTIONS),
        );
      }

      const optionDestination = this.pop(); //get the choice destination

      chioceOptions.push({
        lineNumber: optionToken.lineNumber,
        kind: 'ChoiceOptionNode',
        text: optionToken.value,
        destination: optionDestination.value,
      });
    }
    return {
      lineNumber: choiceStartToken.lineNumber,
      kind: 'ChoiceNode',
      options: chioceOptions,
    };
  }

  //parse the flag our gotos will go to
  private parseFlag(): FlagNode {
    const token = this.pop();
    return { lineNumber: token.lineNumber, kind: 'FlagNode', name: token.value };
  }

  private parseEnd(): EndNode {
    const token = this.pop();
    return { lineNumber: token.lineNumber, kind: 'EndNode' };
  }

  private parseBackground(): BackgroundNode {
    const token = this.pop();
    return { lineNumber: token.lineNumber, kind: 'BackgroundNode', background: token.value };
  }

  private parseExit(): ExitNode {
    const token = this.pop();
    return { lineNumber: token.lineNumber, kind: 'ExitNode', character: token.value };
  }

  private parseEnter(): EnterNode {
    const token = this.pop();
    return { lineNumber: token.lineNumber, kind: 'EnterNode', character: token.value };
  }
}
