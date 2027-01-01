import { test, expect } from "@playwright/test";

const column = (page, name) => page.getByRole("region", { name, exact: true });
const card = (page, title) => page.getByRole("article").filter({ has: page.getByRole("heading", { name: title }) });

async function openBoard(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  await page.waitForURL("**/dashboard");
  await page.goto("/dashboard/board");
  await expect(card(page, "Update personal portfolio")).toBeVisible();
}

async function dragTo(page, title, target) {
  await card(page, title).getByRole("heading").hover();
  await page.mouse.down();
  const box = await column(page, target).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 90, { steps: 8 });
  await expect(column(page, target)).toHaveClass(/is-over/);
  await page.mouse.up();
}

test("dragging a card changes its status, and Undo puts it back", async ({ page }) => {
  await openBoard(page);
  await expect(column(page, "In progress").getByRole("article")).toHaveCount(1);
  await dragTo(page, "Update personal portfolio", "In progress");
  await expect(column(page, "In progress").getByRole("heading", { name: "Update personal portfolio" })).toBeVisible();
  await expect(page.getByText("Moved to In progress.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(column(page, "Pending").getByRole("heading", { name: "Update personal portfolio" })).toBeVisible();

  // Dropping a card where it started changes nothing.
  await expect(page.getByText("Change undone.")).toBeVisible();
  await dragTo(page, "Update personal portfolio", "Pending");
  await expect(page.getByText(/^Moved to/)).toHaveCount(0);
});

test("completing a repeating task from In progress schedules the next one, and Undo removes it", async ({ page }) => {
  await openBoard(page);
  const title = "Review weekly priorities";
  await dragTo(page, title, "In progress");
  await expect(page.getByText("Moved to In progress.", { exact: true })).toBeVisible();
  await expect(card(page, title)).toHaveAttribute("aria-busy", "false");
  await dragTo(page, title, "Completed");
  await expect(column(page, "Completed").getByRole("heading", { name: title })).toBeVisible();
  await expect(column(page, "Pending").getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("Task completed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(column(page, "In progress").getByRole("heading", { name: title })).toBeVisible();
  await expect(card(page, title)).toHaveCount(1);
});

test("cards move by keyboard and by status menu, keeping focus", async ({ page }) => {
  await openBoard(page);
  const title = "Update personal portfolio";
  const handle = page.getByRole("button", { name: `Move ${title}` });
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText(`${title} is over Pending.`)).toBeAttached();
  await page.keyboard.press("ArrowRight");
  await expect(column(page, "In progress")).toHaveClass(/is-over/);
  await page.keyboard.press("ArrowRight");
  await expect(column(page, "Completed")).toHaveClass(/is-over/);
  await page.keyboard.press("ArrowLeft");
  await expect(column(page, "In progress")).toHaveClass(/is-over/);
  await page.keyboard.press("Space");
  await expect(column(page, "In progress").getByRole("heading", { name: title })).toBeVisible();
  await expect(handle).toBeFocused();

  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(column(page, "In progress").getByRole("heading", { name: title })).toBeVisible();

  const status = page.getByLabel(`Status of ${title}`);
  await expect(status).toBeEnabled();
  await status.focus();
  await status.selectOption("Completed");
  await expect(column(page, "Completed").getByRole("heading", { name: title })).toBeVisible();
  await expect(status).toBeFocused();
});

test("the board filters, edits and deletes with Undo", async ({ page }) => {
  await openBoard(page);
  await page.getByLabel("Search tasks").fill("handoff");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByText("No matching tasks")).toHaveCount(2);
  const title = "Prepare project handoff";
  await page.getByRole("button", { name: `Edit ${title}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Status")).toHaveValue("In Progress");
  await dialog.getByLabel("Description").fill("Ready to share");
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(column(page, "In progress").getByText("Ready to share")).toBeVisible();
  await page.getByRole("button", { name: `Delete ${title}` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete task" }).click();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(column(page, "In progress").getByRole("heading", { name: title })).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });
  test("press and hold drags a card, and the page itself never scrolls sideways", async ({ page }) => {
    await openBoard(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const title = "Update personal portfolio";
    const heading = card(page, title).getByRole("heading");
    await heading.scrollIntoViewIfNeeded();
    const from = await heading.boundingBox();
    const touch = await page.context().newCDPSession(page);
    const send = (type, x, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const y = from.y + 8;
    await send("touchStart", from.x + 20, y);
    await expect(page.locator(".st-board")).toHaveClass(/is-dragging/);
    // Holding near the edge scrolls the next column into reach.
    for (let x = from.x + 40; x < 300; x += 30) await send("touchMove", x, y);
    await send("touchMove", 300, y);
    await expect(column(page, "In progress")).toHaveClass(/is-over/);
    await send("touchEnd");
    await expect(column(page, "In progress").getByRole("heading", { name: title })).toBeVisible();
  });
});
