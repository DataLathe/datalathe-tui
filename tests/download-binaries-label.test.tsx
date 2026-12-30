import React from "react";
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { render } from "ink-testing-library";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

vi.mock("../src/utils/license-api.js", () => ({
  fetchVersions: async () => ({ versions: ["2.1.1"], platforms: ["darwin-arm64"] }),
  fetchDownloadUrls: async () => ({ urls: { engine: "http://x/engine", chipManager: "http://x/chip" } }),
}));
vi.mock("../src/utils/download.js", () => ({
  downloadBinary: async () => {},
  formatBytes: (n: number) => String(n),
}));

const realHome = process.env.HOME;
let home: string;
let configPath: string;
let DownloadBinariesScreen: typeof import("../src/screens/download-binaries.js").DownloadBinariesScreen;

const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 50));
  expect(check()).toBe(true);
};

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), "tui-download-"));
  process.env.HOME = home;
  const configDir = join(home, ".datalathe", "config");
  await mkdir(configDir, { recursive: true });
  await writeFile(join(configDir, "license.json"), JSON.stringify({ licenseKey: "k" }));
  configPath = join(configDir, "engine.conf.json");
  ({ DownloadBinariesScreen } = await import("../src/screens/download-binaries.js"));
});

afterAll(async () => {
  process.env.HOME = realHome;
  await rm(home, { recursive: true, force: true });
});

async function runDownload() {
  const screen = render(<DownloadBinariesScreen onBack={() => {}} />);
  const frame = () => screen.lastFrame() ?? "";
  const enterAt = async (text: string) => {
    await until(() => frame().includes(text));
    await new Promise((r) => setTimeout(r, 50));
    screen.stdin.write("\r");
  };

  await enterAt("2.1.1");
  await enterAt("darwin-arm64");
  await enterAt("Save directory");
  await enterAt("license");
  await enterAt("Create default config files?");
  await until(() => frame().includes("Engine instance label"));
  return { screen, frame, enterAt };
}

describe("Download Binaries instance label", () => {
  it("asks for a label when it writes configs and saves it in the engine config", async () => {
    const { screen, frame } = await runDownload();

    screen.stdin.write("my laptop");
    await new Promise((r) => setTimeout(r, 50));
    screen.stdin.write("\r");
    await until(() => frame().includes("Use 1 to 64"));

    for (let i = 0; i < 9; i++) screen.stdin.write("\u007F");
    await new Promise((r) => setTimeout(r, 50));
    screen.stdin.write("my-laptop");
    await new Promise((r) => setTimeout(r, 50));
    screen.stdin.write("\r");

    await until(() => frame().includes("Confirm Download"));
    expect(frame()).toContain("my-laptop");
    screen.stdin.write("\r");
    let saved: unknown;
    for (let i = 0; i < 100 && saved !== "my-laptop"; i++) {
      await new Promise((r) => setTimeout(r, 50));
      saved = await readFile(configPath, "utf-8").then(
        (c) => JSON.parse(c).setup_config.instance_label,
        () => undefined,
      );
    }
    expect(saved).toBe("my-laptop");
    screen.unmount();
  });

  it("offers the saved label again and keeps it when Enter is pressed", async () => {
    const { screen, frame } = await runDownload();
    expect(frame()).toContain("my-laptop");
    screen.stdin.write("\r");
    await until(() => frame().includes("Confirm Download"));
    expect(frame()).toContain("my-laptop");
    screen.unmount();
  });
});
