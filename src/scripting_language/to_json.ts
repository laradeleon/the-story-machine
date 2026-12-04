// takes an AST from the parser and converts it to JSON
import { StoryNode } from './ast.ts';
import { StoryInfo, StoryJSON, Text } from '../models/story.ts';
import { ErrorKind, ErrorMessageManager } from './error_message_manager.ts';

const errors = new ErrorMessageManager();

// ---------- Main function ----------

// characterNames are the story's characters (from the Characters popup). every dialogue speaker
// has to be one of them exactly as written, the backend turns the chapter away otherwise
export function toJSON(
  story: StoryNode,
  info: StoryInfo,
  characterNames: readonly string[],
): StoryJSON {
  const characters = new Set(characterNames);

  // TODO step 1: work out which line_id each flag points to (see findFlags)
  // why first? a choice can jump to a flag further down the story
  const flags: Map<string, number> = findFlags(story);

  const result: StoryJSON = {
    ...info,
    characters: {}, //placeholder for now
    story: {
      flags: {},
      variables: [], //placeholder for now
      lines: [],
    },
  };

  //sets the flags
  for (const [name, lineId] of flags) {
    result.story.flags[name] = { line_id: lineId };
  }

  //goes through each node, and creates the appropriate JSON Structure.
  for (const node of story.body) {
    switch (node.kind) {
      case 'ProseNode':
        result.story.lines.push({
          line_id: result.story.lines.length,
          prose: {
            text: toText(node.text),
            text_color: null,
          },
        });
        break;

      case 'DialogueNode': {
        if (!characters.has(node.speaker)) {
          throw errors.formatError(ErrorKind.CharacterDoesNotExist, node.lineNumber, node.speaker);
        }

        //the parser uses 'none' for a speaker who hasn't been given an emotion yet
        let portrait: string;
        if (node.emotion === 'none') {
          portrait = 'default';
        } else {
          portrait = node.emotion;
        }

        result.story.lines.push({
          line_id: result.story.lines.length,
          dialogue: {
            name: node.speaker,
            portrait: portrait,
            text: toText(node.text),
            text_color: null,
          },
        });
        break;
      }

      case 'EndNode':
        result.story.lines.push({
          line_id: result.story.lines.length,
          end: true,
        });
        break;

      case 'ChoiceNode':
        result.story.lines.push({
          line_id: result.story.lines.length,
          choice: node.options.map((option) => ({
            goto_line: resolveFlag(flags, option.destination, option.lineNumber),
            option_body: option.text,
            condition: null,
          })),
        });
        break;

      case 'GotoNode':
        result.story.lines.push({
          line_id: result.story.lines.length,
          goto_line: resolveFlag(flags, node.destination, node.lineNumber),
        });
        break;

      case 'BackgroundNode':
        result.story.lines.push({
          line_id: result.story.lines.length,
          background: node.background,
        });
        break;

      case 'EnterNode':
        if (!characters.has(node.character)) {
          throw errors.formatError(
            ErrorKind.CharacterDoesNotExist,
            node.lineNumber,
            node.character,
          );
        }
        result.story.lines.push({
          line_id: result.story.lines.length,
          enter: node.character,
        });
        break;

      case 'ExitNode':
        if (!characters.has(node.character)) {
          throw errors.formatError(
            ErrorKind.CharacterDoesNotExist,
            node.lineNumber,
            node.character,
          );
        }
        result.story.lines.push({
          line_id: result.story.lines.length,
          exit: node.character,
        });
        break;
    }
  }

  return result;
}

// ---------- Helpers ----------

// every name that speaks in the script, e.g. so tests and examples can allow all of them
export function speakersOf(story: StoryNode): string[] {
  return story.body.flatMap((node) => (node.kind === 'DialogueNode' ? [node.speaker] : []));
}

//returns flag name -> line_id of the line right after the flag
function findFlags(story: StoryNode): Map<string, number> {
  const flags = new Map<string, number>();

  let count = 0;

  for (const node of story.body) {
    if (node.kind == 'FlagNode') {
      //flags can share names
      const name = node.name.toLowerCase();

      //check for duplicate names of flags
      if (flags.has(name)) {
        throw errors.formatError(ErrorKind.FlagAlreadyExists, node.lineNumber);
      }

      flags.set(name, count);
    } else {
      count++;
    }
  }
  return flags;
}

//turns a choice destination (a flag name) into the line_id it jumps to
function resolveFlag(flags: Map<string, number>, destination: string, lineNumber: number): number {
  const result = flags.get(destination.toLowerCase());

  if (result === undefined) {
    throw errors.formatError(ErrorKind.FlagDoesNotExist, lineNumber);
  }

  return result;
}

//turns a line of text into { words: [...] }
function toText(text: string): Text {
  //removes one quote mark  from each edge
  const unquoted = text.trim().replace(/^["“”]|["“”]$/g, '');

  //split on any run of whitespace, and drop empty strings so extra spaces don't create "" words
  const words = unquoted.split(/\s+/).filter((word) => word !== '');

  return { words: words };
}
