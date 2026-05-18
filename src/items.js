export function buildItemsFromConfig(config, answers, startIndex, sectionPrefix) {
  const count = Number(config.count);

  return Array.from({ length: count }, (_, index) => {
    const itemNumber = index + 1;
    const padded = String(itemNumber).padStart(2, "0");
    const correct = answers[startIndex + index] ?? null;

    return {
      id: `${sectionPrefix}${padded}`,
      question_image: resolvePattern(config.question_pattern ?? config.pattern, padded, "0"),
      options: buildOptions(config, padded),
      correct,
    };
  });
}

function buildOptions(config, padded) {
  const optionCount = Number(config.option_count ?? 8);

  if (config.options_sprite_pattern) {
    return Array.from({ length: optionCount }, (_, optionIndex) => ({
      sprite: resolvePattern(config.options_sprite_pattern, padded, "options"),
      sprite_index: optionIndex,
      sprite_columns: Number(config.options_sprite_columns ?? 4),
      sprite_rows: Number(config.options_sprite_rows ?? 2),
      sprite_cell_width: Number(config.options_sprite_cell_width ?? 120),
      sprite_cell_height: Number(config.options_sprite_cell_height ?? 100),
    }));
  }

  return Array.from({ length: optionCount }, (_, optionIndex) =>
    resolvePattern(config.pattern, padded, String(optionIndex + 1))
  );
}

function resolvePattern(pattern, padded, option) {
  return pattern.replace("{XX}", padded).replace("{Y}", option);
}

export async function loadAnswers(path) {
  const response = await fetch(path, { cache: "no-store" });

  if (!response.ok) {
    return [];
  }

  const text = await response.text();
  return text
    .split(/\r?\n/)
    .map((line) => Number.parseInt(line.trim(), 10))
    .filter((value) => Number.isInteger(value));
}

export async function buildSections(sequence) {
  const answers = sequence.answers_file
    ? await loadAnswers(sequence.answers_file)
    : [];

  const practice = {
    ...sequence.practice,
    items: buildItemsFromConfig(sequence.practice, answers, 0, "P"),
  };

  const formal = {
    ...sequence.formal,
    items: buildItemsFromConfig(sequence.formal, answers, sequence.practice.count, "F"),
  };

  return { practice, formal, answers };
}
