# simslim manual: plain slim mode and everything else

Read this when `simslim auto` does not fit (not iOS 18.5+, a booted simulator you must not reboot, a fixed profile for CI) or for any command beyond `auto`. Plain slim (`simslim on`) turns services off for good instead of starting them on demand.

## Plain slim (`on`)

1. `simslim list` shows every simulator with its state, e.g. `booted · 0/173 slim` (stock) or `173/173 slim`.
2. If the simulator you will use is not slim, slim it first. Pass the UDID, never `booted`.
   - Shut down, or yours alone: `simslim on <udid>` (persists the settings and reboots it slim; `--preserve-boot-state` leaves a shut-down one shut down).
   - Booted and in use by you, reboot unwanted: `simslim on <udid> --no-reboot`.
   - Booted and possibly in use by another agent: do not touch it. A reboot kills their app and Maestro run. Use or create another simulator, or ask.
3. `simslim on` is idempotent: running it again only applies what is missing.

## Keep what the task needs

Slimming turns features off on purpose. Name what you need:

| Task | Command |
|---|---|
| Home screen widgets, Live Activities | `simslim on <udid> --except widgets --keep com.apple.linkd` (without linkd, widget buttons do nothing) |
| StoreKit, in-app purchase, App Store, remote push | `--except store` |
| Universal links, associated domains | `--except web` |
| iCloud, Apple Account, iCloud Keychain, Sign in with Apple | `--except icloud` |
| Photos picker, photo library | `--except photos` |
| Contacts, Calendar, Reminders pickers | `--except pim` |
| Spotlight, Settings search, Files Recents | `--except search` |
| HealthKit, HomeKit | `--except health` |
| One daemon only (e.g. push) | `--keep com.apple.apsd` |

Several: `--except widgets,store`. `simslim profiles` lists all categories, `simslim profiles <id>` the daemons in one.

Need a feature for a while on a slim, booted simulator, without a reboot:
`simslim enable <udid> icloud,photos`, later `simslim disable <udid> icloud,photos`. Add `--save profile.json` to record the change in a profile file too.

Check that the features a test needs work: `simslim doctor <udid> --requires push,storekit,universal-links` (exit code non-zero if one is broken; `simslim doctor --list` for the ids).

Check that a simulator still matches a profile exactly (catches one recreated or erased to stock): `simslim verify <udid> --profile ci.json || simslim on <udid> --profile ci.json`.

## When something looks broken

If a system feature fails on a slim simulator (a picker stays empty, a widget never updates, a purchase sheet does not appear, a link does not open the app), suspect slimming first: `simslim doctor`, then `simslim enable` the category and try again, before changing app code. To rule it out fully: `simslim off <udid>` puts the simulator back to stock with a reboot.

## Other commands

- `simslim status <udid>`: which managed daemons are disabled (not a process count).
- `simslim measure <udid>`: real memory of a booted simulator. `simslim top`: live view of all.
- `simslim boot <udid>` / `simslim shutdown <udid>`: boot and wait for services, shut down.
- `simslim clone <udid> <name>`: copy a simulator with its slim profile (do this before risky changes). `simslim repair-clone <source> <clone>` fixes a clone made another way.
- `simslim watch`: slims every simulator until Ctrl-C, a shut-down one before it boots. Useful for xcodebuild parallel-testing clones (`--set` the testing device set). It can run as a Homebrew service (`brew services start simslim`, profile at `$(brew --prefix)/etc/simslim.json`), which slims every simulator at login; only start it if the user asks.
- `--profile file.json` instead of `--except`/`--keep` for a repeatable setup: `{"name":"dev","except":["widgets"],"keep":[]}`. `simslim profile [path]` builds one interactively.
- `simslim erase`, `simslim delete`, `simslim disk-clean` destroy data: only when the user asked.

Slow machine and `context deadline exceeded`: add `--boot-timeout 15m`.

A slim simulator still counts toward the machine's limit on booted simulators and native builds; project rules about how many agents may run simulators stay in force.
