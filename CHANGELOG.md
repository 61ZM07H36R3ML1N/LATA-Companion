# Changelog

All notable changes to **Last Arc: Tactics Analogue — Character Companion** will be documented in this file.

This project follows the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format and uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.0.0-rc.1] - 2026-12-18

### Project Rebirth — Release Candidate 1

The Last Arc Companion has evolved from a digital character
sheet into a dedicated tabletop companion application.

This release candidate marks the transition from active
development to backer release stabilization.

### Added

- Multi-character roster management.
- Dedicated Character Studio workspace.
- Adventure workspace for live tabletop gameplay.
- Equipage workspace with merchant, inventory, and loadout management.
- Searchable Val'Daera Codex.
- Shared session dice and initiative tracking.
- Character backup and roster recovery controls.
- Progressive Web App offline asset and update notifications.
- Isolated Cloudflare preview deployment workflow.
- Automated release validation checks.

### Changed

- Restructured the project into a pnpm and Turborepo monorepo.
- Centralized shared game data, types, and dice functionality.
- Redesigned navigation around dedicated companion workspaces.
- Improved character persistence and storage recovery.
- Updated continuous integration for the monorepo architecture.

### Fixed

- Duplicate version prefix in the companion header and footer.
- Character portrait state synchronization.
- Character reconciliation memoization issues.
- JSON import type validation.
- TypeScript, ESLint, and regression test failures.

### Release Validation

- Automated release checks passed.
- Production build passed.
- Desktop preview smoke testing passed.
- Character and equipment persistence verified after reload.

### Release Status

This is a pre-release candidate. Mobile installation, offline
gameplay, legacy character migration, and final backer
acceptance testing remain pending.


## [0.4.42] - 2026-11-14

### Fixed

- Corrected IndexedDB portrait persistence to wait for transaction completion before confirming writes and deletions.
- Fixed portrait synchronization between mounted character views after uploading, replacing, or removing an image.
- Fixed native character backup restoration to prevent stale portraits from remaining when imported character data does not include an image.
- Added validation for character identifiers before restoring portrait data from native JSON backups.

### Improved

- Strengthened reliability of local-first portrait management.
- Improved consistency between the character dashboard, character editor, and native JSON import workflow.
- Preserved the application's existing offline-ready architecture and network functionality.

### Verification

- Previous portrait lifecycle verification completed successfully across nine functional checks.
- Follow-up regression validation and CI status should be confirmed for this release commit before publication.

### Notes

- This release builds on the character portrait functionality introduced through PR #23.
- Portrait storage remains local to the device using IndexedDB.
- Native character JSON backups support embedded portrait data.
- No remote portrait storage, cloud account requirement, or backend service was introduced.

### Related Pull Requests

- [#23 — Local-first character portraits](https://github.com/61ZM07H36R3ML1N/last-arc-sheet/pull/23)
- [#24 — Portrait persistence and synchronization hardening](https://github.com/61ZM07H36R3ML1N/last-arc-sheet/pull/24)

## [0.4.16] - 2026-11-08
Added

- Added 10 automated component regression tests for CharacterEditorModal.

- Added React Testing Library, @testing-library/user-event, and @testing-library/jest-dom for UI interaction testing.

- Added jsdom support for React component tests in Vitest.

- Added shared test setup with automatic component cleanup.

- Added regression coverage for:

- Character creation and initialization.

- Character editing and saving.

- Cancellation without modifying character data.

- Rejected and confirmed character replacement.

- Unsaved changes being discarded when reopening the editor.

- Locked progression and ancestry controls in Edit mode.

- Equipment and inventory preservation during character editing.

### Improved

- Strengthened character lifecycle regression coverage using non-default character data.

- Verified preservation of HP, MP, temporary resources, Break Gauge state, Hero Points, and gold during character editing.

- Verified preservation of character identity, class progression, Technicks, talents, attributes, and ancestry.

- Added populated equipment fixtures covering weapons, armor, and accessories.

- Added inventory fixtures to verify item identity and collection integrity.

- Expanded Vitest test discovery to include .test.tsx files while maintaining existing engine tests.

### Testing

- 10 Character Editor component tests passing.

- 128 total automated tests expected, including 118 existing engine tests.

- Character Editor component suite completed successfully.

- Full test suite and production build passed during development; final release validation pending.

### Notes

No intentional changes to gameplay calculations or character progression rules.

This release focuses on automated testing, character data integrity, and regression prevention.
## [0.4.5] - Pending verification

The next development release will focus on mechanical accuracy, regression testing, and improvements to character combat calculations.

### In Progress
- Break Gauge calculation corrections.
- Weapon damage modifier improvements.
- Attack skill selection enhancements.

> Release notes will be finalized after implementation, testing, and release.

---

## Previous Development Milestones

The following capabilities have been implemented during the project's pre-1.0 development. Their original release versions and dates should be verified against Git history before assigning them to individual releases.

### Character Management
- Digital character sheet with persistent character data.
- Character attributes, skills, equipment, and derived statistics.
- Support for character options from the Last Arc Corebook and Atlas.
- Character notes and resource tracking.

### Combat and Game Mechanics
- HP and MP resource management.
- Break Gauge and Break Threshold tracking.
- Automated defense calculations.
- Exploding dice roller.
- Skill calculation and auditing.
- Equipment and weapon management.

### Foundry VTT Interoperability
- Character data import and export functionality.
- Foundry-compatible JSON export structures.
- Character attributes and equipment serialization.
- Foundation for future Foundry VTT integration.

### Progressive Web Application
- Installable Progressive Web App architecture.
- Offline-capable application functionality.
- Persistent local character storage.
- Responsive interface for desktop and mobile devices.
- Service worker and web application manifest configuration.

### Engineering and Infrastructure
- React 19 and TypeScript application architecture.
- Vite development and production build tooling.
- Tailwind CSS v4 styling.
- Zustand state management and persistence.
- Cloudflare Pages deployment.
- Automated regression testing.
- Git-based version control and development workflow.

### Repository and Community
- MIT License.
- Code of Conduct.
- Contribution guidelines.
- Security policy.
- Public project documentation.
- Project website and repository metadata.

---

## Versioning Policy

This project uses semantic version identifiers:

**MAJOR.MINOR.PATCH**

- **MAJOR:** Breaking changes to stable application behavior or compatibility.
- **MINOR:** New features and functionality.
- **PATCH:** Bug fixes, corrections, and maintenance updates.

During the `0.x.x` development phase, functionality and data structures may change before the first stable release.

## Release Process

For each release:

1. Update the Unreleased section with completed changes.
2. Categorize changes under Added, Changed, Fixed, Removed, Security, or Deprecated, as applicable.
3. Create a new version heading with the release date.
4. Verify regression tests and production build.
5. Update the application version.
6. Commit the changelog alongside the release changes.
7. Create the corresponding Git tag and GitHub release.

## Project Information

**Application:** [Last Arc Character Companion](https://last-arc.brianjamiel.dev)

**Maintainer:** Brian T Jamiel (6R3M)

**License:** MIT

**Status:** Active pre-1.0 development

---

*Last Arc: Tactics Analogue — Character Companion is an independent, community-focused companion application. It is not an official publication or endorsement of Succubus Publishing unless otherwise stated.*

**Designed, Engineered & Maintained by Brian T Jamiel (6R3M)**
