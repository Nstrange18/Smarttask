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

test("demo subtasks and repeats match the full task flow", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  const rows = page.getByRole("article").filter({ hasText: "Review weekly priorities" });
  await expect(rows).toHaveCount(1);
  await rows.getByRole("checkbox", { name: "Complete Choose three priorities" }).click();
  await expect(rows.getByRole("checkbox", { name: "Complete Choose three priorities" })).toBeChecked();
  await expect(rows.getByText("1/2 subtasks")).toBeVisible();
  await rows.getByRole("button", { name: "Mark Complete" }).click();
  await expect(rows).toHaveCount(2);
  const pending = rows.filter({ hasText: "Status: Pending" });
  await expect(pending.getByRole("checkbox", { name: "Complete Choose three priorities" })).not.toBeChecked();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.getByRole("checkbox", { name: "Complete Choose three priorities" })).toBeChecked();
});

test("Today groups urgent tasks and supports completion, Undo and mobile layout", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/today$/);
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await expect(page.locator(".st-focus-group")).toHaveText(["Past due1", "Due today1"]);
  await expect(page.getByRole("article")).toHaveCount(2);
  const overdue = page.getByRole("article").filter({ hasText: "Update personal portfolio" });
  await overdue.getByRole("button", { name: "Mark Complete" }).click();
  await expect(overdue).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(overdue).toHaveCount(1);
  await page.setViewportSize({ width: 320, height: 650 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("profile photo preview, discard, save and Overdue navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  const picker = page.locator('input[type="file"]');
  await expect(picker).toBeHidden();
  const png = await page.locator(".st-portrait").screenshot();
  const file = { name: "portrait.png", mimeType: "image/png", buffer: png };
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Upload photo" }).click();
  await (await chooser).setFiles(file);
  await expect(page.getByAltText("Profile preview")).toBeVisible();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByAltText("Profile preview")).toHaveCount(0);
  await picker.setInputFiles(file);
  await expect(page.getByAltText("Profile preview")).toBeVisible();
  await page.getByRole("button", { name: "Update Profile" }).click();
  await expect(page.locator(".st-avatar-link img")).toBeVisible();
  await page.getByRole("link", { name: "Overdue", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overdue$/);
  await expect(page.getByRole("heading", { name: "Update personal portfolio" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Mark Complete" }).click();
  await expect(page.getByRole("heading", { name: "No overdue tasks" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await expect(page.getByAltText("Profile preview")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Overdue supports Undo for editing status and details, and confirmed deletion", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  await page.getByRole("link", { name: "Overdue", exact: true }).click();
  await page.waitForURL("**/dashboard/overdue");
  await expect(page.getByRole("heading", { name: "Overdue", exact: true })).toBeVisible();
  const row = page.getByRole("article");
  const dialog = page.getByRole("dialog");
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  await row.getByRole("button", { name: "Edit Update personal portfolio" }).click();
  await dialog.getByLabel("Task title").fill("Publish portfolio");
  await dialog.getByLabel("Status").selectOption("Completed");
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(page.getByText("Task completed", { exact: true })).toBeVisible();
  await expect(row).toHaveCount(0);
  await undo.click();
  await expect(row).toContainText("Update personal portfolio");
  await row.getByRole("button", { name: "Edit Update personal portfolio" }).click();
  await dialog.getByLabel("Description").fill("New draft");
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(row).toContainText("New draft");
  await undo.click();
  await expect(row).toContainText("Refresh screenshots");
  await row.getByRole("button", { name: "Delete Update personal portfolio" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete task" }).click();
  await expect(row).toHaveCount(0);
  await undo.click();
  await expect(row).toContainText("Update personal portfolio");
  await expect(row).toContainText("Refresh screenshots");
  await expect(row).toContainText("Medium");
  await expect(row).toContainText("Status: Pending");
});

test("small screens give tasks dedicated action rows and expandable filters", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  await page.waitForURL("**/dashboard");
  for (const [path, width] of [["/dashboard/overdue", 320], ["/dashboard/tasks", 375], ["/dashboard", 430]]) {
    await page.setViewportSize({ width, height: 598 });
    await page.goto(path);
    const task = page.getByRole("article").first();
    await expect(task).toBeVisible();
    const filters = page.getByRole("button", { name: "Filters", exact: true });
    await expect(filters).toHaveAttribute("aria-expanded", "false");
    await filters.click();
    await page.getByLabel("Priority", { exact: true }).selectOption("Medium");
    await expect(page.getByRole("button", { name: "Filters (1)" })).toBeVisible();
    await page.getByRole("button", { name: "Filters (1)" }).click();
    await expect(page.getByLabel("Priority", { exact: true })).toBeHidden();
    await expect(page.getByRole("heading", { name: "Update personal portfolio" })).toBeVisible();
    const row = page.getByRole("article").filter({ hasText: "Update personal portfolio" });
    const edit = row.getByRole("button", { name: "Edit Update personal portfolio" });
    await expect(edit).toHaveCSS("height", "44px");
    expect(await row.evaluate(el => {
      const bounds = selector => el.querySelector(selector).getBoundingClientRect();
      return bounds(".st-task-actions").top >= bounds(".st-task-meta").bottom &&
        el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth;
    })).toBe(true);
  }
});
