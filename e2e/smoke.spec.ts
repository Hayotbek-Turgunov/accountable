import { expect, test } from "./helpers";

test("the app opens on the dashboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sales at a");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" })).toHaveClass(
    /active/,
  );
});

test("each rail link opens its page", async ({ page }) => {
  await page.goto("/");
  const rail = page.getByRole("navigation", { name: "Main" });
  const pages = [
    { link: "Orgs", url: /\/organizations$/, title: "Organizations" },
    { link: "Contacts", url: /\/contacts$/, title: "Contacts" },
    { link: "Deals", url: /\/deals$/, title: "Deals" },
    { link: "Pipeline", url: /\/pipeline$/, title: "Pipeline" },
    { link: "Dashboard", url: /\/$/, title: "Sales at a" },
  ];
  for (const { link, url, title } of pages) {
    await rail.getByRole("link", { name: link }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
    await expect(rail.getByRole("link", { name: link })).toHaveClass(/active/);
  }
});
