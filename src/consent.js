import { isJatosAvailable, onJatosReady } from "./jatos-adapter.js";

const app = document.querySelector("#app");

onJatosReady(bootstrap);

async function bootstrap() {
  try {
    const consentText = await loadConsentText();
    renderConsent(consentText);
  } catch (error) {
    renderError(error);
  }
}

async function loadConsentText() {
  const response = await fetch("configs/consent.json", { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`无法加载知情同意文本: ${response.status}`);
  }

  return response.json();
}

function renderConsent(consentText) {
  const inferred = inferParticipantId();
  const showParticipantInput = !inferred.participant_id;
  const paragraphs = consentText.paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");

  app.innerHTML = `
    <section class="consent-screen">
      <form class="consent-panel">
        <div class="consent-heading">
          <h1>${escapeHtml(consentText.title)}</h1>
          <p>${escapeHtml(consentText.subtitle)}</p>
        </div>

        <div class="consent-copy">
          ${paragraphs}
        </div>

        ${showParticipantInput ? `
          <label>
            <span>被试编号</span>
            <input name="participant_id" autocomplete="off" required>
          </label>
        ` : `
          <input name="participant_id" type="hidden" value="${escapeAttribute(inferred.participant_id)}">
        `}

        <div class="form-grid">
          <label>
            <span>年龄</span>
            <input name="age" inputmode="numeric" autocomplete="off" required>
          </label>
          <label>
            <span>性别</span>
            <select name="gender" required>
              <option value="">请选择</option>
              <option value="male">男</option>
              <option value="female">女</option>
              <option value="other">其他</option>
              <option value="prefer_not_to_say">不愿透露</option>
            </select>
          </label>
        </div>

        <label>
          <span>视力情况</span>
          <select name="vision" required>
            <option value="">请选择</option>
            <option value="normal_or_corrected">正常或矫正后正常</option>
            <option value="not_normal">存在影响看图的视力问题</option>
          </select>
        </label>

        <div class="form-grid">
          <label>
            <span>教育程度/年级</span>
            <input name="education" autocomplete="off" required>
          </label>
          <label>
            <span>当前设备</span>
            <select name="device" required>
              <option value="">请选择</option>
              <option value="desktop_or_laptop">电脑</option>
              <option value="tablet">平板</option>
              <option value="phone">手机</option>
            </select>
          </label>
        </div>

        <label class="checkbox-row">
          <input name="quiet_environment" type="checkbox" required>
          <span>${escapeHtml(consentText.environment_text)}</span>
        </label>

        <label class="checkbox-row">
          <input name="consent" type="checkbox" required>
          <span>${escapeHtml(consentText.agreement_text)}</span>
        </label>

        <p class="form-error" aria-live="polite"></p>
        <button class="primary-action" type="submit">继续</button>
      </form>
    </section>
  `;

  const form = app.querySelector(".consent-panel");
  const error = app.querySelector(".form-error");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const result = buildConsentResult(new FormData(form), inferred, consentText);
    const validation = validateConsent(result);

    if (validation) {
      error.textContent = validation;
      return;
    }

    error.textContent = "";
    await requestFullscreenSafely();
    continueToTask(result);
  });
}

function buildConsentResult(formData, inferred, consentText) {
  const participant = {
    participant_id: normalizeField(formData.get("participant_id")),
    age: normalizeField(formData.get("age")),
    gender: normalizeField(formData.get("gender")),
    vision: normalizeField(formData.get("vision")),
    education: normalizeField(formData.get("education")),
    device: normalizeField(formData.get("device")),
    quiet_environment: formData.get("quiet_environment") === "on",
  };

  const result = {
    component: "consent-or-info",
    time_created: new Date().toISOString(),
    runtime: isJatosAvailable() ? "jatos" : "standalone",
    participant,
    consent: {
      agreed: formData.get("consent") === "on",
      version: consentText.version,
    },
  };

  if (inferred.source) {
    result.participant_id_source = inferred.source;
  }

  if (isJatosAvailable() && typeof window.jatos.addJatosIds === "function") {
    window.jatos.addJatosIds(result);
  }

  return result;
}

function validateConsent(result) {
  const participant = result.participant;

  if (!participant.participant_id) {
    return "请填写被试编号。";
  }

  if (!participant.age || Number.isNaN(Number(participant.age))) {
    return "请填写有效年龄。";
  }

  if (!participant.gender || !participant.vision || !participant.education || !participant.device) {
    return "请完整填写基本信息。";
  }

  if (!participant.quiet_environment) {
    return "请确认作答环境。";
  }

  if (!result.consent.agreed) {
    return "需要勾选知情同意后才能继续。";
  }

  return "";
}

function continueToTask(result) {
  if (isJatosAvailable()) {
    const sessionData = window.jatos.studySessionData ?? {};
    sessionData.consent_info = result;
    sessionData.participant = result.participant;
    window.jatos.studySessionData = sessionData;

    if (typeof window.jatos.startNextComponent === "function") {
      window.jatos.startNextComponent(result);
      return;
    }
    if (typeof window.jatos.submitResultData === "function") {
      window.jatos.submitResultData(result, () => window.location.assign("index.html"));
      return;
    }
  }

  window.localStorage.setItem("rapmConsentInfo", JSON.stringify(result));
  const url = new URL("index.html", window.location.href);
  url.searchParams.set("participant_id", result.participant.participant_id);
  window.location.assign(url.toString());
}

async function requestFullscreenSafely() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Browsers can deny fullscreen; the task can still proceed.
  }
}

function inferParticipantId() {
  const params = new URLSearchParams(window.location.search);
  const jatos = window.jatos ?? {};
  const participant_id =
    params.get("participant_id") ||
    params.get("id") ||
    params.get("PROLIFIC_PID") ||
    params.get("workerId") ||
    jatos.workerId ||
    jatos.studyResultId ||
    "";

  let source = "";
  if (params.get("participant_id") || params.get("id")) {
    source = "url";
  } else if (params.get("PROLIFIC_PID") || params.get("workerId")) {
    source = "platform_url";
  } else if (jatos.workerId || jatos.studyResultId) {
    source = "jatos";
  }

  return {
    participant_id: normalizeField(participant_id),
    source,
  };
}

function renderError(error) {
  app.innerHTML = `
    <section class="error-screen" role="alert">
      <h1>初始化失败</h1>
      <p>${escapeHtml(error.message)}</p>
    </section>
  `;
}

function normalizeField(value) {
  return String(value ?? "").trim();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}
