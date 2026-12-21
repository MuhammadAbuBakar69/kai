# Business Requirements Document — KAI

## Opportunity

AI assistants are moving from chat windows to doing the work. Desktop control is the part
users feel immediately, and the part that is hardest to make trustworthy. KAI takes a
proven, MIT-licensed desktop agent (Jiwa, itself a fork of Opensky) and modernises its AI
integration while keeping its safety mechanisms.

## Objectives

| Objective | Measure |
| --- | --- |
| Ship an installable assistant on both platforms | Installers attached to a GitHub release |
| Trustworthy automation | Allowlist + verification + approvals, each testable |
| Low cost of ownership | No server, no database, no per-user infrastructure |
| Fast for routine work | Exact commands resolved locally, no token spend |
| Clear provenance | MIT notices preserved, original vs modified documented |

## Stakeholders

| Role | Interest |
| --- | --- |
| Owner / maintainer | A credible, honest product; low running cost |
| Users | It works, it is safe, it does not surprise them |
| Upstream authors (Jiwa, Opensky) | Attribution and notices respected |
| Google (provider) | Key usage within terms |

## Business requirements

| ID | Requirement |
| --- | --- |
| B-01 | MIT licence with upstream notices retained and attribution documented |
| B-02 | Distribution through GitHub Releases, no paid infrastructure |
| B-03 | No mandatory subscription; the user brings their own API key |
| B-04 | No telemetry by default; opt-in only |
| B-05 | Honest release notes: no unverified claim of signing or platform testing |
| B-06 | A codebase a single maintainer can keep current (one provider abstraction, one action vocabulary) |

## Risks

| Risk | Mitigation |
| --- | --- |
| A retired Gemini model breaks the app | Model discovered at runtime; ID editable |
| Provider protocol drift | Official SDK instead of hand-rolled requests |
| A misclick causes damage | Verification per input, approval levels, stop control |
| Upstream abandonment | Full source, tests and docs in this repository |
| Trust damage from overclaiming | QA report separates verified from unverified |

## Cost model

Running cost is the user's own Gemini usage. There is no server to pay for. CI minutes are
the only infrastructure cost, and only when a release tag is pushed.
