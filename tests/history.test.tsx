import React from "react";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { render } from "ink-testing-library";
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HistoryTextInput } from "../src/components/history-text-input.js";

const UP = "\u001B[A";
const DOWN = "\u001B[B";
const tick = () => new Promise((r) => setTimeout(r, 120));
const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 50));
  expect(check()).toBe(true);
};

const realHome = process.env.HOME;
let home: string;
let history: typeof import("../src/utils/history.js");

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), "tui-history-"));
  process.env.HOME = home;
  history = await import("../src/utils/history.js");
});

afterAll(async () => {
  process.env.HOME = realHome;
  await rm(home, { recursive: true, force: true });
});

describe("pushHistory", () => {
  it("puts the newest entry first and drops its earlier copy", () => {
    expect(history.pushHistory(["a", "b", "c"], "b", 10)).toEqual(["b", "a", "c"]);
  });

  it("drops the oldest entries past the limit", () => {
    expect(history.pushHistory(["a", "b", "c"], "d", 3)).toEqual(["d", "a", "b"]);
  });

  it("trims the entry and ignores an empty one", () => {
    expect(history.pushHistory(["a"], "  b \n", 10)).toEqual(["b", "a"]);
    expect(history.pushHistory(["a"], "   ", 10)).toEqual(["a"]);
  });
});

describe("recordHistory", () => {
  it("keeps separate lists on disk, readable by the owner only", async () => {
    history.recordHistory("urls", "http://localhost:3000");
    history.recordHistory("urls", "https://dev.example.com");
    history.recordHistory("raw-queries", "SELECT 1");

    expect(history.loadHistory("urls")).toEqual(["https://dev.example.com", "http://localhost:3000"]);
    expect(history.loadHistory("raw-queries")).toEqual(["SELECT 1"]);
    expect(history.loadHistory("report-queries")).toEqual([]);

    const file = join(home, ".datalathe", "history", "raw-queries.json");
    expect(JSON.parse(await readFile(file, "utf-8"))).toEqual(["SELECT 1"]);
    expect((await stat(file)).mode & 0o777).toBe(0o600);
  });

  it("rolls the query history at its limit", () => {
    const limit = history.HISTORY_LIMITS["report-queries"];
    for (let i = 0; i < limit + 5; i++) history.recordHistory("report-queries", `SELECT ${i}`);
    const entries = history.loadHistory("report-queries");
    expect(entries).toHaveLength(limit);
    expect(entries[0]).toBe(`SELECT ${limit + 4}`);
    expect(entries.at(-1)).toBe("SELECT 5");
  });

  it("reads a damaged file as an empty history", async () => {
    await mkdir(join(home, ".datalathe", "history"), { recursive: true });
    await writeFile(join(home, ".datalathe", "history", "urls.json"), "{not json");
    expect(history.loadHistory("urls")).toEqual([]);
  });
});

describe("HistoryTextInput", () => {
  it("steps back and forward through history and returns to the draft", async () => {
    const submitted: string[] = [];
    const changes: string[] = [];
    const screen = render(
      <HistoryTextInput
        history={["SELECT 2", "SELECT 1"]}
        onChange={(v) => changes.push(v)}
        onSubmit={(v) => submitted.push(v)}
      />,
    );
    const frame = () => screen.lastFrame() ?? "";

    await tick();
    screen.stdin.write("dra");
    await tick();
    screen.stdin.write(UP);
    await until(() => frame().includes("SELECT 2"));
    screen.stdin.write(UP);
    await until(() => frame().includes("SELECT 1"));
    screen.stdin.write(UP);
    await until(() => frame().includes("SELECT 1"));
    expect(changes.at(-1)).toBe("SELECT 1");

    screen.stdin.write(DOWN);
    await tick();
    screen.stdin.write(DOWN);
    await until(() => frame().includes("dra"));

    screen.stdin.write(UP);
    await tick();
    screen.stdin.write("0");
    await tick();
    screen.stdin.write("\r");
    await until(() => submitted.length > 0);
    expect(submitted).toEqual(["SELECT 20"]);
    screen.unmount();
  });
});
