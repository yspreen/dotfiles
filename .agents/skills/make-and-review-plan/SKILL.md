---
name: make-and-review-plan
description: Use when the user says "make a plan and review the plan". Only use it on that exact phrase.
---

I want you to come up with a plan, then send the whole plan and all the requirements to a Astra High subagent. See if Astra signs off. If the Astra subagent does not sign off, iterate on the plan and start a new Astra subagent that doesn't have any context to evaluate the plan against all the requirements again. Do this until a blank new Astra subagent that doesn't have any prior context sees the full plan & reqs and signs off on it.
If the user says make a plan, review it, implement it, you don't have to ask the user for their ok after Astra signs off. Go ahead and implement it
