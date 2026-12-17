# Last Arc Companion 2.0 — Backer release gate

Run from the repository root on the v2 branch. This checklist is for a release candidate, not a production deployment authorization.

## 1. Protect existing player data first

- [ ] Record the deployed URL/origin and current version.
- [ ] On the existing release, export each character using native JSON. Verify that the JSON includes the correct ID, abilities, equipment and notes; include portrait data when available.
- [ ] Copy the exact existing `last-arc-character-storage` localStorage value to a safe file before upgrading. Never edit the only copy.
- [ ] Use a separate, sacrificial browser profile for upgrade tests. Preview and production URLs have separate browser storage; do not assume that a different origin migrates production characters automatically.
- [ ] Keep only one active companion tab while editing. Cross-tab merge/conflict resolution is not part of this release.
- [ ] Do not clear site data or uninstall the PWA to fix a save error until backups are verified.

## 2. Automated gate

```bash
pnpm install --frozen-lockfile
node scripts/release-check.mjs
```

The script validates workspace manifests and canonical JSON registries, runs the dice and game-data test commands, and runs the companion test suite, lint and production build. It does not deploy, publish, or change versions. A failed command blocks release. If a package exposes a different test command, adjust the script to use that package's actual non-watch test command rather than skipping coverage.

Use `node scripts/release-check.mjs --static-only` for the registry sanity check alone; this is not sufficient for release.

## 3. Returning players and recovery

- [ ] In the test profile, reproduce a valid 0.x save at the same origin, then load the v2 app. Verify ID, notes, class levels, HP/MP, inventory, talent/technick history, Atlas setting and portrait.
- [ ] Repeat with a pre-flag save without `hasCharacter`; preserve even a character named Kress.
- [ ] Repeat with the explicit `hasCharacter: false` fixture; confirm the roster stays empty.
- [ ] Verify that existing v2 roster records still reload, including selected character.
- [ ] Select an existing raw backup in the test profile; deliberately put malformed JSON or an unsupported version in storage. Reload only this test profile. Confirm the recovery screen appears instead of an empty roster and download the exact original bytes.
- [ ] Simulate a localStorage write error in the regression test or an isolated test harness. Confirm both the original saved data and the latest available in-memory roster can be downloaded; the app blocks further character changes.
- [ ] Verify that Settings > Roster recovery downloads valid roster JSON and that a character's native export still includes its portrait if available.

Recovery downloads are developer recovery artifacts, not a new in-app whole-roster importer. Portrait images are stored separately in IndexedDB. A normal single-character native export is still the supported portable backup format including portrait data.

## 4. End-to-end player journey

- [ ] Fresh profile: create a character in Studio; roster and Home show the same character.
- [ ] Create a second character; edit and save each without overwriting the other.
- [ ] Duplicate, import, and delete characters; confirm collision handling and active selection. Test canceling a destructive confirmation.
- [ ] Import native JSON and a representative Foundry actor. Round-trip export and confirm identity, classes, attributes, equipment and notes. Foundry format may not preserve every native-only field.
- [ ] In Codex, search/filter races, classes, skills, equipment, talents and technicks. Check Core/Atlas availability.
- [ ] In Equipage, acquire, equip, unequip and remove gear; check bulk, gold and slot changes. Try an incompatible item and confirm the intended restriction.
- [ ] In Adventure, change HP/MP, Break and Hero Points; roll initiative, attacks, damage and skills; add notes and check the displayed results.
- [ ] Navigate between Adventure and Equipage; verify this character's transient dice log stays consistent. Switch characters and confirm dice logs do not leak. Refresh and verify durable character state, not transient rolls.
- [ ] Advance a character and verify history, permitted undo/backstep and ability reconciliation. Switch to the other character to confirm isolation.
- [ ] Refresh twice, close and reopen: check roster, active selection, progression and notes.

## 5. Mobile and PWA

- [ ] Test at 390 px, 768 px and desktop width; no clipped controls, modal overflow or unreachable navigation.
- [ ] Use keyboard navigation and check focus, labels, disabled state and confirmation flow.
- [ ] Install/open from a supported browser; use the app online first, then repeat essential local actions offline.
- [ ] Reconnect and test the service-worker update path with real test-profile data. Check that the loaded app and release notes identify the intended version.
- [ ] Check browser console and network panel for unexpected exceptions or missing assets.

## 6. Release decision

- [ ] All automated checks pass cleanly on the actual v2 checkout.
- [ ] All applicable manual checks pass on a preview deployment.
- [ ] Document any known limitation and share it with backers.
- [ ] Confirm the deployment target and inspect CI, version-bump automation and PWA configuration before publishing.
- [ ] Preserve the raw pre-upgrade save and known-good release. Do not assume a code rollback can read the new roster schema. If rollback is required, separately recover any newer character edits and use an appropriate verified backup.

Local browser storage is not cloud sync. Roster recovery cannot reconstruct missing portraits or deleted files. Release readiness depends on real-repository and device testing, not the existence of this checklist.
