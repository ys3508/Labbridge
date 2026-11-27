// Cheatsheet assembly — pure, so the zero-API checker can test the BEHAVIOUR
// rather than grep the component for a function name.
//
// It was inside components/Cheatsheet.js, where nothing could reach it from
// node. That is how the story-bank reuse bug shipped: a note kept for the prep
// carries no question index, every reader here dropped it, and the only lock
// on the feature checked that the button's label existed.

export function textOf(value) {
  if (typeof value === "string") return value;
  return value?.text || value?.claim || value?.title || value?.question || "";
}

export function questionTitle(question, index) {
  if (typeof question === "string") return question;
  return question?.title || question?.question || question?.prompt || `Question ${index + 1}`;
}

export function taskIndexOf(item) {
  const value = item?.taskIndex ?? item?.task_index ?? item?.questionIndex ?? item?.question_index;
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

// Material kept for the PREP rather than for one question — today that is a
// story pulled forward from an earlier interview ("Keep for this prep" on the
// story bank). It carries no question index, so it belongs at the top,
// available to whichever question ends up needing it.
export function planLevelItems(notes = [], claims = []) {
  return [...notes, ...claims].filter((item) => taskIndexOf(item) === null);
}

export function sectionsFor(questions = [], notes = [], claims = []) {
  const maxIndex = Math.max(
    questions.length - 1,
    ...notes.map(taskIndexOf).filter((i) => i != null),
    ...claims.map(taskIndexOf).filter((i) => i != null),
    0
  );
  return Array.from({ length: maxIndex + 1 }, (_, index) => ({
    index,
    title: questionTitle(questions[index], index),
    notes: notes.filter((note) => taskIndexOf(note) === index),
    claims: claims.filter((claim) => taskIndexOf(claim) === index),
  }));
}

export function itemsOf(section) {
  return [...section.notes.map(textOf), ...section.claims.map(textOf)]
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildCheatsheetMarkdown(sections, planLevel = []) {
  const lines = ["# Drill Cheatsheet", ""];
  const planItems = planLevel.map(textOf).map((item) => item.trim()).filter(Boolean);
  if (planItems.length) {
    lines.push("## Kept for this prep", "");
    planItems.forEach((item) => lines.push(`- ${item}`));
    lines.push("");
  }
  sections.forEach((section) => {
    lines.push(`## ${section.title}`, "");
    const items = itemsOf(section);
    if (!items.length) {
      lines.push("Nothing banked here yet.", "");
      return;
    }
    items.forEach((item) => lines.push(`- ${item}`));
    lines.push("");
  });
  return lines.join("\n").trim();
}
