import { describe, it, expect } from "vitest";
import {
  isValidInstanceLabel,
  readInstanceLabel,
  withInstanceLabel,
} from "../src/utils/instance-label.js";

const config = JSON.stringify({
  setup_config: { data_path: "/d", chip_manager_url: "http://localhost:5053/chip" },
  other: 1,
});

describe("isValidInstanceLabel", () => {
  it("accepts the characters the engine accepts", () => {
    expect(isValidInstanceLabel("jason-laptop")).toBe(true);
    expect(isValidInstanceLabel("staging.us-west:1_a")).toBe(true);
    expect(isValidInstanceLabel("a".repeat(64))).toBe(true);
  });

  it("rejects empty, long, and out-of-set labels", () => {
    expect(isValidInstanceLabel("")).toBe(false);
    expect(isValidInstanceLabel("a".repeat(65))).toBe(false);
    expect(isValidInstanceLabel("my laptop")).toBe(false);
    expect(isValidInstanceLabel("host/name")).toBe(false);
  });
});

describe("readInstanceLabel", () => {
  it("returns null when the config has no label or can't be parsed", () => {
    expect(readInstanceLabel(config)).toBeNull();
    expect(readInstanceLabel("not json")).toBeNull();
    expect(readInstanceLabel(JSON.stringify({ setup_config: { instance_label: 7 } }))).toBeNull();
  });

  it("reads the label from setup_config", () => {
    expect(readInstanceLabel(withInstanceLabel(config, "dev-1"))).toBe("dev-1");
  });
});

describe("withInstanceLabel", () => {
  it("sets the label and keeps every other field", () => {
    expect(JSON.parse(withInstanceLabel(config, "dev-1"))).toEqual({
      setup_config: {
        data_path: "/d",
        chip_manager_url: "http://localhost:5053/chip",
        instance_label: "dev-1",
      },
      other: 1,
    });
  });

  it("removes the label when given null", () => {
    expect(JSON.parse(withInstanceLabel(withInstanceLabel(config, "dev-1"), null))).toEqual(
      JSON.parse(config),
    );
  });

  it("creates setup_config when the config has none", () => {
    expect(JSON.parse(withInstanceLabel("{}", "x"))).toEqual({ setup_config: { instance_label: "x" } });
  });

  it("throws on a config that isn't a JSON object", () => {
    expect(() => withInstanceLabel("[]", "x")).toThrow();
  });
});
