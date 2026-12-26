import { test as base, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { TOKEN_FILE } from "../playwright.config";

export { expect };

/** An API failure a spec expects, such as the 401 for a wrong password. Matched by status and part of the address. */
export type ExpectedFailure = { status: number; path: string };

/**
 * The test function every spec uses. It fails the test if the browser console shows an
 * error, the page throws, or a request to the API fails. A spec that provokes a failure on purpose
 * lists it with `test.use({ expectedFailures: [...] })`, and only those requests are let through.
 */
export const test = base.extend<{ consoleWatch: void; expectedFailures: ExpectedFailure[] }>({
  expectedFailures: [[], { option: true }],
  consoleWatch: [
    async ({ page, expectedFailures }, use) => {
      const problems: string[] = [];
      const expected = (status: number, url: string) =>
        expectedFailures.some((failure) => failure.status === status && url.includes(failure.path));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        // The browser logs a failed request as "Failed to load resource: ... status of 401".
        const status = /status of (\d+)/.exec(message.text())?.[1];
        if (status && expected(Number(status), message.location().url)) return;
        problems.push(`console error: ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      page.on("response", (response) => {
        if (
          response.url().includes("/api/") &&
          response.status() >= 400 &&
          !expected(response.status(), response.url())
        ) {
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

/** The local account's token, saved by global setup. */
export function localToken(): string {
  return readFileSync(TOKEN_FILE, "utf8").trim();
}

const authorized = () => ({ Authorization: `Bearer ${localToken()}` });

/** Shortcuts to the test backend's API, through the frontend's proxy, signed in as the local account. */
export async function api<T = Row>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`/api${path}`, { headers: authorized() });
  expect(response.ok(), `GET /api${path}`).toBeTruthy();
  return (await response.json()) as T;
}

export async function apiPost<T = Row>(request: APIRequestContext, path: string, data: unknown): Promise<T> {
  const response = await request.post(`/api${path}`, { data, headers: authorized() });
  expect(response.ok(), `POST /api${path}: ${await response.text()}`).toBeTruthy();
  return (await response.json()) as T;
}
