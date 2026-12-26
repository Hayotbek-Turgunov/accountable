import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { contrast } from "../test/contrast";

const SRC = path.resolve(import.meta.dirname, "..");
const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/gi;

const css = readFileSync(path.join(SRC, "styles/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function block(selector: string): Record<string, string> {
  const body = css.split(`${selector} {`)[1]?.split("}")[0] ?? "";
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}

const light = block(":root");
const darkOverrides = block('[data-theme="dark"]');
const dark = { ...light, ...darkOverrides };
const modes = { light, dark };

const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter(
  (file) => /\.(css|tsx?)$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.startsWith("test"),
);

test("every color is written in tokens.css and nowhere else", () => {
  const strays = sources
    .filter((file) => file !== path.join("styles", "tokens.css"))
    .flatMap((file) =>
      (readFileSync(path.join(SRC, file), "utf8").match(COLOR_LITERAL) ?? []).map((color) => `${file}: ${color}`),
    );
  expect(sources).toContain(path.join("styles", "global.css"));
  expect(strays).toEqual([]);
});

test("every token the app uses is defined", () => {
  const used = sources.flatMap((file) =>
    [...readFileSync(path.join(SRC, file), "utf8").matchAll(/var\(--([\w-]+)/g)].map(([, name]) => name),
  );
  expect(used.length).toBeGreaterThan(100);
  expect(used.filter((name) => !(name in light))).toEqual([]);
});

test("dark mode only changes tokens that exist in light mode", () => {
  expect(Object.keys(darkOverrides).length).toBeGreaterThan(20);
  expect(Object.keys(darkOverrides).filter((name) => !(name in light))).toEqual([]);
});

describe("small text is at least 4.5:1 (NFR7)", () => {
  const TEXT = ["ink", "sea-green-text", "marigold-text", "coral-text", "cerulean-strong", "raspberry-strong"] as const;
  const ON_FILLS = [
    ["on-action", "action"],
    ["on-action", "action-hover"],
    ["on-won", "action"],
    ["white", "cerulean-fill"],
    ["white", "raspberry-fill"],
    ["white", "raspberry-fill-hover"],
    ["white", "midnight"],
    ["sea-mist", "midnight"],
  ] as const;

  // Light mode is frozen as it was before dark mode, and three of its pairs miss the mark: ink-muted, and
  // the Sea Green and Marigold chips. They're left out here, not passed. Dark mode has to meet all of them.
  test.each(TEXT)("%s on a light panel", (token) => {
    expect(contrast(light[token], light.panel)).toBeGreaterThanOrEqual(4.5);
  });

  test.each([...TEXT, "ink-muted", "chart-axis"])("%s on the dark page and a dark panel", (token) => {
    expect(contrast(dark[token], dark.panel)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark[token], dark.page)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(Object.entries(modes).flatMap(([mode, t]) => ON_FILLS.map(([text, fill]) => ({ mode, t, text, fill }))))(
    "$text on $fill in $mode mode",
    ({ t, text, fill }) => {
      expect(contrast(t[text], t[fill])).toBeGreaterThanOrEqual(4.5);
    },
  );

  test.each([
    ["sea-green-text", "sea-green-tint"],
    ["marigold-text", "marigold-tint"],
    ["coral-text", "coral-tint"],
    ["cerulean-strong", "cerulean-tint"],
    ["raspberry-strong", "raspberry-tint"],
    ["ink", "lost-tint"],
    ["raspberry-strong", "error-tint"],
    ["raspberry-strong", "overdue-tint"],
    ["ink-muted", "column"],
    ["ink-muted", "hover"],
  ])("%s on %s in dark mode", (text, tint) => {
    expect(contrast(dark[text], dark[tint], dark.panel)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark[text], dark[tint], dark.page)).toBeGreaterThanOrEqual(4.5);
  });
});

test.each(["sea-green", "marigold", "coral", "cerulean", "cerulean-fill", "stage-won", "lost"])(
  "the %s chart parts and dots stand out from a dark panel, at 3:1 or more",
  (token) => {
    expect(contrast(dark[token], dark.panel)).toBeGreaterThanOrEqual(3);
  },
);

test("the table in the spec has the values and ratios the app uses", () => {
  const spec = readFileSync(path.resolve(SRC, "../../docs/specs/appearance.md"), "utf8");
  const rows = [
    ...spec.matchAll(/^ {2}\| ([\w-]+) +\| `(#[0-9A-F]{6})` +\| (?:`(#[0-9A-F]{6})`|same) +\| (.+?) +\|$/gm),
  ];
  expect(rows.length).toBeGreaterThanOrEqual(20);
  for (const [, token, lightValue, darkValue = lightValue, use] of rows) {
    expect([token, light[token], dark[token]]).toEqual([token, lightValue.toLowerCase(), darkValue.toLowerCase()]);
    const quoted = /([\d.]+):1 in dark/.exec(use)?.[1];
    if (!quoted || token === "on-action") continue;
    const lowest = Math.min(contrast(dark[token], dark.panel), contrast(dark[token], dark.page));
    expect(`${token} ${quoted}`).toBe(`${token} ${lowest.toFixed(2)}`);
  }
});
