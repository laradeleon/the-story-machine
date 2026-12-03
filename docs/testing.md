# Testing

This covers the frontend (this repo). The backend has its own tests, described in the backend repo:

- [Regression testing](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/docs/regression-testing.md): what runs and when, coverage, and known gaps.
- [Sprint 1, section 2](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/docs/sprint1.md#2-testing-status): what each group of unit, contract and end-to-end tests checks.

## Testing strategy

Every piece of logic gets unit tests, and every place where two parts of the app meet (the app and the backend, the script and the reader, one page and another) gets integration tests. All of them run on every commit to a pull request, and a pull request can't be merged until they pass.

## How we test

Our tests use **Vitest**, run through Angular's test runner (`ng test`), with Angular's **TestBed** to build components and services the way the app does. They run in **jsdom**, a pretend browser that runs in Node, so no real browser is needed.

The backend is never called during tests. The tests use `provideHttpClientTesting()` and `HttpTestingController` to check every request the app sends and answer it the way the backend would, including with errors. This keeps the tests fast and gives the same result every time.

`src/test-setup.ts` runs before every test file and fills in what jsdom is missing: an in-memory IndexedDB (`fake-indexeddb`) for drafts and pictures, Node's `Blob` and `File`, and made-up `blob:` URLs for pictures.

### Running the tests

| Command           | What it does                                                                     |
| ----------------- | -------------------------------------------------------------------------------- |
| `npm test`        | Runs the tests and re-runs them whenever a file is saved (useful while working). |
| `npm run test:ci` | Runs every test once with a coverage report, then stops. This is what CI runs.   |

`npm run test:ci` fails if statements, branches, functions or lines drop below **75%** coverage (set in `angular.json`). The coverage report is written to `coverage/`. Open `coverage/the-story-machine/index.html` in a browser to see which lines are covered.

Tests live next to the code they test, in a `.spec.ts` file with the same name.

## Unit tests

These check one part of the app on its own, so when one fails we know exactly which part is broken.

| Area                   | Files                                                                                                                                                                        | What they check                                                                                                                                                                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Scripting language** | `lexer`, `parser`, `to_json`, `error_message_manager`                                                                                                                        | Each step of turning a script into story JSON: splitting it into tokens, building the tree of prose, dialogue, choices, flags, gotos and endings, turning that into JSON, and the error message and line number for every kind of mistake in a script. |
| **Pages**              | `landing`, `reader`, `writer`, `profile`                                                                                                                                     | The home page's story cards, continue reading list and Write Story button. The reader going line by line, choices, goto lines, chapter endings, keyboard controls and remembering progress. The writer saving and publishing. Profiles and bios.       |
| **Writer tools**       | `editor-setup`, `editor-commands`, `error-line`, `characters-dialog`, `image-editor`, `characters-rules`                                                                     | The code editor, the buttons that insert choices and flags, highlighting the line a script error is on, and the Characters popup: adding and renaming characters and emotions, uploading, moving and zooming portraits, and blocking bad names.        |
| **Accounts**           | `auth.service`, `auth.interceptor`, `auth-token`, `sign-in-popup`, `account-menu`                                                                                            | Signing in, creating an account (including the password rules), signing out, staying signed in across tabs, and sending the sign-in token with every request.                                                                                          |
| **Saving**             | `story.service`, `profile.service`, `writer-state.service`, `saved-values`, `asset.service`, `image.service`, `local-storage`, `reading-progress.service`, `preview.service` | The requests sent to the backend and what's done with the answers, keeping drafts and pictures in IndexedDB so nothing is lost on a reload, shrinking pictures before they're saved, and remembering where a reader is in each story.                  |
| **Popups**             | `modal-dialog`, `confirm-dialog`, `error-dialog`, `metadata-dialog`, `story-preview`, `story-card`                                                                           | Opening and closing popups (Esc, the x, clicking the background), the story preview's read, edit and delete buttons, and the "are you sure?" popup.                                                                                                    |

## Integration tests

These check that parts of the app work together. The backend is still faked.

| File                                                        | What it checks                                                                                                                                                                                                                                             |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/scripting_language/script_to_json.integration.spec.ts` | A whole script goes through every step (lexer -> parser -> to_json) and comes out exactly as the JSON in `src/scripting_language/examples/script_to_json.expected.ts`. This is the same example as the [sample story](./example_story_to_json_sprint1.md). |
| `src/app/script_to_reader.integration.spec.ts`              | The JSON the scripting language makes is played by the real reader page, through every choice to an ending, so we know the writer and the reader agree on the story format.                                                                                |
| `src/app/app.integration.spec.ts`                           | The whole app with its real routes, used like a user would: picking a story on the home page and reading it to the end, opening a story link directly, opening the writer from a link, and the messages shown when the backend can't be reached.           |

## Gaps

- No tests run in a real browser, so anything that only breaks in Chrome or Safari, like layout, wouldn't be caught.
