# Contributing to MacAntPod

Thanks for helping. [The PRD](docs/PRD.md) says what we are building and what is out of scope.

## Getting started

You need macOS 26 or later, Xcode 27.3 and [mise](https://mise.jdx.dev) 2026.12.16 or later. In a fresh clone, run:

```sh
mise trust
mise install
mise run start
```

`mise install` fetches the exact tool versions in `mise.lock` and sets up the Git hooks. `mise run start` builds the app and opens it. You can also work in Xcode as usual.

Every project script is a mise task, so add new ones to `mise.toml`:

| Command | What it does |
| --- | --- |
| `mise run start` | Build the app and open it |
| `mise run start-test` | Build and open a copy with its own sandbox and library, for trying changes without touching yours |
| `mise run check` | Everything a pull request must pass: lint, test and build |
| `mise run fix` | Format code and fix what can be fixed automatically |
| `mise run lint` | Check formatting, code rules, workflows and leaked secrets |
| `mise run lint-commits` | Check your commit messages and scan the commits for secrets |
| `mise run test` | Test `PodcastCore` |
| `mise run build` | Build the app |
| `mise run xcode` | Open the project in Xcode |
| `mise run design` | Rebuild the design file from `design/kit` (see [its README](design/README.md)) |

## Making a change

1. For anything bigger than a small fix, open an issue first so we can agree on the approach.
2. Branch from `main`, for example `fix/resume-position` or `feature/opml-import`.
3. Keep each pull request to one change. Put unrelated cleanup in its own pull request.
4. A pull request needs passing checks and one maintainer's approval.
5. We merge by rebase, never squash, so your commits land on `main` as you wrote them. Tidy them up before review.

## Changing the interface: design first

The design kit in [`design/`](design/README.md) is the source of truth for how the app looks and behaves on screen. Change the kit first, then the app, so the two never drift apart:

1. **Decide.** Agree on the change in an issue: what it looks like, its states, and how it adapts to size.
2. **Put it in the kit.** Change the scripts in `design/kit`, run `mise run design`, and render the affected screens with `mise run design-preview`.
3. **Review the renders.** A maintainer looks at them. Fix what they find in the kit, render again, and repeat until it is approved.
4. **Build the app** to match the approved kit, then compare a screenshot of the app with the render at the same window size.
5. **Commit the design first.** The kit change goes in a commit before, or together with, the app change it describes.

This holds when the trigger is something you found in the running app, such as a real column width or how SwiftUI behaves on resize. You may try things in the app to learn the facts, but put what you learn into the kit and get it reviewed before you commit the app change. Never adjust the interface in the app alone and update the kit later.

**Pixel for pixel.** The kit and the app must look the same, pixel for pixel as far as possible: sizes, spacing, corner radius, colors, type and symbols. Any visible difference is a bug in one of them. Settle which side is right, fix the kit first if it is wrong, and then the app. For system controls the native control is right, so the kit's drawing is corrected to match it.

## Commits

**Atomic.** Each commit makes one complete change, with its tests and docs, and passes `mise run check` on its own. If the subject needs an "and", split it. Keep refactoring apart from changes in behavior. `git add -p` helps, and the hooks check only what you staged.

**[Conventional](https://www.conventionalcommits.org/en/v1.0.0/).** Write `type(scope): subject`. The scope is optional.

```text
fix(player): keep the position when a stream drops

The engine reports zero while reconnecting, and we saved that.
```

- Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `style`, `build`, `ci`, `chore`, `revert`.
- Write the subject as an instruction, in 72 characters or fewer. Use the body to say why.
- Mark a breaking change with `!`, as in `feat(core)!: replace the feed identity`.

## Git hooks

[hk](https://hk.jdx.dev) runs these from `hk.pkl`:

- **pre-commit** formats staged Swift files, then checks code rules, large files, merge markers, workflows and leaked secrets ([Betterleaks](https://github.com/betterleaks/betterleaks)).
- **commit-msg** checks the Conventional Commits format.
- **pre-push** scans every new commit for secrets and runs the tests.

CI repeats these checks, so skipping a hook with `--no-verify` only delays the failure. If a real secret was ever committed, revoke it; deleting it from the code is not enough.

## Design principles

These guide judgment in design and review. When two of them pull apart, choose the code that is easier to read and change.

**Keep it small**
- **KISS:** choose the plainest solution that works. Clever code needs a reason.
- **YAGNI:** build what the current change needs. No options, layers or parameters for a future that may not come.
- **DRY:** give each rule one home. Two pieces of code that merely look alike can stay separate until a third shows what they share.

**SOLID, in Swift terms**
- **Single responsibility:** a type has one reason to change. `FeedParser` reads feeds, `Library` stores them, `FeedService` connects the two.
- **Open/closed:** add a case or a type instead of threading another flag through existing code.
- **Liskov substitution:** anything that conforms to a protocol keeps all its promises. Prefer structs, enums and protocols to subclassing.
- **Interface segregation:** ask only for what you use. Pass a value or a closure before a whole object.
- **Dependency inversion:** rules don't create their own network, clock or disk. `FeedService` takes its `fetch` closure and `Library` takes `now`, which is why both are easy to test. Add a protocol only when it has two real implementations, counting test doubles.

**Clean code**
- Names say what something means, so a comment doesn't have to.
- A function does one thing at one level of detail. If you want a comment to label a section of it, extract that section.
- Use guard clauses instead of deep nesting, and enums instead of several related booleans.
- Separate asking from doing: a function returns an answer or changes something, and its name says which.
- Delete dead and commented-out code. Git remembers it.
- **Boy Scout rule:** leave code a little cleaner than you found it, in its own `refactor` commit.

## Coding standards

**Structure**
- Feeds, storage and episode rules go in `Packages/PodcastCore`, which never imports SwiftUI or AppKit. The app target holds only interface and playback code.
- All saved data goes through `Library`. Views never run SQL.
- Never edit a database migration that has shipped. Add a new one.

**Swift**
- `swift format` settles style. Don't argue with it in review.
- Use Swift 6 concurrency: `async`/`await`, actors and `Sendable`. Explain any `@unchecked Sendable` or `nonisolated(unsafe)` in a comment.
- No force unwraps or `try!` outside tests.
- Don't hide errors. Show the listener what failed, or comment on why it is safe to ignore.
- Leave no new compiler warnings.
- Comment on why, not what.

**Interface**
- Follow Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/). Use system controls, SF Symbols and system colors, and give the reason for any exception in the pull request.
- Every action works from the keyboard and has a VoiceOver label.
- No web views.

**Tests**
- Changes to `PodcastCore` come with tests. A bug fix includes a test that failed before it.
- Tests never use the network. Use `FakeServer` for feeds.

**Dependencies and privacy**
- GRDB is the only dependency. Discuss a new one in an issue first.
- No analytics or tracking. The app contacts only feeds, their media and artwork hosts, and the podcast search directory.

## Licensing

MacAntPod uses the [Apache License 2.0](LICENSE), and contributions are accepted under the same license.

AntennaPod is GPL-3.0. You may use it to understand behavior, but never copy or translate its code, text or artwork into this project.
