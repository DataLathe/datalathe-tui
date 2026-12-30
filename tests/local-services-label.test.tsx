import React, { act } from "react";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { render } from "ink-testing-library";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const realHome = process.env.HOME;
let home: string;
let configPath: string;
let LocalServicesScreen: typeof import("../src/screens/local-services.js").LocalServicesScreen;

const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };

const until = async (step: string, check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 50));
  expect(check(), step).toBe(true);
};

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), "tui-label-"));
  process.env.HOME = home;
  await mkdir(join(home, ".datalathe", "config"), { recursive: true });
  configPath = join(home, ".datalathe", "config", "engine.conf.json");
  await writeFile(configPath, JSON.stringify({ setup_config: { data_path: "/d" } }));
  ({ LocalServicesScreen } = await import("../src/screens/local-services.js"));
});

afterAll(async () => {
  process.env.HOME = realHome;
  await rm(home, { recursive: true, force: true });
});

describe("Local Services instance label", () => {
  it("saves a typed label to the engine config and rejects an invalid one", async () => {
    const inputActive: boolean[] = [];
    const screen = render(
      <LocalServicesScreen
        onDownload={() => {}}
        onInputActive={(active) => inputActive.push(active)}
        isFocused
      />,
    );
    const frame = () => screen.lastFrame() ?? "";

    const type = async (keys: string) => {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
      try {
        await act(async () => void screen.stdin.write(keys));
      } finally {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
      }
    };

    // Ink writes a frame before it attaches that frame's key handler; onInputActive runs with the handler.
    await until("status loads", () => frame().includes("not set") && inputActive.length > 1);
    await type("l");
    await until(
      "label prompt opens",
      () => frame().includes("Engine instance label") && inputActive.at(-1) === true,
    );

    await type("my-laptop");
    await type("\r");
    await until(
      "valid label is saved",
      () => frame().includes("Instance label set to my-laptop") && inputActive.at(-1) === false,
    );
    expect(JSON.parse(await readFile(configPath, "utf-8"))).toEqual({
      setup_config: { data_path: "/d", instance_label: "my-laptop" },
    });

    await type("l");
    await until(
      "label prompt reopens",
      () => frame().includes("Engine instance label") && inputActive.at(-1) === true,
    );
    await type(" x");
    await type("\r");
    await until("invalid label is rejected", () => frame().includes("Use 1 to 64"));
    expect(JSON.parse(await readFile(configPath, "utf-8")).setup_config.instance_label).toBe(
      "my-laptop",
    );
    screen.unmount();
  }, 30_000);
});
