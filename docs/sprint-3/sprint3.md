# Sprint 3

## Final Project Summary

The Story Machine is a website for writing, publishing and reading interactive stories, where the reader's choices decide what happens next. Authors write a story as a script in our built in editor, preview it the way readers will see it, save it as a draft and publish it when it's ready. Readers can read any published story without an account, pick up where they left off, and comment on the stories they read.

### What we added in Sprint 3

**Characters and backgrounds in the reader.**

- Characters now appear on screen while a story is read. Authors bring characters on and off with `(enter Name)` and `(exit Name)`, which the writer has buttons for. Up to 3 characters fit on screen at once, and whoever is talking is highlighted so readers can tell who's speaking ([#151](https://github.com/laradeleon/the-story-machine/pull/151), [backend #45](https://github.com/nifemi-cd/the-story-machine-backend/pull/45), [#85](https://github.com/laradeleon/the-story-machine/issues/85)).
- Characters can show emotions. Writing `Arthur is angry: "..."` shows Arthur's angry picture for that line ([#126](https://github.com/laradeleon/the-story-machine/pull/126), [#89](https://github.com/laradeleon/the-story-machine/issues/89)).
- Authors can add backgrounds to a story and switch between them with `background: Name` ([#150](https://github.com/laradeleon/the-story-machine/pull/150), [#151](https://github.com/laradeleon/the-story-machine/pull/151), [backend #45](https://github.com/nifemi-cd/the-story-machine-backend/pull/45)).
- Pictures upload to the backend as soon as they're dropped in ([#144](https://github.com/laradeleon/the-story-machine/pull/144), [backend #37](https://github.com/nifemi-cd/the-story-machine-backend/pull/37)).
- Authors can leave notes for themselves in a script with `//`, which readers never see ([#141](https://github.com/laradeleon/the-story-machine/pull/141)).

**Updated draft functionality.**

- Saving a draft of a published story no longer changes what readers see. Changes only go live when the author publishes them ([backend #43](https://github.com/nifemi-cd/the-story-machine-backend/pull/43), [backend #44](https://github.com/nifemi-cd/the-story-machine-backend/pull/44), [#151](https://github.com/laradeleon/the-story-machine/pull/151)).
- Authors can find their unpublished drafts again under **Your Drafts** on their profile, which also shows when each story was last edited ([#121](https://github.com/laradeleon/the-story-machine/pull/121), [#143](https://github.com/laradeleon/the-story-machine/pull/143), [#92](https://github.com/laradeleon/the-story-machine/issues/92)).
- Authors can unpublish a story, which moves it back to their drafts ([#143](https://github.com/laradeleon/the-story-machine/pull/143)).
- Drafts are private. Only their author can see them or download their scripts ([backend #38](https://github.com/nifemi-cd/the-story-machine-backend/pull/38), [backend #40](https://github.com/nifemi-cd/the-story-machine-backend/pull/40)).

**Comments.** Signed in readers can comment on published stories, and edit or delete their own comments ([#145](https://github.com/laradeleon/the-story-machine/pull/145), [backend #38](https://github.com/nifemi-cd/the-story-machine-backend/pull/38), [#18](https://github.com/laradeleon/the-story-machine/issues/18), [#20](https://github.com/laradeleon/the-story-machine/issues/20)).

**Password reset.** Users who forget their password can get a reset link by email and choose a new one ([#152](https://github.com/laradeleon/the-story-machine/pull/152)).

**A tutorial for the writer.** The editor's tutorial now walks through every feature, with pictures for each step: metadata, characters, entering and exiting, backgrounds, choices, flags, gotos, endings, previewing, saving and publishing ([#149](https://github.com/laradeleon/the-story-machine/pull/149), [#117](https://github.com/laradeleon/the-story-machine/issues/117)).

## Testing Status

How we test, and what each group of tests checks, is described in [Testing](../testing.md) for the frontend and in [Regression testing](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/docs/regression-testing.md) for the backend. This section covers where testing ended up and what changed since Sprint 2.

### Unit and integration tests

The frontend has unit tests for every service, page and component, and integration tests for the places where parts of our system interact such as: a script going through the lexer, parser and JSON steps, that JSON being played by the reader, and the whole app being used through its real routes.

The backend has unit tests for every service, controller, guard, DTO and database schema, with MongoDB, Azure storage and email replaced by fakes. Its integration tests are end-to-end: they start the whole API the way it runs in production and send real HTTP requests to every route, against a throwaway in-memory MongoDB. They cover accounts, profiles, stories, drafts, chapters and comments, including the error cases: invalid IDs, not being signed in, editing someone else's story or comment, and records that don't exist. The backend also checks the story JSON it accepts against the same examples as our [Story Script JSON](../story-json.md) docs, so both sides agree on the story format.

### Regression testing

On the frontend, the whole test suite runs on every push and pull request into `develop` or `main` and the backend on every pull request into `develop`, `staging` or `main` and push to only `main`. A pull request can't be merged until it passes, and the live site is only deployed after it passes on `main` (see [Deployment / CD](#deployment--cd)). We run every test instead of picking a subset because each suite takes under a minute, and on the backend many routes share code, so a change in one place can break a route that doesn't look related.

### Coverage

The full per-file coverage for both repositories is in the [Sprint 3 coverage report](test-coverage-report).

|                | Frontend Sprint 2 | Frontend Sprint 3 | Backend Sprint 2 | Backend Sprint 3 |
| -------------- | ----------------- | ----------------- | ---------------- | ---------------- |
| Test files     | 38                | 46                | 30               | 37               |
| Tests          | 510               | 805               | 319              | 516              |
| Statements     | 94.81%            | 96.24%            | 98.5%            | 98.95%           |
| Branches       | 91.21%            | 94.6%             | 86.3%            | 89.43%           |
| Lines          | 96.64%            | 98.07%            | 98.9%            | 99.21%           |
| CI fails below | 75%               | **90%**           | No minimum       | No minimum       |

The backend's numbers count its unit and end-to-end tests together, since its coverage report comes from running both.

In Sprint 2, the frontend's CI only failed if coverage dropped below 75%. We raised the minimum to 90% for statements, branches, functions and lines ([#147](https://github.com/laradeleon/the-story-machine/pull/147)), so any new code has to come with tests to keep CI passing.

In both repositories, every CI run puts its coverage numbers on its summary page and keeps the full coverage report for download, so every change has its own evidence.

The backend's branch coverage is lower than its other numbers mostly because of code TypeScript generates for decorators, which tests can't reach, not because of missing tests. The backend's [regression testing doc](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/docs/regression-testing.md#7-coverage-and-what-it-tells-us) explains this in detail.

### Sprint 2 gaps

- **Reader controls (fixed):** keyboard controls, the Next Chapter button and resuming in a chapter that was deleted weren't tested, so `reader.ts` only had 79% of its lines covered. We added tests for all of them, along with preview mode and the exit popup ([#147](https://github.com/laradeleon/the-story-machine/pull/147)).

### Remaining gaps

- **No tests use the real frontend and backend together.** Each side is tested on its own, so if the frontend and backend stopped agreeing on what a request or response looks like, both test suites would still pass. Tests that run both together would catch this.
- **No tests run in a real browser.** The tests run in jsdom, a pretend browser, so anything that only breaks in a real browser, like layout or how pictures look, wouldn't be caught.

## Load Testing

### Load Testing Environment

To perform load testing without affecting the production environment or consuming cloud resources, we created an isolated local testing environment using Docker Compose. The environment consists of four containers: an Angular frontend served through Nginx, a NestJS backend, a MongoDB database, and an Azurite storage emulator.

The frontend and backend were built using the project's existing production Dockerfiles. A custom Nginx configuration was introduced to redirect frontend API requests to the locally hosted backend. MongoDB 8.0.38 was selected to closely match the production database version of 8.0.39 and was configured as a single-node replica set to support database transactions. Azurite was used as a local replacement for Azure Blob Storage, allowing the existing backend storage implementation to operate without accessing Azure resources.

A Python data seeding script was developed to populate the environment with synthetic users, stories, chapters, comments and draft files through the application's REST API. This provided a representative dataset while ensuring that production data remained unaffected. [script here](./load-testing/scripts/seed_loadtest.py)

Apache JMeter 5.6.3 was executed in non-GUI mode on the Windows host using Java 17. JMeter communicated directly with the backend REST API on port 4563, simulating both unauthenticated readers and authenticated writers. Constant Throughput Timers regulated request rates, while response assertions verified successful HTTP responses.

Although this environment preserves the application's core architecture and service interactions, it does not fully replicate production infrastructure, network latency, or cloud storage performance. Consequently, the results are representative of local backend performance rather than guaranteed production performance.

### Load Testing Scenarios

We tested two scenarios: one representative of the course baseline of 20 concurrent users and a minimum of 200 requests per minute, and one depicting a scenario in which a popular author releases a new story, causing a wave of readers to visit the application. In the high-load scenario, we simulated 230 concurrent users and achieved approximately 1,900 requests per minute. You can find the .jmx test plans [here](./load-testing/test-plans/)

### Load Testing Results

Throughout testing, we observed a 0% error rate in both scenarios, with no performance degradation and, surprisingly, an improvement in response times. During baseline testing, a P95 response time of 15 ms was recorded, while our high-load scenario recorded a P95 of 5 ms, despite a nearly tenfold increase in requests per minute, all while throughput stayed consistent.

This response time improvement may be attributed to repeated requests for the same popular story, potentially allowing database caching to serve these requests faster. Additionally, the higher proportion of read operations compared to write operations may have contributed to lower overall response times. However, these results do not necessarily mean that the application's response times improve under higher load.
You can view the results [here](./load-testing/results/) by opening the index.html files in each report folder in your local browser.

Based on these results, we can conclude that our application successfully met the course baseline and demonstrated its ability to handle a significant, product-specific increase in traffic. The functionality and business logic of our application did not appear to be a bottleneck under the tested workloads. However, real-world network latency, remote database connections, and cloud storage performance may introduce additional bottlenecks that could not be observed in our local testing environment.

## Performance Investigation

We looked into how our login performs when a lot of people log in at the same time ([#125](https://github.com/laradeleon/the-story-machine/issues/125)). Every user has to log in, and login is the most CPU-heavy request in our API because it checks the password with bcrypt, so we wanted to know how well it holds up and whether it slows down the rest of the API.

### How we investigated it

We used two tools: **JMeter** to send the logins and measure how long they took, and Node's built in **CPU profiler** to see which code was using the CPU.

- **JMeter 5.6.3** ([test plan](./performance/login-investigation.jmx)): one thread group logs in 1, 5, 10, 15 and then 20 users at once, with a ramp-up of 0, and each user logs in 5 times. A second thread group with 1 user loads the home feed (`GET /api/v1/story?status=published`) 20 times while the logins are running, so we could see if logins slow down other requests. JMeter's Aggregate Report gave us the average and maximum response times, throughput and error rate. We also watched the backend's CPU use in Task Manager.
- **CPU profiler** ([profile](./performance/login-20-users.cpuprofile)): we ran the 20-user test again with Node's profiler recording the backend, then opened the profile in Chrome DevTools (**Performance -> Load profile**) to see which code used the CPU time.

The backend ran locally (`npm run start:prod`) against a temporary in-memory MongoDB, so the shared database wasn't touched. We created one test account before the runs. This was before we added rate limiting to login ([backend #48](https://github.com/nifemi-cd/the-story-machine-backend/pull/48)), which now allows 10 login requests a minute from one IP address, so running the same test from one machine today would get `429 Too Many Requests` responses.

### What we found

| Users logging in at once | Login average | Login max | Login throughput | Home feed average | Errors |
| ------------------------ | ------------- | --------- | ---------------- | ----------------- | ------ |
| 1                        | 235 ms        | 244 ms    | 4.19 / s         | 59 ms             | 0%     |
| 5                        | 1,122 ms      | 1,554 ms  | 4.36 / s         | 286 ms            | 0%     |
| 10                       | 2,260 ms      | 2,906 ms  | 4.37 / s         | 571 ms            | 0%     |
| 15                       | 3,379 ms      | 4,304 ms  | 4.39 / s         | 853 ms            | 0%     |
| 20                       | 4,514 ms      | 5,369 ms  | 4.39 / s         | 1,137 ms          | 0%     |

![CPU profile in Chrome DevTools: bcrypt's _encipher is at the top with 88% of the whole recording. Leaving out the idle time, bcrypt used about 99% of the CPU.](./performance/cpu-profile.png)

- **Throughput stays at about 4.4 logins per second.** Adding more users doesn't get more logins done, it just makes everyone wait longer. Each extra user adds about 225 ms to the average login time.
- **bcrypt uses almost all of the CPU.** In the 20-user run, bcrypt used 98.7% of the backend's CPU time, while MongoDB, NestJS/Express, JWT signing and our own code used less than 0.5% together. Almost all of bcrypt's time was in `_encipher`, its hashing loop, which runs 2¹² times for every password check (12 rounds). bcrypt is slow on purpose, so stolen password hashes are hard to crack.
- **Only one CPU core gets used.** The backend was busy for about one full core the whole time, and never more. We use `bcryptjs`, which is written in plain JavaScript and runs on Node's single main thread, so password checks run one after another even though the machine had more cores free.
- **Logins slow down the whole API.** The home feed doesn't use passwords at all, but during the 20-user run its average went from 59 ms to 1,137 ms (19 times slower), because it has to wait behind bcrypt on the same thread.

### Is it fixable?

We could make login faster, but each option has a trade-off we didn't want to make right now:

| Option                          | What it would do                                                                | Why we didn't do it                                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fewer bcrypt rounds**         | 10 rounds would be about 4 times faster.                                        | Passwords would be much easier to crack. We chose 12 rounds on purpose.                                                                                                         |
| **More CPU or more servers**    | It would help.                                                                  | It costs more than our student Azure budget allows.                                                                                                                             |
| **The native `bcrypt` package** | It runs hashes on Node's background threads, so a few logins could run at once. | It needs native code compiled into our Docker image, and it's still limited by how many cores the container has. We felt it was too risky to switch this close to the deadline. |

We kept the current setup as a deliberate security choice and listed it under [Known Limitations](#known-limitations). The rate limit on login ([backend #48](https://github.com/nifemi-cd/the-story-machine-backend/pull/48)) helps a little: one person or script can no longer flood the server with logins and slow it down for everyone. It doesn't help when many different people log in at once, which is the case we measured.

### What we learned

**Security and speed pull against each other.**

bcrypt is what makes our login slow, but it's also what protects our users' passwords.

**In Node, one CPU-heavy task slows down every request.**

Before this, we assumed slow logins would only affect people logging in. Since bcrypt runs on the same thread as everything else, it holds up the rest of the API too.

**Throughput told us more than response time.**

A single login at 235 ms looked fine, but the flat 4.4 logins per second is what showed the real limit. With 20 users, our login still handles about 263 requests per minute, which meets the course's baseline of 200 per minute, but each user waits about 4 to 5 seconds.

## Security / Static Analysis

### Frontend

### Tools

We're using **CodeQL** for static analysis, along with several checks on the packages we depend on. On the frontend:

- **CodeQL** ([`codeql.yml`](https://github.com/laradeleon/the-story-machine/blob/main/.github/workflows/codeql.yml)) scans our TypeScript, Angular templates and GitHub Actions workflows. It runs on every pull request and push to `develop` and `main`, and every Monday.
- **Dependabot** alerts us when a package we use has a known vulnerability.
- **`npm audit`** ([`ci.yml`](https://github.com/laradeleon/the-story-machine/blob/main/.github/workflows/ci.yml)) fails CI if a package that ships to users has a high or critical vulnerability.
- **Dependency review** fails a pull request that adds a package with a high or critical vulnerability, including development packages.

### Results

| Tool       | Before                              | Now    |
| ---------- | ----------------------------------- | ------ |
| CodeQL     | 3 medium                            | 0 open |
| Dependabot | 18 open alerts (1 critical, 5 high) | 0 open |

CodeQL's findings are listed on each run's summary page: [before the fixes](https://github.com/laradeleon/the-story-machine/actions/runs/47118897975) and [after the fixes](https://github.com/laradeleon/the-story-machine/actions/runs/47139362906). CodeQL found no problems in our application code. All of its findings were in our workflows.

### Most significant finding: command injection in `cross-spawn`

Dependabot reported a [critical vulnerability in `cross-spawn`](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) that could let a crafted argument run other commands on Windows. The risk this had to our users was low because we only have this package through ESLint so it isn't part of the deployed site. However, we addressed it anyway by updating to 7.1.2 in [#137](https://github.com/laradeleon/the-story-machine/pull/137).

### Other findings we fixed

- **High severity packages:** the 5 high alerts were in `undici` and `vite`, which are also only used in development. We updated both in [#137](https://github.com/laradeleon/the-story-machine/pull/137).
- **Unpinned GitHub Actions:** CodeQL flagged `azure/login`, `docker/setup-buildx-action` and `docker/build-push-action` because our workflows used them by version tag, like `azure/login@v2`. The owner of an action can change what code a tag points to, so we could end up running code we never checked. We fixed it in [#137](https://github.com/laradeleon/the-story-machine/pull/137) by replacing each tag with the ID of a specific commit, which always points to the same code.

We didn't reject any findings as false positives.

### Updates we decided not to address

Dependabot also opened pull requests to update things that had no open security alerts. We closed two of them:

- **TypeScript 6 to 7 ([#135](https://github.com/laradeleon/the-story-machine/pull/135)):** our version of Angular only works with TypeScript 6 so `npm ci` failed with TypeScript 7. We can't update until Angular supports it.
- **`azure/login` v2 to v3 ([#129](https://github.com/laradeleon/the-story-machine/pull/129)):** our CD workflow uses this action to log in to Azure and deploy the live site. v2 still works, so we believe it is best to just keep it instead of risking a failed deployment right before the deadline.

### Backend

#### Tools

The backend uses the same kinds of checks, set up for our NestJS API:

- **CodeQL** ([`codeql.yml`](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/.github/workflows/codeql.yml)) scans our TypeScript and GitHub Actions workflows with the `security-extended` rules, which add lower severity checks to the default ones. It runs on every pull request into `develop`, `staging` and `main`, and every Monday, and lists its findings on each run's summary page as well as in the Security tab.
- **Dependabot** alerts us when a package we use has a known vulnerability, and [`dependabot.yml`](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/.github/dependabot.yml) opens weekly pull requests to update our npm packages and GitHub Actions.
- **`npm audit --omit=dev --audit-level=high`** ([`ci.yml`](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/.github/workflows/ci.yml)) fails CI if a package the deployed API uses has a high or critical vulnerability.
- **Secret scanning** looks for passwords and keys committed to the repository.

#### Results

| Tool            | Found                  | Now                                               |
| --------------- | ---------------------- | ------------------------------------------------- |
| CodeQL          | 21 (14 high, 7 medium) | 0 open: 10 fixed, 11 dismissed as false positives |
| Dependabot      | 8 (2 high, 6 medium)   | 0 open: all 8 fixed                               |
| Secret scanning | 1                      | 0 open: the password was changed                  |

#### Most significant finding: our database password was in the git history

Secret scanning found a MongoDB Atlas connection string, with its username and password, in a Sprint 1 commit. Unlike our other findings, this one could actually have been used: anyone reading the repository's history could have connected to our database and read or changed every user, story and comment. Deleting the line in a later commit didn't fix it, because the old commit is still in the history. We fixed it by changing the database password, so the one in the history no longer works, and marked the alert as revoked. The connection string is now only kept in the `MONGO_URI` setting on the container app (see [Secrets and configuration](#secrets-and-configuration)).

#### Other findings we fixed

- **mongoose (high, used by the deployed API):** [GHSA-xfcm-rmv3-crmq](https://github.com/advisories/GHSA-xfcm-rmv3-crmq) let a crafted request get past mongoose's `sanitizeProjection` option and return fields that should stay hidden, and [GHSA-25v4-hrwm-qj9f](https://github.com/advisories/GHSA-25v4-hrwm-qj9f) was a similar bypass of `sanitizeFilter`. We don't use either option, so we weren't exposed, but mongoose handles every database request, so we updated it to 9.13.2 in [backend #46](https://github.com/nifemi-cd/the-story-machine-backend/pull/46).
- **Development packages:** a high alert in `minimatch` and medium ones in `@vitest/mocker` were only in our test tools. We updated vitest and forced a fixed `minimatch` with an npm override, also in [backend #46](https://github.com/nifemi-cd/the-story-machine-backend/pull/46). A medium alert in `fast-xml-parser`, which Azure's storage library uses, was fixed by updating it to 5.12.1.
- **Workflow permissions:** CodeQL flagged that `ci.yml` gave its GitHub token the default permissions, which can include writing to the repository. CI only reads the code, so we made the token read-only in [backend #49](https://github.com/nifemi-cd/the-story-machine-backend/pull/49).
- **Unpinned GitHub Actions:** the same finding as on the frontend, for `azure/login`, `docker/login-action`, `docker/setup-buildx-action` and `docker/build-push-action`. We pinned each to a commit in [backend #47](https://github.com/nifemi-cd/the-story-machine-backend/pull/47).
- **Saved changes written onto a published story:** CodeQL flagged the step that makes an author's unpublished changes live, since those changes came from a request. We accepted its suggested fix in [backend #43](https://github.com/nifemi-cd/the-story-machine-backend/pull/43), which skips any field name starting with `$`, containing `.`, or named `__proto__`, so a saved change can never become a MongoDB operator.

#### Findings we rejected as false positives

11 high alerts, "Database query built from user-controlled sources" (`js/sql-injection`), pointed at queries such as finding a user by their email when they log in. CodeQL's worry is NoSQL injection: if someone sent `{"email": {"$ne": null}}` instead of an email address, the query would match any user. CodeQL doesn't understand NestJS's validation decorators, so it assumes every value from a request reaches the database unchecked.

In our API, every request body goes through a global `ValidationPipe` first. It rejects fields the request isn't allowed to send, and each field has to be the type its DTO says, such as a valid email address or a username matching `^[a-zA-Z0-9_]{3,30}$`. An object like `{"$ne": null}` gets a 400 before any query runs. We checked the code behind each alert and dismissed all 11 as false positives in the Security tab, each with a comment saying which DTO and rule protects that query.

#### Updates we decided not to address

- **TypeScript 6 to 7 ([backend #62](https://github.com/nifemi-cd/the-story-machine-backend/pull/62)):** TypeScript 7 is a new compiler, and our build tools (the Nest CLI, its Swagger plugin and oxlint) need to support it first.
- **vitest 4 to 5 ([backend #60](https://github.com/nifemi-cd/the-story-machine-backend/pull/60)):** Dependabot updated vitest but not `@vitest/coverage-v8`, which needs vitest 4, so `npm ci` failed. We'll update both together.
- **`docker/setup-buildx-action` 3 to 4 ([backend #53](https://github.com/nifemi-cd/the-story-machine-backend/pull/53)):** a major version with no security fix in it, which we didn't need.

#### What we learned on the backend

**Most of CodeQL's alerts weren't real, but we still had to check each one.** 11 of the 21 were false positives. Deciding that meant tracing each flagged value back to the request and finding the rule that checks it, which also showed us that all of our input checking depends on the global `ValidationPipe`.

**A secret in the git history can't be deleted, only made useless.** Removing the connection string from our code didn't remove it from the history, so the only real fix was changing the password.

### What we learned

**Passing CI didn't mean we had no vulnerabilities.**

Up to this point, `npm audit` was passing in our CI but after implementing security analysis, Dependabot ended up having 18 open alerts. We found that `npm audit` skipped development packages and all 18 alerts ended up being related to those. None of them affected our readers or authors but they were still in tools that we run in CI.

**The problems CodeQL found weren't where we expected them to be.**

Our lexer and parser handle scripts written by any author so they seemed like the riskiest part of our project. However, CodeQL didn't find anything there. All 3 of its findings were in `ci.yml` and `cd.yml`, which we had only thought of as setup, even though `cd.yml` can log in to Azure and change our live site.

## Docker / DockerHub

### Published images

| Part     | Docker Hub                                                                                                | Docker configuration                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | [`laradeleon/the-story-machine-frontend`](https://hub.docker.com/r/laradeleon/the-story-machine-frontend) | [`Dockerfile`](https://github.com/laradeleon/the-story-machine/blob/main/Dockerfile), [`nginx.conf`](https://github.com/laradeleon/the-story-machine/blob/main/nginx.conf) |
| Backend  | [`jboycode/the-story-machine-api`](https://hub.docker.com/r/jboycode/the-story-machine-api)               | [`Dockerfile`](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/Dockerfile)                                                                                |

The frontend image is tagged `latest` and `sprint3`. The backend image is tagged `1.0.0` for Sprint 3, and since [backend #47](https://github.com/nifemi-cd/the-story-machine-backend/pull/47) every backend deploy also pushes `latest` and the deployed commit's ID, once the live site has passed its smoke test.

### How the images are built

Both Dockerfiles use two stages, so the final image only has what's needed to run the app:

- **Frontend:** the first stage installs the packages and builds the Angular app. The second stage copies only the built files into an **nginx** image, which serves them. Node, the source code and the packages used to build it aren't in the final image.
- **Backend:** the first stage installs every package and compiles the TypeScript. The second stage installs only the packages the API needs to run, copies in the compiled code and runs it as Node's built-in `node` user instead of `root`, so a security hole in the app has less access to the container.

Each repository has a `.dockerignore` that keeps `node_modules`, earlier builds and git history out of the image. The backend's also keeps `.env` out so that any secrets don't end up inside an image.

### Docker in our pipeline

- **Every pull request:** after the tests pass, CI builds the image. On the frontend, CI also starts the image and checks that nginx serves the app, including when a story page is opened directly ([`ci.yml`](https://github.com/laradeleon/the-story-machine/blob/main/.github/workflows/ci.yml)). A change that breaks the Docker build can't be merged.
- **Every deploy:** CD builds the image again from the exact commit CI tested, and the live site runs that image (see [Deployment / CD](#deployment--cd)).

### Runtime configuration

- **Frontend:** needs no settings. It listens on port 80, and `nginx.conf` passes `/api/` requests on to the deployed backend, so the image works anywhere without being told where the backend is:

  ```bash
  docker run --rm -p 8080:80 laradeleon/the-story-machine-frontend
  ```

  Then open <http://localhost:8080>.

- **Backend:** reads its settings from environment variables, which have to be passed in when the container starts. The image exposes port 4563, so `PORT=4563` has to be one of them, as it is on the live site (without it, the API listens on 3000). None of them are in the image. They're listed under [Secrets and configuration](#secrets-and-configuration).

We didn't use Docker Compose or Kubernetes. The frontend and backend are deployed separately, and the frontend reaches the backend through its public address, so there was nothing for an orchestration tool to coordinate.

## Deployment / CD

### Live site

**<https://comp4350-frontend.proudmoss-9dbb54ec.westus.azurecontainerapps.io/>**

You can read published stories without an account. If you want to write stories, save drafts, publish stories or comment on other stories, you will have to **Sign in** or create an account. You can also use this test account:

- **Email**: 4350grader@example.com

- **Username**: grader

- **Password**: tMsnRkiKdgrI^2

### How it's hosted

Both the frontend and backend run on **Azure Container Apps** and each has its own container app:

| Part     | Container app       | Repository                                                                          |
| -------- | ------------------- | ----------------------------------------------------------------------------------- |
| Frontend | `comp4350-frontend` | [the-story-machine](https://github.com/laradeleon/the-story-machine)                |
| Backend  | `comp4350-api`      | [the-story-machine-backend](https://github.com/nifemi-cd/the-story-machine-backend) |

The frontend's container runs nginx, which serves the built Angular app and passes every `/api/` request on to the backend ([`nginx.conf`](https://github.com/laradeleon/the-story-machine/blob/main/nginx.conf)). The app only ever calls `/api/...` on its own address so it doesn't need the backend's URL built into it.

The live site is built from our own [`Dockerfile`](https://github.com/laradeleon/the-story-machine/blob/main/Dockerfile), but its images go to our Azure Container Registry, not DockerHub. DockerHub is covered in [Docker / DockerHub](#docker--dockerhub).

### Continuous delivery

Both repositories deploy the same way:

- **Frontend:** [`ci.yml`](https://github.com/laradeleon/the-story-machine/blob/main/.github/workflows/ci.yml), [`cd.yml`](https://github.com/laradeleon/the-story-machine/blob/main/.github/workflows/cd.yml)
- **Backend:** [`ci.yml`](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/.github/workflows/ci.yml), [`cd.yml`](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/.github/workflows/cd.yml)

1. A pull request is merged into `main`
2. CI runs on the new commit
3. CD starts only after CI finishes, and only deploys if CI passed
   - If CI fails, nothing is deployed and the live site stays on the last version that passed.
4. CD builds a Docker image of the exact commit CI tested, tags it with that commit's ID and pushes it to our Azure Container Registry
5. The container app switches to the new image
6. A smoke test checks that the live site answers
   - On the frontend, it loads the home page, opens a story page directly and makes sure `/api` requests reach the backend
   - If the check fails, the deploy run fails so we know straight away

A deploy can also be started by hand from **Actions -> CD -> Run workflow**.

The full steps are in [Getting Started: Deployment (CD)](../getting-started.md#deployment-cd).

### Secrets and configuration

No passwords, keys or connection strings are committed to either repository or built into an image.

- **Deploying:** GitHub Actions logs in to Azure with OpenID Connect (OIDC). GitHub gives each run a token that Azure trusts, so we don't store an Azure password anywhere. The only values we store are the client, tenant and subscription IDs, which are kept as GitHub Actions secrets (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`). The backend's CD also pushes its image to Docker Hub, logging in with the `DOCKERHUB_USERNAME` variable and an access token kept as the `DOCKERHUB_TOKEN` secret.
- **Frontend:** the frontend has no secrets. Its only setting is the backend address in `nginx.conf`, which is public anyway.
- **Backend:** the backend reads its settings from environment variables. On the live site these are set on the `comp4350-api` container app in Azure. For local development, they go in a `.env` file. The backend's [README](https://github.com/nifemi-cd/the-story-machine-backend#readme) and [Docker Hub page](https://hub.docker.com/r/jboycode/the-story-machine-api) describe what each one does.
  - **Database:** `MONGO_URI`
  - **Logins:** `JWT_SECRET`, `JWT_EXPIRES_IN`
  - **Picture and draft storage:** `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_STORAGE_CONTAINER`, `AZURE_STORAGE_ASSETS_CONTAINER`
  - **Emails, such as password reset (sent through Brevo):** `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `PASSWORD_RESET_URL`
  - **Server:** `PORT`, `CORS_ORIGIN`, `LOG_LEVEL`

After the Sprint 2 feedback about the MongoDB password in the backend's git history, we changed that password (see [Feedback & Reflection](#feedback--reflection)).

## Final Documentation

All of our documentation is linked from the README.

| Documentation                                                                                 | Where                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **README:** what the project is, how the repository is organized and where everything else is | [README](https://github.com/laradeleon/the-story-machine/blob/main/README.md)                                                                                                                                                                                                           |
| **Architecture:** the main parts of the system and how they connect                           | [Sprint 3 Architecture Diagram](./Sprint3Diagram.png)                                                                                                                                                                                                                                     |
| **API / interfaces:** the contracts between the frontend, backend and stories                 | [Story Script JSON](../story-json.md): the story format the writer saves, the backend stores and the reader plays. The backend's [Swagger page](https://comp4350-api.proudmoss-9dbb54ec.westus.azurecontainerapps.io/api/docs) lists every endpoint, what it takes and what it returns. |
| **Local setup:** how to install, run and test the project, with the versions we use           | [README: Running Locally](../../README.md#running-locally)                                                                                                                                                                                                                              |
| **Testing:** unit, integration and regression tests, coverage and gaps                        | [Testing](../testing.md), [Backend regression testing](https://github.com/nifemi-cd/the-story-machine-backend/blob/main/docs/regression-testing.md)                                                                                                                                     |
| **Deployment / configuration:** how the live site is configured and deployed                  | [Deployment / CD](#deployment--cd)                                                                                                                                                                                                                                                      |
| **How we work:** branches, pull requests and the checks they have to pass                     | [Branches and Pull Requests](../branching-and-pull-requests.md)                                                                                                                                                                                                                         |

### Dependencies and versions

Both repositories use **Node.js 26** and npm. The frontend's version is pinned in [`.nvmrc`](https://github.com/laradeleon/the-story-machine/blob/main/.nvmrc), and CI uses the same file. Every package and its exact version is locked in each repository's `package-lock.json`, and `npm ci` installs exactly those versions. The backend also needs a MongoDB database, which it connects to through `MONGO_URI`.

### Issues and project board

- **Issues:** <https://github.com/laradeleon/the-story-machine/issues>
- **Project board:** <https://github.com/users/laradeleon/projects/1>

Every issue is on the project board, and its column shows where it stands:

| Column             | What it means                                                                                                                                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Current sprint** | Issues that are ready for someone to pick up.                                                                                                                                                               |
| **In progress**    | Issues someone is actively working on.                                                                                                                                                                      |
| **In review**      | A PR has been made for this issue and someone needs to review it.                                                                                                                                           |
| **Done**           | Issues that have been completed, provided someone has approved and merged their PR into `develop`.                                                                                                          |
| **Stretch Goal**   | Work we deliberately deferred. This column used to be our backlog, but by Sprint 3 we knew we wouldn't get to everything in it, so we renamed it to show that these are ideas for if development continued. |

## Feedback & Reflection

### Feedback addressed since Sprint 2

**Save Draft changed the live story.**

When an author edited a story that was already published, pressing Save Draft updated the live title and characters right away, so readers saw unfinished changes before the author pressed Publish. Drafts are now stored separately from the published story, so readers only see changes once the author publishes them. Pictures follow the same rule: changing or removing a picture in a draft doesn't affect the published story, and a picture the published story uses is only deleted once the author publishes ([backend #43](https://github.com/nifemi-cd/the-story-machine-backend/pull/43), [backend #44](https://github.com/nifemi-cd/the-story-machine-backend/pull/44), [#151](https://github.com/laradeleon/the-story-machine/pull/151)).

**Drafts couldn't be found again.**

The home and profile pages only showed published stories, so once an author left a draft that wasn't published, there was no way to get back to it in the app. Your own profile now has a **Your Drafts** section under your stories. Clicking a draft opens the usual preview, where you can edit or delete it ([#121](https://github.com/laradeleon/the-story-machine/pull/121)).

We also fixed the rest of the Sprint 2 feedback listed below:

| Feedback                                                                                                                                                                     | What we changed                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **We weren't following our own branching flow.** Our docs said our work went through `staging` before `main`, but we were actually merging `develop` straight into `main`.   | We didn't need the extra step, so we changed the docs to match what we actually do: your branch -> `develop` -> `main`. [`branching-and-pull-requests.md`](../branching-and-pull-requests.md) now describes that flow and says that merging into `main` deploys the site ([#121](https://github.com/laradeleon/the-story-machine/pull/121)). |
| **Code that failed CI could still go live.** The frontend deploy started at the same time as CI instead of waiting for it.                                                   | [`cd.yml`](https://github.com/laradeleon/the-story-machine/blob/main/.github/workflows/cd.yml) now runs only after CI finishes on `main`, and it only deploys if CI passed ([#121](https://github.com/laradeleon/the-story-machine/pull/121)).                                                                                               |
| **Drafts weren't private.** Anyone could list drafts and download their scripts through the API without signing in.                                                          | Only the author can now list their drafts or download a draft's script ([backend #38](https://github.com/nifemi-cd/the-story-machine-backend/pull/38), [backend #40](https://github.com/nifemi-cd/the-story-machine-backend/pull/40)).                                                                                                       |
| **The sample story failed Preview.** Every new story starts with a sample where Arthur, Paul and Krupal talk, but a new story had no characters, so Preview showed an error. | New stories now start with those three characters, and we also added a test that checks if Preview works on a new story ([#118](https://github.com/laradeleon/the-story-machine/pull/118)).                                                                                                                                                  |
| **Mixed naming styles.** The frontend used both camelCase and snake_case, for example `getStories` next to `delete_story`.                                                   | We renamed about 325 names to camelCase. Names the backend or saved data depend on, like `story_id`, stayed the same ([#121](https://github.com/laradeleon/the-story-machine/pull/121)).                                                                                                                                                     |
| **Copied popup code.** `sign-in-popup` and `story-preview` each had their own copy of the popup-closing code.                                                                | Both now use the shared `appModal` directive ([#121](https://github.com/laradeleon/the-story-machine/pull/121)).                                                                                                                                                                                                                             |
| **Unused code.** `coming-soon-dialog` was never used and `lexer.ts` had a block of commented out code.                                                                       | We deleted both ([#121](https://github.com/laradeleon/the-story-machine/pull/121)).                                                                                                                                                                                                                                                          |
| **A database password was in the backend's git history.** A MongoDB username and password from Sprint 1 were still in an old commit.                                         | We changed the password. The old one is still in the history, but it no longer works.                                                                                                                                                                                                                                                        |

In the same PR where we addressed the Sprint 2 feedback ([#121](https://github.com/laradeleon/the-story-machine/pull/121)), we also brought the README, [`getting-started.md`](../getting-started.md), [`testing.md`](../testing.md) and [`story-json.md`](../story-json.md) up to date with the current state of our code.

### Final team reflection

#### Which technical practice had the largest positive impact on project quality?

As a group we stuck to our agreed upon git workflow, and that really helped us stay focused, and our code quality high. Our branching strategy was followed whenever someone was working on a new feature, and the project board for our issues was kept up to date so nobody worked on the same thing twice. By forcing every PR to be reviewed, we had to keep our code commented and readable for the reviewer, which was only a net benefit to the project. Overall, the combination of all the minor git workflow restrictions had a very positive effect on how the project turned out.

#### If development continued, what technical debt, limitation, or risk would you address first?

Our login being so server CPU intensive means that it would be a serious bottleneck if we intended to keep developing The Story Machine and scaling up. A limit of 4.4 logins per second before performance serverwide is affected is unacceptable if we intended to release The Story Machine to the wider world, but at the same time is a very hardware dependent fix, or would require changing how logins are secured. Both of those options have their own pros and cons needed to balance cost without accidentally making it easier to crack.

## Known Limitations

- **Login is CPU-bound.** bcrypt (12 rounds, `bcryptjs`) runs on Node's single main thread, so the server handles about 4.4 logins per second, and other requests slow down while many people log in at once. Possible fixes are the native `bcrypt` package or more CPU. See [Performance Investigation](#performance-investigation).

- **No Text Themes.** We wanted to add text themes for the writers, which would give them another dimension to express their stories through. This would require setting up a way for more fonts to be used by the reader, and a way to store the chosen font in the story's backend. See [Issue #17](https://github.com/laradeleon/the-story-machine/issues/17)

- **No Audio Implementation.** We wanted to add sound effects and background music to enhance the reading experience. To implement that, we would have needed to store the audio in the backend and have it passed to the reader during reading. We would have had to balance how it interacted with browser memory since that was a concern when working with images. See [Issue #14](https://github.com/laradeleon/the-story-machine/issues/14) and [Issue #15](https://github.com/laradeleon/the-story-machine/issues/15)

- **Partial Comment Functionality.** While we were able to implement commenting on stories, we did not implement the ability to reply to comments, to comment on specific story moments, or to comment on user profiles. We would have needed to make the way we stored data more complex to handle those features, which was not something we had the time for. See [Issue #19](https://github.com/laradeleon/the-story-machine/issues/19), [Issue #21](https://github.com/laradeleon/the-story-machine/issues/21), and [Issue #22](https://github.com/laradeleon/the-story-machine/issues/22)

- **Can't Follow Authors** We were unable to implement the ability to follow authors while logged in to your own account. To do this, we would have needed to store the authors that an account is following in the backend. See [Issue #31](https://github.com/laradeleon/the-story-machine/issues/31)

- **No Realtime Editing Tools** We were unable to add the two realtime editing tools that we wanted to, namely realtime reader preview and realtime syntax checker. Adding either of those would have required both the reader and the writer to be refactored, which we did not have the time for. See [Issue #12](https://github.com/laradeleon/the-story-machine/issues/12) and [Issue #70](https://github.com/laradeleon/the-story-machine/issues/70)

- **No Story Search tools** We wanted to add the ability to search for stories and to sort stories by genre, popularity, author, etc. Neither of these were implemented. To add them, we would have needed to refactor the landing page to change the way that the stories are presented. See [Issue #23](https://github.com/laradeleon/the-story-machine/issues/23) and [Issue #25](https://github.com/laradeleon/the-story-machine/issues/25)

- **No Support For Numbers In Character Names** Due to the way that character names are parsed in the reader, there is a bug where numbers in the character name cause dialogue to be read as prose. This is an issue with the lexer. See [Issue #88](https://github.com/laradeleon/the-story-machine/issues/88)

- **Unable To Remember Reader Choices.** We wanted to add the ability to remember which choices a reader had made. To implement this, the author would need the ability to name variables, which could have been integers or booleans, so that the story could dynamically change depending on the previous choices made. See [Issue #8](https://github.com/laradeleon/the-story-machine/issues/8)

- **Tech Debt With Story Storage.** We had file size limits with our MongoDB that we had to work around, so we structured our stories as "chapters" instead of one larger story file. The ideal implementation would have been the author's story being chopped into smaller "chapters" on the backend without any user interaction with chapters at all, but that was out of scope for the time we had. The current Chapter API structure is set up to handle multiple smaller chapters per story, but current implementation only allows a single chapter per story.
