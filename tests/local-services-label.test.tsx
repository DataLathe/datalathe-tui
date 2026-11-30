import React from "react";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { render } from "ink-testing-library";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const realHome = process.env.HOME;
let home: string;
let configPath: string;
let LocalServicesScreen: typeof import("../src/screens/local-services.js").LocalServicesScreen;

const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 50));
  expect(check()).toBe(true);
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

    await until(() => frame().includes("not set"));
    screen.stdin.write("l");
    await until(() => frame().includes("Engine instance label"));
    expect(inputActive.at(-1)).toBe(true);

    screen.stdin.write("my-laptop");
    await new Promise((r) => setTimeout(r, 50));
    screen.stdin.write("\r");
    await until(() => frame().includes("Instance label set to my-laptop"));
    expect(inputActive.at(-1)).toBe(false);
    expect(JSON.parse(await readFile(configPath, "utf-8"))).toEqual({
      setup_config: { data_path: "/d", instance_label: "my-laptop" },
    });

    screen.stdin.write("l");
    await until(() => frame().includes("Engine instance label"));
    screen.stdin.write(" x");
    await new Promise((r) => setTimeout(r, 50));
    screen.stdin.write("\r");
    await until(() => frame().includes("Use 1 to 64"));
    expect(JSON.parse(await readFile(configPath, "utf-8")).setup_config.instance_label).toBe(
      "my-laptop",
    );
    screen.unmount();
  });
});
