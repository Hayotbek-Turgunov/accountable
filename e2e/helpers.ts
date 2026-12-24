import { test as base, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

export { expect };

/**
 * The test function every spec uses. It fails the test if the browser console shows an
 * error, the page throws, or a request to the API fails.
 */
export const test = base.extend<{ consoleWatch: void }>({
  consoleWatch: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(`console error: ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      page.on("response", (response) => {
        if (response.url().includes("/api/") && response.status() >= 400) {
          problems.push(`request failed: ${response.status()} ${response.url()}`);
        }
      });
      page.on("requestfailed", (request) => {
        const reason = request.failure()?.errorText ?? "";
        // A navigation away from the page cancels requests in flight. That's not a failure.
        if (!reason.includes("ERR_ABORTED")) problems.push(`request failed: ${request.url()} ${reason}`);
      });
      await use();
      expect(problems, "the browser reported problems").toEqual([]);
    },
    { auto: true },
  ],
});

let counter = 0;

/** A name no other test (or earlier run) will have used. */
export function unique(prefix: string): string {
  counter += 1;
  return `${prefix} ${Date.now().toString(36)}${counter}`;
}

/**
 * Drags with real mouse steps, so dnd-kit's pointer sensor and its activation distance pick it up.
 * Drops at the given point inside the target: "top", "bottom", or the centre.
 */
export async function drag(
  page: Page,
  source: Locator,
  target: Locator,
  where: "top" | "center" | "bottom" = "center",
) {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  if (!from) throw new Error("drag source isn't visible");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // Pass the activation distance first.
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 });
  const to = await target.boundingBox();
  if (!to) throw new Error("drag target isn't visible");
  const y = where === "top" ? to.y + 4 : where === "bottom" ? to.y + to.height - 4 : to.y + to.height / 2;
  await page.mouse.move(to.x + to.width / 2, y, { steps: 16 });
  await page.waitForTimeout(120);
  await page.mouse.move(to.x + to.width / 2, y + 1, { steps: 2 });
  await page.waitForTimeout(80);
  await page.mouse.up();
}

/** A record from the API, as far as the tests read it: organizations and deals have a name, contacts a first name. */
export type Row = { id: number; name: string; first_name: string } & Record<string, unknown>;

/** Shortcuts to the test backend's API, through the frontend's proxy. */
export async function api<T = Row>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`/api${path}`);
  expect(response.ok(), `GET /api${path}`).toBeTruthy();
  return (await response.json()) as T;
}

export async function apiPost<T = Row>(request: APIRequestContext, path: string, data: unknown): Promise<T> {
  const response = await request.post(`/api${path}`, { data });
  expect(response.ok(), `POST /api${path}: ${await response.text()}`).toBeTruthy();
  return (await response.json()) as T;
}
