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

`npm run test:ci` fails if statements, branches, functions or lines drop below **90%** coverage (set in `angular.json`). The coverage report is written to `coverage/`. Open `coverage/the-story-machine/index.html` in a browser to see which lines are covered.

Tests live next to the code they test, in a `.spec.ts` file with the same name.

## Regression testing

**What runs:** every test. We don't pick a subset because the whole suite only takes a few seconds, and we add a test for each feature and each bug we fix, so the suite keeps growing with the app.

**When:** on every pull request into `develop` or `main`, and again on every push to them (`.github/workflows/ci.yml`). The pre-commit hook only lints and formats the files you changed, so the tests themselves run in CI.

**When it fails:** a failing test, coverage under 90%, or a lint, format, type, build or audit error fails the **Lint, test and build** check. A pull request can't be merged until that check passes, and the live site only deploys after CI passes on `main`, so failing code never goes live. The author fixes the problem and pushes again.

## Coverage

Every CI run puts its coverage numbers in a table on the run's summary page, and keeps the full HTML report as a `coverage-report` download for 30 days. To see them, open a run under **Actions -> CI** on GitHub.

The minimum was 75% until Sprint 3. We raised it to 90% so new code has to come with its tests.

At the end of each sprint, we also save that sprint's final coverage report in its folder: [Sprint 1](./sprint-1/test-coverage-report), [Sprint 2](./sprint-2/test-coverage-report) and [Sprint 3](./sprint-3/test-coverage-report).

## Unit tests

These check one part of the app on its own, so when one fails we know exactly which part is broken.

| Area                                         | Files                                                                                                                                                                           | What they check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Scripting language**                       | `lexer`, `parser`, `to_json`, `error_message_manager`                                                                                                                           | Each step of turning a script into story JSON: splitting it into tokens, building the tree of prose, dialogue, emotions, choices, flags, gotos, endings, backgrounds and characters entering and exiting, skipping `//` notes, turning that into JSON, and the error message and line number for every kind of mistake in a script.                                                                                                                                                                             |
| **Pages**                                    | `landing`, `reader`, `writer`, `profile`, `reset-password`                                                                                                                      | The home page's story cards, continue reading list, Write Story button and account menu. The reader going line by line, choices, goto lines, chapters, keyboard controls, preview mode and remembering progress. The writer's Save Draft, Publish and Publish Changes, and the checks that stop a story with mistakes from being published. Profiles, bios, your stories and your drafts, and a story moving to your drafts once it's unpublished. The reset password page, including expired and broken links. |
| **Characters and backgrounds in the reader** | `portrait-manager.service`, `portrait-stage`, `reader`                                                                                                                          | Characters coming on and going off with enter and exit, up to 3 on screen with the one who's been on longest pushed off for a 4th, showing the right picture for each emotion, greying out everyone but the speaker, and showing the background a line names.                                                                                                                                                                                                                                                   |
| **Writer tools**                             | `editor-setup`, `editor-commands`, `error-line`, `characters-dialog`, `backgrounds-dialog`, `image-editor`, `characters-rules`, `backgrounds-rules`, `tutorial-popup`           | The code editor, the buttons that insert choices, flags, enter and exit, highlighting the line a script error is on, the Characters popup (adding and renaming characters and emotions, uploading, moving and zooming portraits, and blocking bad names) and the Backgrounds popup (adding, renaming and deleting backgrounds, uploading and placing their pictures, and blocking blank or shared names). The tutorial popup showing the right text and pictures for each topic.                                |
| **Accounts**                                 | `auth.service`, `auth.interceptor`, `auth-token`, `profile.service`, `sign-in-popup`, `account-menu`                                                                            | Signing in, creating an account (including the password rules), signing out, forgot password, staying signed in across tabs, sending the sign-in token with every request, and loading profiles, bios and drafts.                                                                                                                                                                                                                                                                                               |
| **Saving**                                   | `story.service`, `writer-state.service`, `saved-values`, `asset.service`, `asset-sync.service`, `image.service`, `local-storage`, `reading-progress.service`, `preview.service` | The requests sent to the backend and what's done with the answers, keeping drafts and pictures in IndexedDB so nothing is lost on a reload, shrinking pictures before they're saved, deleting pictures from the backend once they're removed from a story, and remembering where a reader is in each story.                                                                                                                                                                                                     |
| **Comments**                                 | `comment.service`, `comments-panel`                                                                                                                                             | Loading comments a page at a time, posting, editing and deleting them, only showing edit and delete on your own comments, letting guests read but not post, and keeping what you typed if saving fails.                                                                                                                                                                                                                                                                                                         |
| **Popups**                                   | `modal-dialog`, `confirm-dialog`, `error-dialog`, `metadata-dialog`, `story-preview`, `story-card`                                                                              | Opening and closing popups (Esc, the x, clicking the background), the story preview's read, continue, edit, unpublish, delete and comments buttons, who sees which buttons, drafts only being shown to their author, and the "are you sure?" popup.                                                                                                                                                                                                                                                             |

## Integration tests

These check that parts of the app work together. The backend is still faked.

| File                                                        | What it checks                                                                                                                                                                                                                                             |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/scripting_language/script_to_json.integration.spec.ts` | A whole script goes through every step (lexer -> parser -> to_json) and comes out exactly as the JSON in `src/scripting_language/examples/script_to_json.expected.ts`. This is the same example as the [sample story](./example_story_to_json_sprint1.md). |
| `src/app/script-to-reader.integration.spec.ts`              | The JSON the scripting language makes is played by the real reader page, through every choice to an ending, so we know the writer and the reader agree on the story format.                                                                                |
| `src/app/app.integration.spec.ts`                           | The whole app with its real routes, used like a user would: picking a story on the home page and reading it to the end, opening a story link directly, opening the writer from a link, and the messages shown when the backend can't be reached.           |

## Gaps

- **No tests use the real frontend and backend together.** The backend is always faked here, and the backend's tests don't use the frontend. If the two stopped agreeing on what a request or response looks like, for example when Save Draft or Publish sends a field the backend doesn't expect, both test suites would still pass.
- **No tests run in a real browser.** jsdom doesn't draw anything, so anything that only breaks in Chrome or Safari, like layout or how pictures look, wouldn't be caught.
