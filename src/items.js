export function buildItemsFromPattern(pattern, count, answers, startIndex, sectionPrefix) {
  return Array.from({ length: count }, (_, index) => {
    const itemNumber = index + 1;
    const padded = String(itemNumber).padStart(2, "0");
    const correct = answers[startIndex + index] ?? null;

    return {
      id: `${sectionPrefix}${padded}`,
      question_image: pattern.replace("{XX}", padded).replace("{Y}", "0"),
      options: Array.from({ length: 8 }, (_, optionIndex) =>
        pattern.replace("{XX}", padded).replace("{Y}", String(optionIndex + 1))
      ),
      correct,
    };
  });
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
    items: buildItemsFromPattern(
      sequence.practice.pattern,
      sequence.practice.count,
      answers,
      0,
      "P"
    ),
  };

  const formal = {
    ...sequence.formal,
    items: buildItemsFromPattern(
      sequence.formal.pattern,
      sequence.formal.count,
      answers,
      sequence.practice.count,
      "F"
    ),
  };

  return { practice, formal, answers };
}
