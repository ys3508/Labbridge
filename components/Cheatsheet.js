import {
  buildCheatsheetMarkdown,
  itemsOf,
  planLevelItems,
  sectionsFor,
  textOf,
} from "@/lib/cheatsheet";

// Pure assembly of what the user kept: nothing here is generated, and an empty
// question says so. The assembly itself lives in lib/cheatsheet.js so the
// zero-API checker can test what reaches the page instead of grepping for it.
export default function Cheatsheet({ questions = [], notes = [], claims = [] }) {
  const sections = sectionsFor(questions, notes, claims);
  const planLevel = planLevelItems(notes, claims);
  const planItems = planLevel.map(textOf).map((item) => item.trim()).filter(Boolean);
  const markdown = buildCheatsheetMarkdown(sections, planLevel);
  const href = `data:text/markdown;charset=utf-8,${encodeURIComponent(markdown)}`;

  return (
    <section className="space-y-4" aria-label="Drill cheatsheet">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-950">Cheatsheet</h2>
        <a className="text-xs font-semibold text-slate-700 underline underline-offset-4" href={href} download="drill-cheatsheet.md">
          Export Markdown
        </a>
      </div>
      <div className="space-y-4">
        {planItems.length > 0 && (
          // Kept for the prep, not for one question — a story reused from an
          // earlier interview. First, because it is available to all of them.
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Kept for this prep</h3>
            <ul className="space-y-1.5 text-sm text-slate-800">
              {planItems.map((item, itemIndex) => (
                <li key={`prep-${itemIndex}`} className="leading-6">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        )}
        {sections.map((section) => {
          const items = itemsOf(section);
          return (
            <section key={section.index} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{section.title}</h3>
              {items.length ? (
                <ul className="space-y-1.5 text-sm text-slate-800">
                  {items.map((item, itemIndex) => (
                    <li key={`${section.index}-${itemIndex}`} className="leading-6">
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Nothing banked here yet.</p>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}

export { buildCheatsheetMarkdown };
