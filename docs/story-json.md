# Story Script JSON

This is the format a chapter of a story is written in. The writer page turns the author's script into it (see `src/scripting_language/`), the backend checks and saves it, and the reader page plays it. The types are in `src/models/story.ts`.

---

## 1. Shape

This is what the backend sends the reader for one chapter (`GET /api/v1/story/:storyId/chapter/:chapterId`, inside the usual `{ success, message, data }`). It has seven fields at the top level: `title`, `author`, `story_id`, `chapter_id` and `chapter_name` say which story and chapter this is, `characters` lists all characters in the story and then `story` holds the chapter's content itself.

| Part                          | What it is                                                                                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`, `author`, `story_id` | Which story this is and who wrote it. `author` is the author's username.                                                                                              |
| `chapter_id`, `chapter_name`  | Which chapter this is. The reader shows `chapter_name` on the chapter's first page.                                                                                   |
| `characters`                  | All the characters in the story, keyed by name, with their emotions. Dialogue lines refer to these by name. The author sets them up in the writer's Characters popup. |
| `story`                       | The chapter's content. It's just a box holding the three things below. This is the part the writer sends when it saves a chapter.                                     |
| `story.lines`                 | **The actual content in order.** Every sentence and choice in the order they appear in the chapter. The reader walks through this list from the top.                  |
| `story.flags`                 | Bookmarks: a name for a place in `lines`, like "Morning starts at `line_id` 15". Flag names are saved in lowercase.                                                   |
| `story.variables`             | For a later feature where the story remembers things, like "the cat is dead" and only shows some choices if they're true. Always `[]` for now.                        |

See [section 4](#4-full-example) for a complete chapter.

```json
{
  "title": "The Lion at the Door",
  "author": "username",
  "story_id": "6650f1c2a1b2c3d4e5f60718",
  "chapter_id": "6650f1c2a1b2c3d4e5f60719",
  "chapter_name": "Chapter 1",
  "characters": {
    "Dave": {
      "name": "Dave",
      "description": null,
      "emotions": [
        { "emotion": "default", "portrait_x": null, "portrait_y": null },
        { "emotion": "thinking", "portrait_x": null, "portrait_y": null },
        { "emotion": "angry", "portrait_x": null, "portrait_y": null }
      ]
    }
  },
  "story": {
    "flags": {
      "Morning": { "line_id": 15 }
    },
    "variables": [],
    "lines": [
      {
        "line_id": 0,
        "prose": {
          "text": { "words": ["The", "fire", "had", "burned", "down", "to", "embers."] },
          "text_color": null
        }
      }
    ]
  }
}
```

Portrait positions and text colour are always `null` for now. The backend doesn't store portraits yet (see below).

---

## 2. Entries in `lines`

These are the kinds of entries that can be in `lines`: `dialogue`, `prose`, `choice`, `background`, `enter`, `exit`, `goto_line` and `end`.

The scripting language can write all of them and the reader plays all of them (see [section 3](#3-how-the-reader-plays-it)), but the backend may not accept `enter` and `exit` yet.

Every entry also has a `line_id`: its position in `lines`, starting from 0. `goto_line` and `flags` point to these numbers, so you can always see where a jump goes.

### `dialogue`

```json
{
  "line_id": 9,
  "dialogue": {
    "name": "Dave",
    "portrait": "angry",
    "text": { "words": ["Whatever", "you", "are,", "leave", "us", "alone!"] },
    "text_color": null
  }
}
```

`name` is a key into `characters`, and the backend turns a chapter away if the speaker isn't one of the story's characters. `portrait` is the name of one of that character's emotions, picked in the script with `Dave is angry: "..."`. It's only set on the line that names the emotion, and is `null` on every other dialogue line. The reader keeps showing a character's last emotion until a line names a new one, following the path the reader actually takes, so an emotion set on a branch they didn't pick never shows. A character shows `"default"` until one is given. The reader saves each character's last emotion with their reading progress.

Each emotion the backend sends has:

- `emotion`: its name, such as `"angry"`. Every character has a `"default"` one.
- `portrait_x` and `portrait_y`: where the portrait goes. Always `null` for now.

In the writer's Characters popup, authors can already add a picture to each emotion and move and zoom it. The picture is uploaded (`POST /story/:id/asset`) as soon as it's added, but which emotion it belongs to and its position are only saved in the author's browser (IndexedDB) for now, because the backend doesn't store them yet. Once it does, each emotion will also have `image_url` (the uploaded picture's url, or `null`), `portrait_x` and `portrait_y` (how far the picture is moved, as a % of the picture area, from `-100` to `100`) and `zoom` (how big it is, as a %, from `50` to `300`).

### `prose`

```json
{
  "line_id": 3,
  "prose": { "text": { "words": ["He", "pulled", "his", "coat", "tighter."] }, "text_color": null }
}
```

### `choice`

```json
{
  "line_id": 7,
  "choice": [
    { "goto_line": 8, "option_body": "Open the door", "condition": null },
    { "goto_line": 12, "option_body": "Hide under the table", "condition": null }
  ]
}
```

### `background`

```json
{ "line_id": 8, "background": "Cabin door" }
```

The name of one of the story's backgrounds from the writer's Backgrounds popup, picked in the script with `background: Cabin door`. It's matched ignoring capital letters and spaces at either end, and Preview and Publish stop with an error if no background has that name.

### `enter` and `exit`

```json
{ "line_id": 1, "enter": "Dave" }
```

```json
{ "line_id": 14, "exit": "Dave" }
```

A character coming on or going off the scene. Like a dialogue's `name`, it has to be one of the story's characters.

### `goto_line`

```json
{ "line_id": 11, "goto_line": 15 }
```

### `end`

```json
{ "line_id": 17, "end": true }
```

---

## 3. How the reader plays it

The reader first shows a page with the `chapter_name`, then starts at `lines[0]`. Depending on what the type is:

| Entry        | What the reader does                                                                                                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prose`      | Show `words` joined with spaces and wait for a click or Space/Enter, then go to the next line.                                                                                                      |
| `dialogue`   | Show `name` and `words` joined with spaces, and wait. Then go to the next line.                                                                                                                     |
| `choice`     | Show the line just before it again, with each `option_body` under it as a button. Wait for one to be clicked (or its number pressed), then go to that option's `goto_line`.                         |
| `background` | Show the picture of the background with that name (from the writer's Backgrounds popup, matched ignoring case and spaces at either end) behind everything, and go to the next line without waiting. |
| `enter`      | Bring that character on screen, showing their current emotion's picture, and go to the next line without waiting.                                                                                   |
| `exit`       | Take that character off screen, and go to the next line without waiting.                                                                                                                            |
| `goto_line`  | Go straight to that line without waiting.                                                                                                                                                           |
| `end`        | Show the ending screen. If the story has another chapter, it offers to go on to it.                                                                                                                 |

Going past the last line also shows the ending screen. The reader remembers which chapter and line each reader is on, so opening the story again carries on from there.

---

## 4. Full example

This is a complete chapter, written out as the JSON the reader would receive. It shows every kind of entry. For now `background` pictures only show in Preview, as the backend doesn't store backgrounds yet.

```json
{
  "title": "The Lion at the Door",
  "author": "mock-author",
  "story_id": "6650f1c2a1b2c3d4e5f60718",
  "chapter_id": "6650f1c2a1b2c3d4e5f60719",
  "chapter_name": "Chapter 1",
  "characters": {
    "Dave": {
      "name": "Dave",
      "description": null,
      "emotions": [
        {
          "emotion": "default",
          "portrait_x": null,
          "portrait_y": null
        },
        {
          "emotion": "thinking",
          "portrait_x": null,
          "portrait_y": null
        },
        {
          "emotion": "angry",
          "portrait_x": null,
          "portrait_y": null
        },
        {
          "emotion": "happy",
          "portrait_x": null,
          "portrait_y": null
        }
      ]
    },
    "Cindy": {
      "name": "Cindy",
      "description": null,
      "emotions": [
        {
          "emotion": "default",
          "portrait_x": null,
          "portrait_y": null
        },
        {
          "emotion": "thinking",
          "portrait_x": null,
          "portrait_y": null
        },
        {
          "emotion": "worried",
          "portrait_x": null,
          "portrait_y": null
        }
      ]
    }
  },
  "story": {
    "flags": {
      "Face the lion": {
        "line_id": 8
      },
      "Hide": {
        "line_id": 12
      },
      "Morning": {
        "line_id": 15
      }
    },
    "variables": [],
    "lines": [
      {
        "line_id": 0,
        "background": "Cabin interior"
      },
      {
        "line_id": 1,
        "prose": {
          "text": {
            "words": ["The", "fire", "had", "burned", "down", "to", "embers."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 2,
        "dialogue": {
          "name": "Dave",
          "portrait": "default",
          "text": {
            "words": ["I'm", "in", "a", "cabin", "in", "the", "woods."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 3,
        "prose": {
          "text": {
            "words": ["He", "pulled", "his", "coat", "tighter."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 4,
        "dialogue": {
          "name": "Dave",
          "portrait": "default",
          "text": {
            "words": ["And", "I'm", "fairly", "sure", "I'm", "in", "danger."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 5,
        "dialogue": {
          "name": "Cindy",
          "portrait": "worried",
          "text": {
            "words": ["Did", "you", "hear", "that?"]
          },
          "text_color": null
        }
      },
      {
        "line_id": 6,
        "prose": {
          "text": {
            "words": ["Something", "heavy", "scraped", "against", "the", "door."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 7,
        "choice": [
          {
            "goto_line": 8,
            "option_body": "Open the door",
            "condition": null
          },
          {
            "goto_line": 12,
            "option_body": "Hide under the table",
            "condition": null
          }
        ]
      },
      {
        "line_id": 8,
        "background": "Cabin door"
      },
      {
        "line_id": 9,
        "dialogue": {
          "name": "Dave",
          "portrait": "angry",
          "text": {
            "words": ["Whatever", "you", "are,", "leave", "us", "alone!"]
          },
          "text_color": null
        }
      },
      {
        "line_id": 10,
        "prose": {
          "text": {
            "words": ["The", "lion", "blinked,", "then", "went", "back", "into", "the", "trees."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 11,
        "goto_line": 15
      },
      {
        "line_id": 12,
        "dialogue": {
          "name": "Cindy",
          "portrait": "default",
          "text": {
            "words": ["Don't.", "Make.", "A.", "Sound."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 13,
        "prose": {
          "text": {
            "words": ["They", "waited", "until", "the", "scraping", "stopped."]
          },
          "text_color": null
        }
      },
      {
        "line_id": 14,
        "goto_line": 15
      },
      {
        "line_id": 15,
        "background": "Forest morning"
      },
      {
        "line_id": 16,
        "dialogue": {
          "name": "Dave",
          "portrait": "happy",
          "text": {
            "words": ["We", "made", "it."]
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

### What the reader sees

Reading it top to bottom would look like the following (note: Click would just go to next line). First the reader shows "Chapter 1". _Click._

| `line_id` | Entry                                 | On screen                                                                                       |
| --------- | ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 0         | `background`                          | Background becomes the "Cabin interior" picture. Dont need to click to show.                    |
| 1         | `prose`                               | "The fire had burned down to embers." _Click._                                                  |
| 2         | `dialogue`, Dave, portrait "default"  | **Dave:** "I'm in a cabin in the woods." _Click._                                               |
| 3         | `prose`                               | "He pulled his coat tighter." _Click._                                                          |
| 4         | `dialogue`, Dave, portrait "default"  | **Dave:** "And I'm fairly sure I'm in danger." _Click._                                         |
| 5         | `dialogue`, Cindy, portrait "worried" | **Cindy:** "Did you hear that?" _Click._                                                        |
| 6         | `prose`                               | "Something heavy scraped against the door." _Click._                                            |
| 7         | `choice`                              | Two buttons: **Open the door** (-> `line_id` 8) and **Hide under the table** (-> `line_id` 12). |

**If the reader picks "Open the door":**

| `line_id` | Entry                              | On screen                                                  |
| --------- | ---------------------------------- | ---------------------------------------------------------- |
| 8         | `background`                       | Background becomes the "Cabin door" picture.               |
| 9         | `dialogue`, Dave, portrait "angry" | **Dave:** "Whatever you are, leave us alone!" _Click._     |
| 10        | `prose`                            | "The lion blinked then went back into the trees." _Click._ |
| 11        | `goto_line: 15`                    | Jumps to `line_id` 15. No click needed.                    |

**If the reader picks "Hide under the table":**

| `line_id` | Entry                                 | On screen                                          |
| --------- | ------------------------------------- | -------------------------------------------------- |
| 12        | `dialogue`, Cindy, portrait "default" | **Cindy:** "Don't. Make. A. Sound." _Click._       |
| 13        | `prose`                               | "They waited until the scraping stopped." _Click._ |
| 14        | `goto_line: 15`                       | Jumps to `line_id` 15. No click needed.            |

**Both paths end the same way:**

| `line_id` | Entry                              | On screen                                        |
| --------- | ---------------------------------- | ------------------------------------------------ |
| 15        | `background`                       | Background becomes the "Forest morning" picture. |
| 16        | `dialogue`, Dave, portrait "happy" | **Dave:** "We made it." _Click._                 |
| 17        | `end`                              | Ending screen.                                   |
