# RAPM Online Dev

Browser-based RAPM experiment targeting jsPsych and JATOS.

## Development

```powershell
npm run dev
```

Open:

```text
http://127.0.0.1:5174/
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

The app uses `stimuli/optimized` at runtime.

## JATOS

Use these components in order:

1. `consent.html`
2. `index.html`

`endPage.html` is the shared Chinese completion page for JATOS and local runs.
