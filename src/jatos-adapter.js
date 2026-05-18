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

  if (hasNextComponent() && typeof window.jatos.startNextComponent === "function") {
    window.jatos.startNextComponent(resultData);
    return;
  }

  if (typeof window.jatos.endStudy === "function") {
    window.jatos.endStudy(resultData);
    return;
  }

  if (typeof window.jatos.submitResultData === "function") {
    window.jatos.submitResultData(resultData);
  }
}

function hasNextComponent() {
  const position = Number(window.jatos?.componentPos);
  const length = Number(window.jatos?.studyLength);

  if (Number.isFinite(position) && Number.isFinite(length)) {
    return position < length;
  }

  return false;
}
