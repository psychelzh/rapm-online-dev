# Changelog

All notable changes to this RAPM JATOS component are documented here.

This project follows semantic versioning:

- MAJOR: changes that affect task interpretation, scoring, stimuli, timing, item order, result field compatibility, or JATOS integration contracts.
- MINOR: added capabilities or backward-compatible improvements that do not change existing data meaning.
- PATCH: bug fixes, layout fixes, text fixes, and small performance improvements that do not change task logic or data structure.

## 0.1.0 - 2026-05-25

### Added

- Converted RAPM into a reusable jsPsych/JATOS component.
- Added optimized WebP stimuli loading with per-item option sprites.
- Added JATOS `.jzip` packaging script.
- Added Docker-based local JATOS live preview.
- Added mobile landscape handling and responsive stimulus layout.

### Changed

- Removed the built-in consent/info component from the RAPM task.
- Participant data is now read from host JATOS study session data, URL parameters, or JATOS IDs.

### Fixed

- Prevented the submit button from shifting the stimulus layout after all items are answered.
- Improved local completion and fullscreen cleanup behavior.
