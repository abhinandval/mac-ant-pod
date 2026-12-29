# Working on MacAntPod

Follow @CONTRIBUTING.md. It holds the coding, commit and licensing rules. @docs/PRD.md holds the scope.

- Run project commands through mise tasks (`mise tasks` lists them). Add a task instead of a loose script.
- Finish a change by running `mise run check`.
- Never bypass Git hooks with `--no-verify`.
- Interface changes are design first: change the kit, show the renders, and wait for approval before changing the app. The kit and the app must match pixel for pixel (see "Changing the interface" in CONTRIBUTING.md).
