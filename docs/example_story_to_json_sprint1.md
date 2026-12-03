# Sample Story

This is a sample script and the story JSON the writer turns it into. It uses most of the scripting language:

- prose (any line that isn't anything else)
- dialogue (`Name: "what they say"`, where the name has to be one of the story's characters)
- choices (`Choice:` followed by one `option text -> flag name` per line)
- flags (`# flag name`, a place a choice can jump to)
- ending the story (`END`)

The one part it doesn't use is a goto line, `-> flag name` on a line of its own, which jumps straight to that flag. It becomes a `goto_line` entry.

The same script is in `src/scripting_language/examples/stories.ts` (`simpleStory`), and `script_to_json.integration.spec.ts` checks that it still turns into exactly this JSON. See [Story Script JSON](./story-json.md) for what each part of the JSON means.

#### Example Input

**To try it in the writer:** a new story only starts with Arthur, Paul and Krupal as characters, so first add **Lara** and **Carsten** in **Characters**. Otherwise you'll get an error saying Lara isn't one of the story's characters.

```
Team Beluga arrives at the classroom on time for their meeting with Lauren.

Arthur: "Good morning Lauren, welcome to Interactive fiction!"
Paul: "We worked very hard on this, Adejare and I got zero sleep!"
Adejare looks at you with sleepless eyes.
Krupal: "Wake up dude.."

Choice:
Ignore the group -> end of presentation
Say goodmorning -> continue presentation
Immediately give the group an A -> The correct option

# end of presentation
The group looks worried that you are unresponsive and calls medical.
END


# continue presentation
Lara: "Thank goodness this isn’t a carpooling app am I right?"

Carsten:"We literally had that same idea Lara… We aren’t any better."

Choice:
Give team Beluga an F -> fight lara
Give team Beluga an A -> the correct option

# fight lara
Lara: "Hey! You can’t do that! I have to fight you now."
You get into a physical altercation with Lara..
You win without a scratch.
END

# the correct option
Everyone celebrates.

Colin wakes up. It was all a dream
END
```

A few things to notice:

- Flag names don't care about capitals, so `-> The correct option` jumps to `# the correct option`. They're saved in lowercase.
- Blank lines are ignored and flags don't become lines, so `line_id`s have no gaps.
- `characters` is empty below because the script doesn't list characters. They come from the writer's Characters popup, and the backend fills them in when the reader loads the chapter.

#### Example Output

This is what the scripting language makes from the script, with `title`, `author` and `story_id` filled in from the story. When the writer saves a chapter, it sends the `story` part to the backend.

```json
{
  "title": "Team Beluga's Presentation",
  "author": "teambeluga",
  "story_id": "000000000000000000000000",
  "characters": {},
  "story": {
    "flags": {
      "end of presentation": {
        "line_id": 6
      },
      "continue presentation": {
        "line_id": 8
      },
      "fight lara": {
        "line_id": 11
      },
      "the correct option": {
        "line_id": 15
      }
    },
    "variables": [],
    "lines": [
      {
        "line_id": 0,
        "prose": {
          "text": {
            "words": [
              "Team",
              "Beluga",
              "arrives",
              "at",
              "the",
              "classroom",
              "on",
              "time",
              "for",
              "their",
              "meeting",
              "with",
              "Lauren."
            ]
          },
          "text_color": null
        }
      },
      {
        "line_id": 1,
        "dialogue": {
          "name": "Arthur",
          "portrait": "default",
          "text": {
            "words": ["Good", "morning", "Lauren,", "welcome", "to", "Interactive", "fiction!"]
          },
          "text_color": null
        }
      },
      {
        "line_id": 2,
        "dialogue": {
          "name": "Paul",
          "portrait": "default",
          "text": {
            "words": [
              "We",
              "worked",
              "very",
              "hard",
              "on",
              "this,",
              "Adejare",
              "and",
              "I",
              "got",
              "zero",
              "sleep!"
            ]
          },
          "text_color": null
        }
      },
      {
        "line_id": 3,
        "prose": {
          "text": {
            "words": ["Adejare", "looks", "at", "you", "with", "sleepless", "eyes."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 4,
        "dialogue": {
          "name": "Krupal",
          "portrait": "default",
          "text": {
            "words": ["Wake", "up", "dude.."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 5,
        "choice": [
          {
            "goto_line": 6,
            "option_body": "Ignore the group",
            "condition": null
          },
          {
            "goto_line": 8,
            "option_body": "Say goodmorning",
            "condition": null
          },
          {
            "goto_line": 15,
            "option_body": "Immediately give the group an A",
            "condition": null
          }
        ]
      },
      {
        "line_id": 6,
        "prose": {
          "text": {
            "words": [
              "The",
              "group",
              "looks",
              "worried",
              "that",
              "you",
              "are",
              "unresponsive",
              "and",
              "calls",
              "medical."
            ]
          },
          "text_color": null
        }
      },
      {
        "line_id": 7,
        "end": true
      },
      {
        "line_id": 8,
        "dialogue": {
          "name": "Lara",
          "portrait": "default",
          "text": {
            "words": [
              "Thank",
              "goodness",
              "this",
              "isn’t",
              "a",
              "carpooling",
              "app",
              "am",
              "I",
              "right?"
            ]
          },
          "text_color": null
        }
      },
      {
        "line_id": 9,
        "dialogue": {
          "name": "Carsten",
          "portrait": "default",
          "text": {
            "words": [
              "We",
              "literally",
              "had",
              "that",
              "same",
              "idea",
              "Lara…",
              "We",
              "aren’t",
              "any",
              "better."
            ]
          },
          "text_color": null
        }
      },
      {
        "line_id": 10,
        "choice": [
          {
            "goto_line": 11,
            "option_body": "Give team Beluga an F",
            "condition": null
          },
          {
            "goto_line": 15,
            "option_body": "Give team Beluga an A",
            "condition": null
          }
        ]
      },
      {
        "line_id": 11,
        "dialogue": {
          "name": "Lara",
          "portrait": "default",
          "text": {
            "words": [
              "Hey!",
              "You",
              "can’t",
              "do",
              "that!",
              "I",
              "have",
              "to",
              "fight",
              "you",
              "now."
            ]
          },
          "text_color": null
        }
      },
      {
        "line_id": 12,
        "prose": {
          "text": {
            "words": ["You", "get", "into", "a", "physical", "altercation", "with", "Lara.."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 13,
        "prose": {
          "text": {
            "words": ["You", "win", "without", "a", "scratch."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 14,
        "end": true
      },
      {
        "line_id": 15,
        "prose": {
          "text": {
            "words": ["Everyone", "celebrates."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 16,
        "prose": {
          "text": {
            "words": ["Colin", "wakes", "up.", "It", "was", "all", "a", "dream"]
          },
          "text_color": null
        }
      },
      {
        "line_id": 17,
        "end": true
      }
    ]
  }
}
```
