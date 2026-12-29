import { describe, expect, it } from "vitest";
import { canMovePrepTask, canUseMisa, MISA_STAGES, misaTaskSchema } from "../lib/misa-workflow";

describe("Misa shared prep workflow", () => {
  it("allows staff to interact", () => { expect(canUseMisa("staff")).toBe(true); });
  it("allows managers to interact", () => { expect(canUseMisa("admin")).toBe(true); });
  it("excludes unauthenticated access", () => { expect(canUseMisa(null)).toBe(false); });
  it("supports exactly To do, In progress and Ready", () => { expect(MISA_STAGES.map((s) => s.label)).toEqual(["To do", "In progress", "Ready"]); });
  it("can send a ready task back to In process", () => { expect(canMovePrepTask("ready", "in_process")).toBe(true); });
  it("can send a ready task back to To do", () => { expect(canMovePrepTask("ready", "todo")).toBe(true); });
  it("rejects invalid stages", () => { expect(canMovePrepTask("ready", "archived")).toBe(false); expect(misaTaskSchema.safeParse({ title: "Prep", details: "", status: "archived" }).success).toBe(false); });
});
import { canEditMisa, nextStage, noteFields, prevStage } from "../lib/misa-workflow";
describe("Misa board rules", () => {
  it("staff cannot add, edit or delete", () => { expect(canEditMisa("staff")).toBe(false); });
  it("managers can add, edit and delete", () => { expect(canEditMisa("admin")).toBe(true); });
  it("advances To do → In process → Ready", () => { expect(nextStage("todo")).toBe("in_process"); expect(nextStage("in_process")).toBe("ready"); expect(nextStage("ready")).toBe(null); });
  it("moves back for mistakes", () => { expect(prevStage("ready")).toBe("in_process"); expect(prevStage("todo")).toBe(null); });
  it("stores Important in notes, not as a task", () => {
    expect(noteFields("important")).toEqual({ kind: "note", important: true });
  });
  it("stores Prep in notes with its own kind", () => {
    expect(noteFields("prep")).toEqual({ kind: "prep", important: false });
  });
  it("stores Event in notes with its own kind", () => {
    expect(noteFields("event")).toEqual({ kind: "event", important: false });
  });
});

import { filterMisaTasks, misaDishes } from "../lib/misa-workflow";
describe("Misa filters", () => {
  const tasks = [
    { title: "Cut salmon", dish: "Salmon", status: "todo" },
    { title: "Cook soup", dish: "Soup", status: "in_process" },
    { title: "Plate salmon", dish: "Salmon", status: "ready" },
  ];
  it("includes dishes from every stage and the recipe list", () => {
    expect(misaDishes(tasks, [{ title: "Dessert" }, { title: "Salmon" }])).toEqual(["Dessert", "Salmon", "Soup"]);
  });
  it("shows all dishes across all stages", () => {
    expect(filterMisaTasks(tasks, "all", "all", "")).toEqual(tasks);
  });
  for (const stage of ["todo", "in_process", "ready"]) {
    it(`filters ${stage} independently of dish`, () => {
      expect(filterMisaTasks(tasks, "all", stage, "")).toEqual([tasks.find((t) => t.status === stage)]);
    });
  }
  it("combines dish, stage and search", () => {
    expect(filterMisaTasks(tasks, "Salmon", "ready", " PLATE ")).toEqual([tasks[2]]);
    expect(filterMisaTasks(tasks, "Soup", "ready", "")).toEqual([]);
  });
});
