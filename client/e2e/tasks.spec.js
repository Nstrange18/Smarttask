import { expect, test } from "@playwright/test";

const seed = () => [
  { _id: "a", title: "Plan [work]", description: null, priority: "High", status: "Pending", dueDate: "2026-12-31" },
  { _id: "b", title: "Second task", description: "Review", priority: "Medium", status: "Pending", dueDate: null },
];

async function setup(page, { failFirstLoad = false } = {}) {
  let tasks = seed();
  let failLoad = failFirstLoad;
  let failMutation = false;
  let mutations = 0;
  await page.addInitScript(() => {
    localStorage.setItem("token", "test-token");
    localStorage.setItem("user", JSON.stringify({ name: "Test User", email: "test@example.test" }));
    if (!localStorage.getItem("theme")) localStorage.setItem("theme", "light");
  });
  await page.route(url => url.pathname.startsWith("/api/"), async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    if (path === "/api/tasks" && method === "GET") {
      if (failLoad) return json({ error: "Load failed" }, 500);
      return json(tasks);
    }
    if (path.startsWith("/api/tasks") && method !== "GET") {
      mutations++;
      if (failMutation) return json({ error: "Save unavailable" }, 500);
      const id = path.split("/").at(-1);
      if (method === "POST") {
        const created = { ...route.request().postDataJSON(), _id: "new" };
        tasks.unshift(created);
        return json(created, 201);
      }
      if (method === "PUT") {
        const existing = tasks.find(t => t._id === id);
        Object.assign(existing, route.request().postDataJSON());
        return json(existing);
      }
      if (method === "DELETE") {
        tasks = tasks.filter(t => t._id !== id);
        return json({ message: "Task deleted successfully" });
      }
    }
    return json({ error: "Unexpected test request" }, 404);
  });
  return { failLoad: value => { failLoad = value; }, failMutation: value => { failMutation = value; }, mutations: () => mutations };
}

test("search and filters tolerate literal punctuation and missing data", async ({ page }) => {
  await setup(page);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Plan [work]" })).toBeVisible();
  await page.getByRole("textbox", { name: "Search tasks" }).fill("[");
  await expect(page.getByRole("heading", { name: "Plan [work]" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Second task" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Search tasks" }).clear();
  await page.getByLabel("Priority", { exact: true }).selectOption("High");
  await expect(page.getByRole("heading", { name: "Second task" })).toHaveCount(0);
});

test("loading failure is recoverable", async ({ page }) => {
  const api = await setup(page, { failFirstLoad: true });
  await page.goto("/dashboard");
  await expect(page.getByText("Load failed", { exact: true })).toBeVisible();
  api.failLoad(false);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("heading", { name: "Plan [work]" })).toBeVisible();
});

test("creation and editing preserve drafts after failure and display confirmed notifications", async ({ page }) => {
  const api = await setup(page);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Create task" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Task title").fill("New task");
  api.failMutation(true);
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Save unavailable");
  await expect(dialog.getByLabel("Task title")).toHaveValue("New task");
  api.failMutation(false);
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
  await expect(page.getByText("Task created.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit New task" }).click();
  await dialog.getByLabel("Task title").fill("Updated task");
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(page.getByRole("heading", { name: "Updated task" })).toBeVisible();
});

test("completion waits for persistence and deletion requires explicit confirmation", async ({ page }) => {
  const api = await setup(page);
  await page.goto("/dashboard");
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: "Plan [work]" }) });
  api.failMutation(true);
  await card.getByRole("button", { name: "Mark Complete" }).click();
  await expect(page.getByText("Save unavailable", { exact: true })).toBeVisible();
  await expect(card.getByText("Status: Pending")).toBeVisible();
  api.failMutation(false);
  await card.getByRole("button", { name: "Mark Complete" }).click();
  await expect(card.getByText("Status: Completed")).toBeVisible();
  await expect(page.getByText("Task completed", { exact: true })).toBeVisible();
  const before = api.mutations();
  await card.getByRole("button", { name: "Delete Plan [work]" }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toBeVisible();
  await expect(confirmation.getByRole("button", { name: "Cancel" })).toBeFocused();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).not.toBeVisible();
  expect(api.mutations()).toBe(before);
  await card.getByRole("button", { name: "Delete Plan [work]" }).click();
  await confirmation.getByRole("button", { name: "Delete task" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText("Task deleted.", { exact: true })).toBeVisible();
});

test("theme persists and the interface fits a 375px viewport", async ({ page }) => {
  // Use a system reduced-motion preference for the test.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await setup(page);
  await page.goto("/settings");
  const toggle = page.getByRole("switch", { name: "Dark mode" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Plan [work]" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("direct create route opens a working dialog and Escape cancels", async ({ page }) => {
  await setup(page);
  await page.goto("/tasks");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("heading", { name: "Plan [work]" })).toBeVisible();
});

test("login failure stays on the form and successful login loads the workspace", async ({ page }) => {
  let failLogin = true;
  await page.route(url => url.pathname.startsWith("/api/"), route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/login") {
      if (failLogin) return route.fulfill({ status: 401, json: { message: "Invalid credentials" } });
      return route.fulfill({ json: { user: { name: "Test User", email: "test@example.test" }, token: "test-token" } });
    }
    if (path === "/api/tasks") return route.fulfill({ json: seed() });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill("test@example.test");
  await page.getByLabel("Password", { exact: true }).fill("example123");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByText("Login failed", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  failLogin = false;
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByRole("heading", { name: "Plan [work]" })).toBeVisible();
  await expect(page.getByText("Welcome back!", { exact: true })).toBeVisible();
});

test("signup shows confirmation without a page reload", async ({ page }) => {
  await page.route(url => url.pathname.startsWith("/api/"), route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/signup") return route.fulfill({ status: 201, json: { token: "new-token", user: { name: "New Test User", email: "new@example.test" } } });
    if (path === "/api/tasks") return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/signup");
  await page.getByPlaceholder("Full Name").fill("New Test User");
  await page.getByPlaceholder("Email").fill("new@example.test");
  await page.getByLabel("Password", { exact: true }).fill("example123");
  await page.getByRole("button", { name: "Sign Up" }).click();
  await expect(page.getByText("Account created!", { exact: true })).toBeVisible();
  await expect(page.getByText("No tasks yet. Create your first task.", { exact: true })).toBeVisible();
});

test("settings password update sends the controlled field values", async ({ page }) => {
  await setup(page);
  let payload;
  await page.route(url => url.pathname === "/api/auth/change-password", route => {
    payload = route.request().postDataJSON();
    return route.fulfill({ json: { message: "Password updated successfully" } });
  });
  await page.goto("/settings");
  await page.getByLabel("Current Password", { exact: true }).fill("old-password");
  await page.getByLabel("New Password", { exact: true }).fill("new-password");
  await page.getByLabel("Confirm New Password", { exact: true }).fill("new-password");
  await page.getByRole("button", { name: "Update Password" }).click();
  await expect(page.getByText("Password updated successfully.", { exact: true })).toBeVisible();
  expect(payload).toEqual({ currentPassword: "old-password", newPassword: "new-password" });
  await expect(page.getByLabel("Current Password", { exact: true })).toHaveValue("");
});

test("profile update submits and receives Sonner feedback", async ({ page }) => {
  await setup(page);
  await page.route(url => url.pathname === "/api/auth/profile", route => route.fulfill({
    json: { name: "Updated Name", email: "test@example.test" },
  }));
  await page.goto("/profile");
  await page.getByLabel("Name", { exact: true }).fill("Updated Name");
  await page.getByRole("button", { name: "Update Profile" }).click();
  await expect(page.getByText("Profile updated", { exact: true })).toBeVisible();
});

test("account deletion remains guarded and clears the session after success", async ({ page }) => {
  await setup(page);
  let calls = 0;
  await page.route(url => url.pathname === "/api/auth/delete-account", route => {
    calls++;
    return route.fulfill({ json: { message: "Account deleted successfully" } });
  });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete Account", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  expect(calls).toBe(0);
  await page.getByRole("button", { name: "Delete Account", exact: true }).click();
  await confirm.getByRole("button", { name: "Delete account", exact: true }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByText("Account deleted.", { exact: true })).toBeVisible();
  expect(calls).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem("token"))).toBeNull();
});

test("public landing is accessible without a session and routes to signup", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Make room for what matters." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Clarity from start to finish." })).toBeVisible();
  await page.getByRole("link", { name: "Get started" }).first().click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByRole("heading", { name: /Create Account/ })).toBeVisible();
});

test("workspace dashboard derives real progress from loaded tasks and supports reopening", async ({ page }) => {
  await setup(page);
  await page.goto("/dashboard");
  const progress = page.getByRole("progressbar", { name: "Overall completion" });
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
  const task = page.locator("article").filter({ has: page.getByRole("heading", { name: "Plan [work]" }) });
  await task.getByRole("button", { name: "Mark Complete" }).click();
  await expect(progress).toHaveAttribute("aria-valuenow", "50");
  await task.getByRole("button", { name: "Reopen task" }).click();
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
});

test("mobile drawer navigation and desktop collapse work without overflow", async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Plan [work]" })).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Workspace menu" });
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "My tasks" }).click();
  await expect(page).toHaveURL(/\/dashboard\/tasks$/);
  await expect(menu).not.toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("landing is responsive at 320px and dashboard rejects unauthenticated access", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Make room for what matters." })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("deadline filters, completion and undo stay in sync at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.clock.setFixedTime(new Date(2027, 0, 2, 12));
  const api = await setup(page);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Overdue", exact: true }).click();
  const row = page.getByRole("article").filter({ hasText: "Plan [work]" });
  await expect(row).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await row.getByRole("button", { name: "Mark Complete" }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(row).toBeVisible();
  await expect(row.getByText("Status: Pending")).toBeVisible();
  expect(api.mutations()).toBe(2);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("completion feedback waits for success and honors reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const api = await setup(page);
  await page.goto("/dashboard");
  const toggle = page.getByRole("button", { name: "Mark Complete" }).first();
  api.failMutation(true);
  await toggle.click();
  await expect(page.getByText("Save unavailable")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
  api.failMutation(false);
  await toggle.click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(page.locator(".st-celebrate")).toHaveCount(0);
});

test("a rejected Undo keeps the persisted status and reports the error", async ({ page }) => {
  const api = await setup(page);
  await page.goto("/dashboard");
  const row = page.getByRole("article").filter({ hasText: "Plan [work]" });
  await row.getByRole("button", { name: "Mark Complete" }).click();
  await expect(row).toContainText("Status: Completed");
  api.failMutation(true);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByText("Couldn’t undo", { exact: true })).toBeVisible();
  await expect(row).toContainText("Status: Completed");
  expect(api.mutations()).toBe(2);
});

test("a board move that cannot be saved returns the card to its column", async ({ page }) => {
  const api = await setup(page);
  await page.goto("/dashboard/board");
  const pending = page.getByRole("region", { name: "Pending", exact: true });
  await expect(pending.getByRole("article")).toHaveCount(2);
  api.failMutation(true);
  await page.getByLabel("Status of Second task").selectOption("Completed");
  await expect(page.getByText("Save unavailable", { exact: true })).toBeVisible();
  await expect(pending.getByRole("heading", { name: "Second task" })).toBeVisible();
  api.failMutation(false);
  await page.getByLabel("Status of Second task").selectOption("In Progress");
  await expect(page.getByRole("region", { name: "In progress", exact: true }).getByRole("heading", { name: "Second task" })).toBeVisible();
});

test("the calendar keeps the due day in any time zone and returns a task whose move cannot be saved", async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: "America/Los_Angeles" });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date("2026-12-30T20:00:00Z"));
  const api = await setup(page);
  await page.goto("/dashboard/calendar");
  const day = date => page.getByRole("gridcell").filter({ has: page.locator(`#calendar-day-${date}`) });
  const chip = day("2026-12-31").getByRole("button", { name: "Plan [work]" });
  await expect(chip).toBeVisible();
  api.failMutation(true);
  await chip.hover();
  await page.mouse.down();
  const box = await day("2026-12-16").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText("Save unavailable", { exact: true })).toBeVisible();
  await expect(chip).toBeVisible();
  expect(api.mutations()).toBe(1);
  await context.close();
});
