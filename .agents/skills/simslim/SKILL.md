---
name: simslim
description: use when doing anything with an ios simulator unless the user says no slimsim or not slim or anything like that
---

# simslim (also called "slimsim")

`simslim` (`brew install mobai-app/tap/simslim`) cuts an iOS simulator from about 2.6 GB to about 0.5 GB. Use it for every simulator task unless the user says not to. Pass the UDID, never `booted`.

1. `simslim list` shows each simulator and how slim it is.
2. Slim yours: `simslim auto <udid>` (reboots it). System services stay available: one starts when an installed app asks for it and stops after 30s unused (`--idle 2m` keeps it longer).
   - The first call to a stopped service can take 10 to 25 seconds. That is expected, not a bug.
   - Built-in apps and widgets cannot start slimmed services. For home screen widgets or Live Activities add `--except widgets --keep com.apple.linkd`.
3. A booted simulator that another agent may be using: do not slim it, the reboot kills their app. Use or create another one, or ask.

If `auto` refuses (not iOS 18.5+), you must not reboot the simulator, or you need anything else (`on`, `--except`/`--keep`, `enable`/`disable`, `doctor`, `verify`, `watch`, profiles, clone, measure), read `manual.md` in this skill's folder.

`simslim erase`, `delete`, `disk-clean` destroy data: only when the user asked. A slim simulator still counts toward any limit on booted simulators.
