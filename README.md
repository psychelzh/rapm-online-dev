# RAPM Online Dev

Browser-based RAPM experiment port targeting jsPsych and JATOS.

This repository is a static JATOS-friendly study asset folder: `index.html` can
be served directly during development, and the same files can later be placed
inside a JATOS study component.

## Development

```powershell
npm run dev
```

Then open:

```text
http://127.0.0.1:5174/
```

The dev server is only for local browser testing. JATOS will serve these files
from its own study assets directory.

## Source Material

The original local PsychoPy version lives at:

```text
C:\Users\liang\OneDrive\Documents\Research\experiments\rapm-dev
```

The initial web config mirrors its phase structure:

- Practice: 12 items, 10 minutes
- Formal: 36 items, 40 minutes
- Item image pattern: one matrix image plus eight option images per item

The task component starts with a minimal title screen. Participant identifiers
should normally come from JATOS or URL parameters such as `participant_id`;
demographics can be collected in a separate JATOS component if needed.

This repository includes an optional `consent.html` component for that purpose.
Use it before `index.html` in a two-component JATOS study when you need consent,
age, gender, vision, education, device, and environment confirmation.
The consent text lives in `configs/consent.json` so wording/version updates do
not require code changes.

Stimulus images are ignored by git. For local testing, copy the original
`stimuli/images` folder and `stimuli/answers.txt` into this repository's
`stimuli` folder.

The runtime config uses optimized lossless WebP assets in `stimuli/optimized`.
Generate them from the original JPG files with:

```powershell
npm run build:stimuli
```

This keeps each question image separate and combines each item's eight answer
options into one sprite, reducing image requests from 432 files to 96 files.
The task runtime references `stimuli/optimized` only; original JPG files are
source material for regeneration and do not need to be included in deployment
packages.

The project vendors jsPsych in `vendor/jspsych` so the JATOS study does not
depend on a public CDN at runtime.

## JATOS Notes

When running inside JATOS, `index.html` loads `jatos.js` from the study component
context. During local development, the app detects that JATOS is absent and runs
in standalone mode.
