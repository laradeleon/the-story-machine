# Sprint 3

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
