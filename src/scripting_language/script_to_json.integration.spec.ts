import Parser from './parser.ts';
import { speakersOf, toJSON } from './to_json.ts';
import { simpleStory, tresspassing } from './examples/stories.ts';
import { StoryInfo, StoryJSON } from '../models/story.ts';
import { simpleStoryExpected, tresspassingExpected } from './examples/script_to_json.expected.ts';

// Integration tests: a whole script goes through every stage (lexer -> parser -> toJSON)
// the unit specs check each feature, these check that real stories come out the other end correctly

//info for toJSON call, values don't matter for these tests
const info: StoryInfo = {
  title: 'Test Story',
  author: 'test-author',
  story_id: 'test-id',
};

//runs a script through the whole pipeline (lexer -> parser -> toJSON)
//new Parser each time since it remembers the last speaker.
//everyone who speaks counts as a character, these tests are about the parsing not the characters
function scriptToJson(source: string, info: StoryInfo): StoryJSON {
  const ast = new Parser().produceAST(source);
  return toJSON(ast, info, speakersOf(ast));
}

// ---------- Example stories ----------
// simpleStory and tresspassing come from examples/stories.ts (the same ones test_parser.ts prints)

//story name, script, and the JSON it should turn into (see script_to_json.expected.ts)
const stories: [string, string, StoryJSON['story']][] = [
  ['simple_story', simpleStory, simpleStoryExpected],
  ['tresspassing', tresspassing, tresspassingExpected],
];

describe('script -> JSON (integration)', () => {
  it.each(stories)('%s converts to the expected JSON', (_, script, expected) => {
    expect(scriptToJson(script, info)).toEqual({ ...info, characters: {}, story: expected });
  });
});
