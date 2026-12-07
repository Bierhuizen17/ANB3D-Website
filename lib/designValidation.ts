export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function hasSettingsShape<T extends object>(
  value: unknown,
  defaults: T,
  ranges: Partial<Record<keyof T, readonly [number, number]>> = {},
): value is T {
  if (!isRecord(value)) return false;
  const expected = Object.keys(defaults);
  const actual = Object.keys(value);
  if (actual.length !== expected.length || expected.some((key) => !Object.prototype.hasOwnProperty.call(value, key))) {
    return false;
  }

  const defaultsRecord = defaults as Record<string, unknown>;
  for (const key of expected) {
    const setting = value[key];
    const defaultSetting = defaultsRecord[key];
    if (typeof setting !== typeof defaultSetting) return false;
    if (typeof setting === "number") {
      if (!Number.isFinite(setting)) return false;
      const range = ranges[key as keyof T];
      if (range ? setting < range[0] || setting > range[1] : Math.abs(setting) > 10_000) return false;
    }
    if (typeof setting === "string" && setting.length > 1000) return false;
  }
  return true;
}

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}
