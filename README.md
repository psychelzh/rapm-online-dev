# RAPM JATOS Component

Reusable jsPsych/JATOS component for the Raven Advanced Progressive Matrices task.

This repository is now the RAPM task component only. Consent, demographic forms,
and battery-level flow should live in the host JATOS study.

The previous full study scaffold is preserved on the `archive` branch.

## Component Entry

In JATOS, add a component whose HTML file path is:

```text
index.html
```

The component starts the RAPM task directly. If the host battery should run in
fullscreen, request fullscreen in the preceding instruction or consent component
before calling `jatos.startNextComponent()`.

## Battery Integration

The component reads participant information from:

1. `jatos.studySessionData.participant`
2. `jatos.studySessionData.consent_info.participant`
3. URL parameters such as `participant_id`, `id`, `PROLIFIC_PID`, or `workerId`
4. JATOS IDs

When the task is complete, it sends the RAPM result to JATOS and advances to the
next component when one exists. If it is the final component, it ends the study.

## Development

```powershell
npm run dev
```

Open:

```text
http://127.0.0.1:5174/index.html?participant_id=test
```

## Stimuli

Copy the original files into:

```text
stimuli/images
stimuli/answers.txt
```

Then generate optimized WebP stimuli:

```powershell
npm run build:stimuli
```

The component uses `stimuli/optimized` at runtime.

## Check

```powershell
npm run check
```

## Versioning

This component follows semantic versioning:

- MAJOR: changes that affect task interpretation, scoring, stimuli, timing, item order, result field compatibility, or JATOS integration contracts.
- MINOR: added capabilities or backward-compatible improvements that do not change existing data meaning.
- PATCH: bug fixes, layout fixes, text fixes, and small performance improvements that do not change task logic or data structure.

Record changes in `CHANGELOG.md`. RAPM result data includes `component_version`
so exported data can be traced back to the component version used during a run.

## Local JATOS Test

Build a JATOS study archive:

```powershell
npm run package:jatos
```

Then open local JATOS:

```text
http://127.0.0.1:9000/jatos/login
```

For the first import, start JATOS without live mounting:

```powershell
npm run jatos:local
```

Import the generated `.jzip` from `dist`, then run the `RAPM` component with a
personal single link or the JATOS test run button.

To preview local edits without rebuilding the `.jzip` after every change, import
the component once, then run:

```powershell
npm run jatos:live
```

This restarts the local Docker JATOS container and mounts this repository as the
study assets folder `rapm_component`. JATOS still uses its database record for
the study/component, but the HTML, JavaScript, CSS, configs, and stimuli are read
directly from the working tree.
