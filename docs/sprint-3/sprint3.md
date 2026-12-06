# Sprint 3

## Performance Investigation

### What we investigated and why

We investigated login (`POST /api/v1/auth/login`). Every user goes through it, and it is the most CPU-heavy request in our API because it checks the password with bcrypt. Our load-testing baseline is 20 concurrent users, so we wanted to know how login behaves when many people log in at the same time, and whether it affects the rest of the app.

### How we investigated it

1. **Load (JMeter 5.6.3):** the backend running locally (`npm run start:prod`) against a temporary in-memory MongoDB, so the shared database was not touched. One thread group sends logins (1, 5, 10, 15 and 20 users at once, ramp-up 0, 5 logins each). A second thread group with 1 user loads the home feed (`GET /api/v1/story?status=published`) at the same time, to see whether logins slow down other requests.
2. **Profiling (V8 CPU profiler):** we ran the 20-user test again with Node's built-in CPU profiler recording the backend, then opened the profile in Chrome DevTools (Performance → Load profile) to see which code used the CPU time.

### What we found

| Users | Login avg | Login max | Logins / s | Feed avg | Errors |
| ----- | --------- | --------- | ---------- | -------- | ------ |
| 1     | 235 ms    | 244 ms    | 4.19       | 59 ms    | 0%     |
| 5     | 1,122 ms  | 1,554 ms  | 4.36       | 286 ms   | 0%     |
| 10    | 2,260 ms  | 2,906 ms  | 4.37       | 571 ms   | 0%     |
| 15    | 3,379 ms  | 4,304 ms  | 4.39       | 853 ms   | 0%     |
| 20    | 4,514 ms  | 5,369 ms  | 4.39       | 1,137 ms | 0%     |

_Users_ is how many users log in at the same time. _Feed avg_ is the home feed's average response time during the same run.

- **Throughput stays flat at about 4.4 logins per second,** no matter how many users log in. Adding users doesn't get more logins done, it only makes everyone wait longer: each extra user adds about 225 ms to the average login time.
- **The CPU profile shows why: bcrypt used 98.7% of the backend's CPU time** during the 20-user run. MongoDB, NestJS/Express, JWT signing and our own code together used less than 0.5%. Almost all of it was in `_encipher`, bcrypt's hashing loop, which runs 2¹² times per password check (12 rounds). That's slow on purpose, so stolen password hashes are hard to crack.
- **The backend was busy for about one full CPU core the whole time, and no more.** We use `bcryptjs`, which is written in plain JavaScript and runs on Node's single main thread, so password checks run one after another even though the machine had more cores free.
- **Logins slow down the whole API.** The home feed, which doesn't touch passwords, went from 59 ms to 1,137 ms on average (19× slower) during the 20-user run, because it waits behind bcrypt on the same thread.

### Is it fixable?

Not without a trade-off we didn't want to make right now:

- **Fewer bcrypt rounds:** 10 rounds would be about 4× faster but much weaker against password cracking. We kept 12 on purpose.
- **More CPU or more server instances:** would help, but costs more than our student Azure budget.
- **The native `bcrypt` package:** runs hashes on Node's background threads, so a few logins could run at once. But it needs native code compiled in our Docker image, and it is still limited by how many cores the container has. We considered this too risky this close to the deadline.

We kept the current setup as a deliberate security choice and listed it under [Known Limitations](#known-limitations).

### What we learned

- **Security and speed pull against each other.** The thing that makes login slow is the same thing that protects our users' passwords.
- **In Node, one CPU-heavy task slows down every request,** not just its own. Before this, we assumed slow logins would only affect people logging in.
- **The useful number was throughput, not response time.** A single login at 235 ms looks fine; the flat 4.4 logins per second is what showed the real limit. At 20 users our login still handles about 263 requests per minute, which meets the 200-per-minute course baseline, but each user waits 4–5 seconds.

## Security / Static Analysis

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

[TODO]

### What we learned

**Passing CI didn't mean we had no vulnerabilities.**

Up to this point, `npm audit` was passing in our CI but after implementing security analysis, Dependabot ended up having 18 open alerts. We found that `npm audit` skipped development packages and all 18 alerts ended up being related to those. None of them affected our readers or authors but they were still in tools that we run in CI.

**The problems CodeQL found weren't where we expected them to be.**

Our lexer and parser handle scripts written by any author so they seemed like the riskiest part of our project. However, CodeQL didn't find anything there. All 3 of its findings were in `ci.yml` and `cd.yml`, which we had only thought of as setup, even though `cd.yml` can log in to Azure and change our live site.

## Known Limitations

- **Login is CPU-bound.** bcrypt (12 rounds, `bcryptjs`) runs on Node's single main thread, so the server handles about 4.4 logins per second, and other requests slow down while many people log in at once. Possible fixes are the native `bcrypt` package or more CPU. See [Performance Investigation](#performance-investigation).
