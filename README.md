# Feedback Board

Build FeedbackHub, a feedback board app for product teams

who uses it:

a team admin creates a feedback board for their product;

users visit the board, post feedback and upvote ideas they agree with

core object:

boards (name, description, slug)

feedback posts (title, description, author, status: open / planned / in progress / done)

users will come later with real authentication - for now build the UI structure

pages:

a public board view showing posts sorted by votes with status badge and a "new post" form and a simple admin view listing boards

design: clean modern SaaS aesthetic, generous whitespace, one strong accent color

DO NOT build yet: no comments, no payments, no AI features, no file uploads. keep the scope tight

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3cda51b8-1a9d-4559-8288-1d4feff17b84).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
