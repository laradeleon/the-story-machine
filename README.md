![The Story Machine: Where stories come to life!](./docs/images/the-story-machine-banner.png)

The Story Machine is a platform for writing, publishing and reading interactive stories, where the reader's choices decide what happens next.

**[Open The Story Machine](https://comp4350-frontend.proudmoss-9dbb54ec.westus.azurecontainerapps.io/)**

## Features

- **Read interactive stories:** make choices that change the story, and continue later from where you left off. You don't need an account to read.
- **Write your own:** write a story as a script in the built-in editor, which points out mistakes and lets you preview the story as a reader would see it.
- **Publish when you're ready:** save a story as a draft, publish it for everyone to read, and edit or delete it later.
- **Have a profile:** create an account to get a profile page with your bio and published stories.

## Repositories

The Story Machine is split into two repositories:

| Repository                                                        | What it does                                                | Built with                  |
| ----------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------- |
| Frontend (this one)                                               | The website people use to read and write stories            | Angular, TypeScript         |
| [Backend](https://github.com/nifemi-cd/the-story-machine-backend) | The API that stores accounts, stories and uploaded pictures | NestJS, TypeScript, MongoDB |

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

### Run with Docker

To run the production version of the site, which uses the deployed backend:

```bash
docker build -t the-story-machine .
docker run --rm -p 8080:80 the-story-machine
```

Then open <http://localhost:8080>.

### Run the Tests

```bash
npm run test:ci
```

This runs every test once and checks that at least 90% of the code is covered.

## Group Members

- Lara De Leon
- Carsten Kolynchuk
- Colin Leger
- Arthur McMullen
- Krupal Patel
- Adejare Taiwo
- Oluwanifemi Tawoju
