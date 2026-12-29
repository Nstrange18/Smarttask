import { test, expect } from "@playwright/test";
test("local demo runs independently of any backend, and task operations work", async ({ page }) => {
  let liveApiCalls = 0;
  await page.route(url => url.pathname.startsWith("/api/") || url.port === "5000", async route => { liveApiCalls++; await route.abort(); });
  await page.goto("/");
  await expect(page.getByText("Local demo · Sample data only · Changes reset on reload")).toBeVisible();
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Review weekly priorities" })).toBeVisible();
  await page.getByRole("button", { name: "Create task" }).click();
  const dialog = page.getByRole("dialog", { name: "Add New Task" });
  await dialog.getByLabel("Task title").fill("Local preview task");
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(page.getByRole("heading", { name: "Local preview task" })).toBeVisible();
  await expect(page.getByText("Task created.", { exact: true })).toBeVisible();
  expect(liveApiCalls).toBe(0);
});
