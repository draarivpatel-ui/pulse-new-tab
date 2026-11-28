# Security policy

## Reporting a vulnerability

Use the private GitHub Security Advisory form at [Report a vulnerability](https://github.com/draarivpatel-ui/pulse-new-tab/security/advisories/new). Do not open a public issue, pull request or discussion with exploit details.

Never include a live secret, token, cookie, private key, victim hostname or proprietary payload in a report. Use synthetic values and redacted transcripts.

## Supported versions

| Version | Status |
| --- | --- |
| latest `main` | Supported |

Security fixes are applied to the latest state of the default branch.

## Scope

This policy covers the static Pulse new-tab browser page, including quick-link import and export, local storage handling, keyboard shortcuts, NASA APOD fetching and rendering, embedded APOD media, local assets and test tooling.

In scope:

- A cross-site scripting or HTML injection path through quick-link names, imported JSON, settings, NASA APOD payloads or rendered output.
- A URL-normalization flaw that stores or activates a dangerous scheme such as `javascript:` after validation.
- An APOD media embedding flaw that bypasses validation or executes attacker-controlled code outside the intended media frame or player.
- An import or export flaw that corrupts stored links, bypasses validation or executes attacker-controlled content.
- A static asset or markup flaw that loads attacker-controlled executable content.

Out of scope:

- Vulnerabilities in NASA, Google, YouTube or another third-party service itself.
- Browser vulnerabilities, operating system compromise or physical access to the machine.
- Damage caused by modified copies of the static application that do not come from this repository.
- Rate limits or availability of the public NASA APOD service, unless a report shows a specific validation or output integrity failure in this repository.

## Coordinated disclosure

- Acknowledgment: within 3 business days.
- Initial triage: within 14 calendar days.
- Fix or mitigation target: within 90 calendar days for confirmed reports.
- Coordinated public disclosure: up to 90 days by default, adjusted by mutual agreement when exploitation or user risk requires a different date.
