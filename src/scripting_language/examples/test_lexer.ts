import { tokenize } from '../lexer.ts';
import { simpleStory, tresspassing } from './stories.ts';

function main() {
  console.log(tokenize(simpleStory));
  console.log(tokenize(tresspassing));
}

main();
