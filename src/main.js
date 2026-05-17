import { loadExperimentConfig } from "./config.js";
import { buildSections } from "./items.js";
import { finishStudy, isJatosAvailable } from "./jatos-adapter.js";
import { RapmExperimentPlugin, renderCompletionScreen } from "./rapm-plugin.js";

const app = document.querySelector("#app");

function renderError(error) {
  app.innerHTML = `
    <section class="error-screen" role="alert">
      <h1>初始化失败</h1>
      <p>${escapeHtml(error.message)}</p>
    </section>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function bootstrap() {
  try {
    if (typeof window.initJsPsych !== "function") {
      throw new Error("jsPsych 未加载，请检查 vendor/jspsych/index.browser.min.js。");
    }

    const { sequence, layout } = await loadExperimentConfig();
    const { practice, formal } = await buildSections(sequence);

    app.innerHTML = "";
    let submittedResult = null;

    const jsPsych = window.initJsPsych({
      display_element: app,
      on_trial_start: () => {
        if (isJatosAvailable() && typeof window.jatos.addAbortButton === "function") {
          window.jatos.addAbortButton();
        }
      },
      on_finish: async (data) => {
        const values = data.values();
        submittedResult = values[0] ?? null;
        await exitFullscreenSafely();
        finishStudy(submittedResult);
        console.info("jsPsych data", values);
      },
    });

    await jsPsych.run([
      {
        type: RapmExperimentPlugin,
        sequence,
        layout,
        practice,
        formal,
      },
    ]);

    if (!isJatosAvailable()) {
      const finalData = submittedResult ?? jsPsych.data.get().values()[0];
      renderCompletionScreen(app, finalData);
    }
  } catch (error) {
    renderError(error);
  }
}

if (isJatosAvailable() && typeof window.jatos.onLoad === "function") {
  window.jatos.onLoad(bootstrap);
} else {
  bootstrap();
}

async function exitFullscreenSafely() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Some browsers reject fullscreen changes outside user gestures.
  }
}
