import { ChoiceOption, Line, StoryJSON } from '../../models/story.ts';

// The JSON each example story should turn into, written out by hand so it can be checked in a review.
// Read each list top to bottom next to the story: flags don't become lines, so lineIds skip nothing.

// ---------- Helpers to keep the expected lines short ----------

//splits the expected sentence into words, so write it with single spaces between words
function words(text: string) {
  return { words: text.split(' ') };
}

function proseLine(lineId: number, text: string): Line {
  return { line_id: lineId, prose: { text: words(text), text_color: null } };
}

// no emotion is named in these stories, so every portrait is null
function dialogueLine(lineId: number, name: string, text: string): Line {
  return {
    line_id: lineId,
    dialogue: { name, portrait: null, text: words(text), text_color: null },
  };
}

function option(gotoLine: number, optionBody: string): ChoiceOption {
  return { goto_line: gotoLine, option_body: optionBody, condition: null };
}

function choiceLine(lineId: number, options: ChoiceOption[]): Line {
  return { line_id: lineId, choice: options };
}

function endLine(lineId: number): Line {
  return { line_id: lineId, end: true };
}

// ---------- simpleStory ----------

export const simpleStoryExpected: StoryJSON['story'] = {
  flags: {
    'end of presentation': { line_id: 6 },
    'continue presentation': { line_id: 8 },
    'fight lara': { line_id: 11 },
    'the correct option': { line_id: 15 },
  },
  variables: [],
  lines: [
    proseLine(0, 'Team Beluga arrives at the classroom on time for their meeting with Lauren.'),
    dialogueLine(1, 'Arthur', 'Good morning Lauren, welcome to Interactive fiction!'),
    dialogueLine(2, 'Paul', 'We worked very hard on this, Adejare and I got zero sleep!'),
    proseLine(3, 'Adejare looks at you with sleepless eyes.'),
    dialogueLine(4, 'Krupal', 'Wake up dude..'),
    choiceLine(5, [
      option(6, 'Ignore the group'),
      option(8, 'Say goodmorning'),
      option(15, 'Immediately give the group an A'), //"The correct option" matches regardless of case
    ]),
    // # end of presentation
    proseLine(6, 'The group looks worried that you are unresponsive and calls medical.'),
    endLine(7),
    // # continue presentation
    dialogueLine(8, 'Lara', 'Thank goodness this isn’t a carpooling app am I right?'),
    dialogueLine(9, 'Carsten', 'We literally had that same idea Lara… We aren’t any better.'),
    choiceLine(10, [option(11, 'Give team Beluga an F'), option(15, 'Give team Beluga an A')]),
    // # fight lara
    dialogueLine(11, 'Lara', 'Hey! You can’t do that! I have to fight you now.'),
    proseLine(12, 'You get into a physical altercation with Lara..'),
    proseLine(13, 'You win without a scratch.'),
    endLine(14),
    // # the correct option
    proseLine(15, 'Everyone celebrates.'),
    proseLine(16, 'Colin wakes up. It was all a dream'),
    endLine(17),
  ],
};

// ---------- tresspassing ----------

export const tresspassingExpected: StoryJSON['story'] = {
  flags: {
    accept_it: { line_id: 14 },
    one_more_cast: { line_id: 16 },
  },
  variables: [],
  lines: [
    dialogueLine(0, 'Grandpa', 'You got written permission to fish here?'),
    dialogueLine(1, 'Fisherman', 'Huh?'),
    dialogueLine(2, 'Grandpa', 'Written permission from Trey Taylor.'),
    dialogueLine(3, 'Fisherman', 'Trey Taylor?'),
    dialogueLine(4, 'Grandpa', 'Crew Tractor.'),
    dialogueLine(5, 'Fisherman', 'Oh, Crew Tractor.'),
    dialogueLine(6, 'Grandpa', 'He, who, uh, who told you you could fish here?'),
    dialogueLine(7, 'Fisherman', 'Man, I thought it was state property.'),
    dialogueLine(8, 'Grandpa', 'State?'),
    dialogueLine(9, 'Fisherman', 'Yeah.'),
    dialogueLine(10, 'Grandpa', 'This?'),
    dialogueLine(11, 'Fisherman', 'Yeah.'),
    dialogueLine(
      12,
      'Grandpa',
      "State? Hit the road, dude. This ain't no state property. This is priiiivvaate prooopeeerrtyyy.",
    ),
    choiceLine(13, [option(14, 'Accept it'), option(16, 'Ask to finish your last cast')]),
    // # accept_it
    dialogueLine(14, 'Fisherman', 'Oh, okay.'),
    endLine(15),
    // # one_more_cast
    dialogueLine(16, 'Fisherman', 'Can I at least finish this last cast?'),
    dialogueLine(17, 'Grandpa', 'One cast.'),
    proseLine(18, 'You cast and haul a giant catfish onto the grass.'),
    dialogueLine(19, 'Grandpa', "Well I'll be. Come back Saturday, and bring two rods."),
    endLine(20),
  ],
};
