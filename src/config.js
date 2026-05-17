export async function loadJson(path) {
  const response = await fetch(path, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status}`);
  }

  return response.json();
}

export async function loadExperimentConfig() {
  const [sequence, layout] = await Promise.all([
    loadJson("configs/sequence.json"),
    loadJson("configs/layout.json"),
  ]);

  return { sequence, layout };
}
