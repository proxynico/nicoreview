import { expect, test } from "bun:test";
import { readSection, sectionFor, upsertSection } from "./rules";

const BODY = "Rules here.\n\n### Flag\n\n1. Something.";

test("appends the section to a file without one", () => {
  const out = upsertSection({ text: "# repo\n\n## Commands\n\n- bun test\n", body: BODY });
  expect(out.endsWith("## Code Review Rules\n\nRules here.\n\n### Flag\n\n1. Something.\n")).toBe(true);
  expect(out.startsWith("# repo\n\n## Commands\n\n- bun test\n\n## Code Review Rules")).toBe(true);
});

test("replaces an existing section in place, keeping what follows", () => {
  const text = "# repo\n\n## Code Review Rules\n\nOld rules.\n\n### Old\n\n- x\n\n## Settled\n\n- a call\n";
  const out = upsertSection({ text, body: BODY });
  expect(out).toBe("# repo\n\n## Code Review Rules\n\nRules here.\n\n### Flag\n\n1. Something.\n\n## Settled\n\n- a call\n");
  expect(readSection({ text: out, heading: "Code Review Rules" })).toBe(BODY);
});

test("the section names Codex as the one reviewer and keeps every rule", async () => {
  const section = await sectionFor();
  expect(section.startsWith("Rules for the automated reviewer, Codex.")).toBe(true);
  expect(section).not.toContain("nicoreview's");
  expect(section).toContain("### Flag");
  expect(section).toContain("### Do not flag");
});
