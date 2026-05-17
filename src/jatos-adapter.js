export function isJatosAvailable() {
  return typeof window !== "undefined" && Boolean(window.jatos);
}

export function onJatosReady(callback) {
  if (isJatosAvailable() && typeof window.jatos.onLoad === "function") {
    window.jatos.onLoad(callback);
    return;
  }

  callback();
}

export function finishStudy(resultData) {
  window.__lastRapmResult = resultData;

  if (!isJatosAvailable()) {
    console.info("Standalone result data", resultData);
    return;
  }

  const payload = JSON.stringify(resultData);

  if (typeof window.jatos.startNextComponent === "function") {
    window.jatos.startNextComponent(payload);
    return;
  }

  if (typeof window.jatos.endStudy === "function") {
    window.jatos.endStudy(payload);
    return;
  }

  if (typeof window.jatos.submitResultData === "function") {
    window.jatos.submitResultData(payload);
  }
}
