import { loadExperimentConfig } from "./config.js";
import { buildSections } from "./items.js";
import { isJatosAvailable, onJatosReady } from "./jatos-adapter.js";

const app = document.querySelector("#app");

function renderError(error) {
  app.innerHTML = `
    <section class="panel">
      <h1>初始化失败</h1>
      <p>${escapeHtml(error.message)}</p>
    </section>
  `;
}

function renderBootstrapSummary({ practice, formal, layout }) {
  const runtimeLabel = isJatosAvailable() ? "JATOS" : "Standalone";
  const debugLabel = layout.debug_mode ? "Debug" : "Normal";

  app.innerHTML = `
    <section class="panel">
      <div class="eyebrow">${runtimeLabel} / ${debugLabel}</div>
      <h1>RAPM Online</h1>
      <dl class="summary-grid">
        <div>
          <dt>Practice</dt>
          <dd>${practice.items.length} items</dd>
        </div>
        <div>
          <dt>Formal</dt>
          <dd>${formal.items.length} items</dd>
        </div>
        <div>
          <dt>Navigation</dt>
          <dd>${layout.max_visible_nav} visible</dd>
        </div>
      </dl>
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
    const { sequence, layout } = await loadExperimentConfig();
    const { practice, formal } = await buildSections(sequence);
    renderBootstrapSummary({ practice, formal, layout });
  } catch (error) {
    renderError(error);
  }
}

onJatosReady(bootstrap);
