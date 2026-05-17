import { isJatosAvailable } from "./jatos-adapter.js";

const ParameterType = window.jsPsychModule?.ParameterType ?? {};

export class RapmExperimentPlugin {
  constructor(jsPsych) {
    this.jsPsych = jsPsych;
  }

  async trial(displayElement, trial) {
    return runRapmExperiment(displayElement, trial, this.jsPsych);
  }
}

RapmExperimentPlugin.info = {
  name: "rapm-experiment",
  version: "0.1.0",
  parameters: {
    sequence: {
      type: ParameterType.OBJECT,
      default: undefined,
    },
    layout: {
      type: ParameterType.OBJECT,
      default: undefined,
    },
    practice: {
      type: ParameterType.OBJECT,
      default: undefined,
    },
    formal: {
      type: ParameterType.OBJECT,
      default: undefined,
    },
  },
  data: {
    participant: {
      type: ParameterType.OBJECT,
    },
    rows: {
      type: ParameterType.OBJECT,
    },
    summary: {
      type: ParameterType.OBJECT,
    },
  },
};

async function runRapmExperiment(displayElement, trial, jsPsych) {
  const participant = await showParticipantForm(displayElement, jsPsych);
  const debugMode = Boolean(trial.layout.debug_mode) || participant.participant_id === "0";
  const runtime = isJatosAvailable() ? "jatos" : "standalone";

  const practice = trial.practice;
  const formal = trial.formal;

  await preloadSection(displayElement, practice, "练习材料");
  await showInstruction(displayElement, practice.instruction, practice.button_text, trial.layout, debugMode);
  const practiceData = await runSection(displayElement, {
    sectionName: "practice",
    config: practice,
    layout: trial.layout,
    debugMode,
  });

  await preloadSection(displayElement, formal, "正式测试材料");
  await showInstruction(displayElement, formal.instruction, formal.button_text, trial.layout, debugMode);
  const formalData = await runSection(displayElement, {
    sectionName: "formal",
    config: formal,
    layout: trial.layout,
    debugMode,
  });

  const result = buildSessionResult({
    participant,
    runtime,
    debugMode,
    practice,
    formal,
    practiceData,
    formalData,
  });

  return result;
}

function showParticipantForm(displayElement, jsPsych) {
  const query = jsPsych.data.urlVariables();
  const inferredId = query.participant_id || query.id || query.PROLIFIC_PID || query.workerId || "";
  const inferredSession = query.session || query.sess || "S1";

  displayElement.innerHTML = `
    <section class="form-screen">
      <form class="participant-form">
        <div class="form-heading">
          <div class="eyebrow">RAPM Online</div>
          <h1>被试信息</h1>
        </div>
        <label>
          <span>被试编号</span>
          <input name="participant_id" autocomplete="off" required value="${escapeAttribute(inferredId)}">
        </label>
        <div class="form-grid">
          <label>
            <span>年龄</span>
            <input name="age" inputmode="numeric" autocomplete="off">
          </label>
          <label>
            <span>性别</span>
            <input name="gender" autocomplete="off">
          </label>
        </div>
        <label>
          <span>场次</span>
          <input name="session" autocomplete="off" value="${escapeAttribute(inferredSession)}">
        </label>
        <label>
          <span>备注</span>
          <textarea name="notes" rows="3"></textarea>
        </label>
        <p class="form-error" aria-live="polite"></p>
        <button class="primary-action" type="submit">开始实验</button>
      </form>
    </section>
  `;

  const form = displayElement.querySelector(".participant-form");
  const error = displayElement.querySelector(".form-error");

  return new Promise((resolve) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      const participant = {
        participant_id: normalizeField(formData.get("participant_id")),
        age: normalizeField(formData.get("age")),
        gender: normalizeField(formData.get("gender")),
        session: normalizeField(formData.get("session")) || "S1",
        notes: normalizeField(formData.get("notes")),
      };

      if (!participant.participant_id) {
        error.textContent = "需要填写被试编号。";
        return;
      }

      error.textContent = "";
      await requestFullscreenSafely();
      resolve(participant);
    });
  });
}

function preloadSection(displayElement, sectionConfig, label) {
  const images = unique(sectionConfig.items.flatMap((item) => [item.question_image, ...item.options]));

  displayElement.innerHTML = `
    <section class="preload-screen">
      <div class="preload-panel">
        <h1>正在加载${escapeHtml(label)}</h1>
        <div class="progress-track">
          <div class="progress-fill" style="width: 0%"></div>
        </div>
        <p class="preload-count">0 / ${images.length}</p>
      </div>
    </section>
  `;

  const fill = displayElement.querySelector(".progress-fill");
  const count = displayElement.querySelector(".preload-count");
  const failures = [];
  let loaded = 0;

  return new Promise((resolve) => {
    if (images.length === 0) {
      resolve({ loaded: 0, failures });
      return;
    }

    const update = () => {
      const percent = Math.round((loaded / images.length) * 100);
      fill.style.width = `${percent}%`;
      count.textContent = `${loaded} / ${images.length}`;

      if (loaded >= images.length) {
        resolve({ loaded, failures });
      }
    };

    images.forEach((src) => {
      const image = new Image();
      image.onload = () => {
        loaded += 1;
        update();
      };
      image.onerror = () => {
        failures.push(src);
        loaded += 1;
        update();
      };
      image.src = src;
    });
  });
}

function showInstruction(displayElement, text, buttonText, layout, debugMode) {
  const delaySeconds = debugMode ? 0 : Number(layout.instruction_button_delay_seconds ?? 0);
  const lines = String(text || "")
    .split("\n")
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");

  displayElement.innerHTML = `
    <section class="instruction-screen">
      <div class="instruction-lines">${lines}</div>
      <button class="primary-action instruction-button" type="button" disabled></button>
    </section>
  `;

  const button = displayElement.querySelector(".instruction-button");
  let remaining = delaySeconds;

  return new Promise((resolve) => {
    const update = () => {
      if (remaining <= 0) {
        button.disabled = false;
        button.textContent = buttonText;
        return;
      }

      button.disabled = true;
      button.textContent = `${buttonText} (${Math.ceil(remaining)}s)`;
    };

    const interval = window.setInterval(() => {
      remaining -= 1;
      update();
      if (remaining <= 0) {
        window.clearInterval(interval);
      }
    }, 1000);

    button.addEventListener("click", () => {
      window.clearInterval(interval);
      resolve();
    });

    update();
  });
}

function runSection(displayElement, { sectionName, config, layout, debugMode }) {
  const items = config.items;
  const durationSeconds = debugMode ? config.durations.debug : config.durations.normal;
  const submitLabel = sectionName === "practice" ? "完成练习" : "提交作答";
  const maxVisibleNav = Number(layout.max_visible_nav ?? 12);
  const showThreshold = getTimerShowThreshold(sectionName, layout, debugMode);
  const redThreshold = getTimerRedThreshold(sectionName, layout, debugMode);

  let currentIndex = 0;
  let navOffset = 0;
  let finished = false;
  const answers = {};
  const responseTimes = {};
  const events = [];
  const sectionStartedAt = performance.now();
  const deadline = sectionStartedAt + durationSeconds * 1000;

  displayElement.innerHTML = `
    <section class="task-screen">
      <header class="task-header">
        <div class="timer" aria-live="polite"></div>
        <div class="section-label">${sectionName === "practice" ? "练习" : "正式测试"}</div>
        <div class="progress-label" aria-live="polite"></div>
      </header>
      <nav class="nav-strip" aria-label="题目导航">
        <button class="icon-button nav-prev" type="button" aria-label="上一组题号">‹</button>
        <div class="nav-items"></div>
        <button class="icon-button nav-next" type="button" aria-label="下一组题号">›</button>
      </nav>
      <div class="stimulus-layout">
        <div class="question-frame">
          <img class="question-image" alt="题目图形">
          <div class="image-fallback question-fallback" hidden>题目图片加载失败</div>
        </div>
        <div class="options-grid" role="radiogroup" aria-label="备选答案"></div>
      </div>
      <footer class="task-footer">
        <button class="primary-action submit-button" type="button" hidden>${submitLabel}</button>
      </footer>
    </section>
  `;

  const timerEl = displayElement.querySelector(".timer");
  const progressEl = displayElement.querySelector(".progress-label");
  const navItemsEl = displayElement.querySelector(".nav-items");
  const prevButton = displayElement.querySelector(".nav-prev");
  const nextButton = displayElement.querySelector(".nav-next");
  const questionImage = displayElement.querySelector(".question-image");
  const questionFallback = displayElement.querySelector(".question-fallback");
  const optionsGrid = displayElement.querySelector(".options-grid");
  const submitButton = displayElement.querySelector(".submit-button");

  return new Promise((resolve) => {
    const complete = (reason) => {
      if (finished) {
        return;
      }

      finished = true;
      window.clearInterval(timerInterval);
      const sectionEndedAt = performance.now();

      resolve({
        sectionName,
        startedAt: sectionStartedAt,
        endedAt: sectionEndedAt,
        durationSeconds,
        finishReason: reason,
        answers,
        responseTimes,
        events,
      });
    };

    const renderHeader = () => {
      const remainingSeconds = Math.max(0, (deadline - performance.now()) / 1000);
      const shouldShowTimer = showThreshold === null || remainingSeconds <= showThreshold;
      timerEl.textContent = formatTime(remainingSeconds);
      timerEl.classList.toggle("timer-hidden", !shouldShowTimer);
      timerEl.classList.toggle("timer-urgent", redThreshold !== null && remainingSeconds <= redThreshold);
      progressEl.textContent = `已答 ${Object.keys(answers).length} / 总数 ${items.length}`;
      progressEl.classList.toggle("complete", Object.keys(answers).length === items.length);

      if (remainingSeconds <= 0) {
        complete("timeout");
      }
    };

    const renderNav = () => {
      const visible = getVisibleNavRange(items.length, navOffset, maxVisibleNav);
      navItemsEl.innerHTML = "";

      visible.forEach((index) => {
        const item = items[index];
        const button = document.createElement("button");
        button.type = "button";
        button.className = "nav-item";
        button.textContent = String(index + 1);
        button.setAttribute("aria-label", `第 ${index + 1} 题`);
        button.classList.toggle("current", index === currentIndex);
        button.classList.toggle("answered", Boolean(answers[item.id]));
        button.addEventListener("click", () => {
          currentIndex = index;
          navOffset = centerNavOffset(currentIndex, items.length, maxVisibleNav);
          events.push(makeEvent("navigate", sectionStartedAt, item.id, null));
          renderAll();
        });
        navItemsEl.appendChild(button);
      });

      prevButton.disabled = navOffset <= 0;
      nextButton.disabled = navOffset + maxVisibleNav >= items.length;
    };

    const renderItem = () => {
      const item = items[currentIndex];
      const selected = answers[item.id] ?? null;

      questionFallback.hidden = true;
      questionImage.hidden = false;
      questionImage.src = item.question_image;
      questionImage.onerror = () => {
        questionImage.hidden = true;
        questionFallback.hidden = false;
      };

      optionsGrid.innerHTML = "";
      item.options.forEach((src, index) => {
        const answer = index + 1;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "option-tile";
        button.setAttribute("aria-label", `选项 ${answer}`);
        button.setAttribute("aria-checked", String(selected === answer));
        button.classList.toggle("selected", selected === answer);
        button.innerHTML = `
          <span class="option-number">${answer}</span>
          <img src="${escapeAttribute(src)}" alt="选项 ${answer}">
          <span class="image-fallback" hidden>${answer}</span>
        `;
        button.querySelector("img").addEventListener("error", (event) => {
          event.currentTarget.hidden = true;
          button.querySelector(".image-fallback").hidden = false;
        });
        button.addEventListener("click", () => {
          answers[item.id] = answer;
          responseTimes[item.id] = performance.now();
          events.push(makeEvent("answer", sectionStartedAt, item.id, answer));

          if (Object.keys(answers).length < items.length) {
            currentIndex = findNextUnanswered(items, answers, currentIndex);
            navOffset = centerNavOffset(currentIndex, items.length, maxVisibleNav);
          }

          renderAll();
        });
        optionsGrid.appendChild(button);
      });

      submitButton.hidden = Object.keys(answers).length !== items.length;
    };

    const renderAll = () => {
      renderHeader();
      renderNav();
      renderItem();
    };

    prevButton.addEventListener("click", () => {
      navOffset = Math.max(0, navOffset - maxVisibleNav);
      renderAll();
    });

    nextButton.addEventListener("click", () => {
      navOffset = Math.min(Math.max(0, items.length - maxVisibleNav), navOffset + maxVisibleNav);
      renderAll();
    });

    submitButton.addEventListener("click", () => {
      complete("submitted");
    });

    const timerInterval = window.setInterval(renderHeader, 250);
    renderAll();
  });
}

function buildSessionResult({ participant, runtime, debugMode, practice, formal, practiceData, formalData }) {
  const practiceRows = buildRows(participant, "practice", practice.items, practiceData);
  const formalRows = buildRows(participant, "formal", formal.items, formalData);
  const rows = [...practiceRows, ...formalRows];
  const practiceCorrect = countCorrect(practiceRows);
  const formalCorrect = countCorrect(formalRows);

  return {
    participant,
    runtime,
    debug_mode: debugMode,
    time_created: new Date().toISOString(),
    practice: {
      set: practice.set,
      duration_seconds: practiceData.durationSeconds,
      n_items: practice.items.length,
      correct_count: practiceCorrect,
      finish_reason: practiceData.finishReason,
      answered_count: Object.keys(practiceData.answers).length,
    },
    formal: {
      set: formal.set,
      duration_seconds: formalData.durationSeconds,
      n_items: formal.items.length,
      correct_count: formalCorrect,
      finish_reason: formalData.finishReason,
      answered_count: Object.keys(formalData.answers).length,
    },
    total_correct: practiceCorrect + formalCorrect,
    total_items: practice.items.length + formal.items.length,
    rows,
    events: [...practiceData.events, ...formalData.events],
  };
}

function buildRows(participant, sectionName, items, sectionData) {
  return items.map((item) => {
    const answer = sectionData.answers[item.id] ?? null;
    const correct = item.correct ?? null;
    const isCorrect = answer !== null && correct !== null ? answer === correct : null;
    const responseTime = sectionData.responseTimes[item.id];
    const elapsedSeconds = responseTime ? (responseTime - sectionData.startedAt) / 1000 : null;

    return {
      participant_id: participant.participant_id,
      section: sectionName,
      item_id: item.id,
      answer,
      correct,
      is_correct: isCorrect,
      time: elapsedSeconds === null ? null : Number(elapsedSeconds.toFixed(3)),
    };
  });
}

export function renderCompletionScreen(displayElement, result) {
  const json = JSON.stringify(result, null, 2);
  const csv = rowsToCsv(result.rows);

  displayElement.innerHTML = `
    <section class="completion-screen">
      <div class="completion-panel">
        <h1>作答完成</h1>
        <p>感谢您的作答。</p>
        <div class="completion-actions">
          <button class="secondary-action download-json" type="button">下载 JSON</button>
          <button class="secondary-action download-csv" type="button">下载 CSV</button>
        </div>
      </div>
    </section>
  `;

  displayElement.querySelector(".download-json").addEventListener("click", () => {
    downloadText(`raven_session_${timestampForFilename()}.json`, json, "application/json");
  });
  displayElement.querySelector(".download-csv").addEventListener("click", () => {
    downloadText(`raven_results_${timestampForFilename()}.csv`, csv, "text/csv");
  });
}

function rowsToCsv(rows) {
  const header = ["participant_id", "section", "item_id", "answer", "correct", "is_correct", "time"];
  const body = rows.map((row) =>
    header
      .map((key) => {
        const value = row[key] ?? "";
        return `"${String(value).replace(/"/g, '""')}"`;
      })
      .join(",")
  );
  return [header.join(","), ...body].join("\r\n");
}

function getTimerShowThreshold(sectionName, layout, debugMode) {
  if (sectionName === "practice") {
    return null;
  }

  return debugMode
    ? Number(layout.debug_timer_show_threshold_seconds ?? 20)
    : Number(layout.formal_timer_show_threshold_seconds ?? 600);
}

function getTimerRedThreshold(sectionName, layout, debugMode) {
  if (sectionName === "practice") {
    return null;
  }

  return debugMode
    ? Number(layout.debug_timer_red_threshold_seconds ?? 10)
    : Number(layout.timer_red_threshold_seconds ?? 300);
}

function findNextUnanswered(items, answers, currentIndex) {
  if (currentIndex === items.length - 1) {
    const firstUnanswered = items.findIndex((item) => !answers[item.id]);
    return firstUnanswered === -1 ? currentIndex : firstUnanswered;
  }

  for (let index = currentIndex + 1; index < items.length; index += 1) {
    if (!answers[items[index].id]) {
      return index;
    }
  }

  return Math.min(currentIndex + 1, items.length - 1);
}

function centerNavOffset(index, total, maxVisibleNav) {
  if (total <= maxVisibleNav) {
    return 0;
  }

  const half = Math.floor(maxVisibleNav / 2);
  return clamp(index - half, 0, total - maxVisibleNav);
}

function getVisibleNavRange(total, offset, maxVisibleNav) {
  const end = Math.min(total, offset + maxVisibleNav);
  return Array.from({ length: end - offset }, (_, index) => offset + index);
}

function makeEvent(action, sectionStartedAt, itemId, answer) {
  return {
    action,
    item_id: itemId,
    answer,
    elapsed_ms: Math.round(performance.now() - sectionStartedAt),
    timestamp: new Date().toISOString(),
  };
}

async function requestFullscreenSafely() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Browsers can deny fullscreen; the experiment can still proceed.
  }
}

function downloadText(filename, text, mimeType) {
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function timestampForFilename() {
  return new Date().toISOString().replace(/\D/g, "").slice(0, 14);
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `剩余时间: ${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function countCorrect(rows) {
  return rows.filter((row) => row.is_correct === true).length;
}

function normalizeField(value) {
  return String(value ?? "").trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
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
