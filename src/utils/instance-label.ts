const INSTANCE_LABEL_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

export function isValidInstanceLabel(label: string): boolean {
  return INSTANCE_LABEL_PATTERN.test(label);
}

type EngineConfig = { setup_config?: Record<string, unknown> } & Record<string, unknown>;

function parseConfig(configJson: string): EngineConfig {
  const parsed: unknown = JSON.parse(configJson);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("engine config is not a JSON object");
  }
  return parsed as EngineConfig;
}

export function readInstanceLabel(configJson: string): string | null {
  try {
    const label = parseConfig(configJson).setup_config?.instance_label;
    return typeof label === "string" && label.length > 0 ? label : null;
  } catch {
    return null;
  }
}

/** Returns the config with the label set, or removed when `label` is null. */
export function withInstanceLabel(configJson: string, label: string | null): string {
  const config = parseConfig(configJson);
  const setup = { ...(config.setup_config ?? {}) };
  if (label === null) delete setup.instance_label;
  else setup.instance_label = label;
  return JSON.stringify({ ...config, setup_config: setup }, null, 4) + "\n";
}
