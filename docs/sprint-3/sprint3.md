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
