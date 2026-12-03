# The Story Machine

The Story Machine is a platform where anyone can write, publish, read and discuss interactive stories in which readers shape the story through their choices, bringing authors and readers together in one community.

This repository contains the client application built with Angular. The server application, built with NestJS and MongoDB, lives in a [separate repository](https://github.com/nifemi-cd/the-story-machine-backend).

## Live Deployment

[Deployment URL](https://comp4350-frontend.proudmoss-9dbb54ec.westus.azurecontainerapps.io/)

Every change merged into `main` is deployed here automatically once CI passes.

## Documentation

- [Vision Statement](./docs/sprint-0/vision.md)
- [Getting Started](./docs/getting-started.md): how the project is organized, the commands, and the checks that run on every commit and pull request
- [Branches and Pull Requests](./docs/branching-and-pull-requests.md): how changes get from our branch to the live site
- [Testing](./docs/testing.md): how the frontend is tested
- [Story Script JSON](./docs/story-json.md): the story format the writer saves and the reader plays
- [Sample Story](./docs/example_story_to_json_sprint1.md): a script and the JSON it turns into

## Deliverables

- [Sprint 0](./docs/sprint-0/sprint0.md)
- [Sprint 1](./docs/sprint-1/sprint1.md)
- [Sprint 2](./docs/sprint-2/sprint2.md)
- [Sprint 3](./docs/sprint-3/sprint3.md)

## Running Locally

### Prerequisites

Make sure the following tools are installed:

- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org/) **v26.x**

Verify your installation:

```bash
node -v
git --version
```

`node -v` should output a version beginning with `v26`.

### Clone the Repository

```bash
git clone https://github.com/laradeleon/the-story-machine.git
cd the-story-machine
npm ci
```

`npm ci` installs the exact dependency versions defined in `package-lock.json`. This ensures we're all running the same project setup.

You may see warnings starting with `npm warn install-scripts` at the end of the output. These are harmless and everything still installs and runs normally.

### Start the Development Server

The app gets its stories and accounts from the backend. There are two ways to run it.

**Against the deployed backend** (no other setup needed):

```bash
npx ng serve --proxy-config proxy.remote.conf.json
```

**Against a backend running on your computer.** Start the [backend](https://github.com/nifemi-cd/the-story-machine-backend) first by following its README. It listens on port `4563`. Then run:

```bash
npm start
```

Either way, once the application has finished compiling, open:

<http://localhost:4200>

To stop the development server, press `Ctrl + C` in the terminal.

### Run the Tests

```bash
npm run test:ci
```

This runs every test once and checks that at least 75% of the code is covered.

## Group Members

- Lara De Leon
- Carsten Kolynchuk
- Colin Leger
- Arthur McMullen
- Krupal Patel
- Adejare Taiwo
- Oluwanifemi Tawoju
