# Rules of YuriOS

## Project

- The simplest solution wins.
- Use what Arch, systemd, Electron and the libraries offer before writing code.
- Never add a package or a setting without showing what breaks without it.
- Never change the look, the words or the names of YuriOS without showing them first.
- Never commit, push or stage without being asked.
- Never write a secret, or anything that depends on the computer used to develop.

## Code

- One decision is written in one place.
- In the code that Vite or Playwright runs, an import starts with `@/`.
- No comments, a clear name says it.
- A function starts with a verb, a value says what it is, and the same thing always has the same name.
- A function used once goes into the code that uses it, unless its name explains something.
- In TypeScript, no `else`, no `while` and no nested ternary. Return early.
- A parameter is optional only when a call leaves it out.
- `undefined` means not yet, `null` means there is none.
- No guard against a mistake in the code, the types and the tests see it.
- Never silence a check, change the code.

## Components

- One component per file, which works with any value it is given.
- A component only draws. A store opens, closes and takes away.
- No prop only crosses a component. The one that needs it reads the store.
- No tag is only there to style its child. The child takes a `className`.
- Classes are joined with `clsx`. Sizes and states are in the CSS, `style` is only for a computed value.
- CSS and Motion place the elements, not coordinates.

## Interface

- Everything works with bluetooth controller.
- The UX is consistent from one page to the next.
- Nothing reacts behind an open popup.
- YuriOS speaks French only, and a text is written where it shows.
- Use the elements of `client/ui/` before making a new one.
- Shared colors are in `client/ui/colors.css`.
- An error says what to do next.

## Tests

- Every change comes with its test, which fails without it.
- Test what the user sees, not how the code does it.
- Test only what no other test sees.
- The title of a test is a sentence that says who does what.
- Run `npm run check` and `npm test` after every change.
- Say what was not tested.
