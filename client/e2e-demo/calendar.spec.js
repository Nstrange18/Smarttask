import { test, expect } from "@playwright/test";

const key = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const today = () => key(new Date());
// A day in this month that is never today or next to it, where the sample tasks sit.
const otherDay = () => today().slice(0, 8) + (new Date().getDate() > 15 ? "08" : "23");
const number = (page, day) => page.locator(`#calendar-day-${day}`);
const cell = (page, day) => page.getByRole("gridcell").filter({ has: number(page, day) });
const agenda = page => page.locator("section[aria-labelledby=calendar-agenda]");
const undated = page => page.locator("section[aria-labelledby=calendar-undated]");

// Tall enough to show the whole month, so dragging near an edge never scrolls the page mid-test.
test.use({ viewport: { width: 1280, height: 1400 } });

async function openCalendar(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Open local demo", exact: true }).first().click();
  await page.waitForURL("**/dashboard");
  await page.goto("/dashboard/calendar");
  await expect(agenda(page).getByRole("heading", { name: "Review weekly priorities" })).toBeVisible();
}

async function dragTo(page, source, day) {
  await source.hover();
  const box = await cell(page, day).boundingBox();
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
  await expect(cell(page, day)).toHaveClass(/is-over/);
  await page.mouse.up();
}

test("dragging a task to another day reschedules it, and Undo puts it back", async ({ page }) => {
  await openCalendar(page);
  const chip = page.getByRole("gridcell").getByRole("button", { name: "Review weekly priorities" });
  await dragTo(page, chip, otherDay());
  await expect(cell(page, otherDay()).getByRole("button", { name: "Review weekly priorities" })).toBeVisible();
  await expect(page.getByText(/^Moved to /)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(cell(page, today()).getByRole("button", { name: "Review weekly priorities" })).toBeVisible();
});

test("a task with no date can be scheduled, and Undo clears the date again", async ({ page }) => {
  await openCalendar(page);
  const title = "Read technical documentation";
  await dragTo(page, undated(page).getByRole("heading", { name: title }), otherDay());
  await expect(undated(page)).toHaveCount(0);
  await expect(cell(page, otherDay()).getByRole("button", { name: title })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(undated(page).getByRole("heading", { name: title })).toBeVisible();
});

test("arrow keys move between days and months, and the keyboard can reschedule", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 29, 10));
  await openCalendar(page);
  await number(page, "2027-01-29").focus();
  await page.keyboard.press("ArrowDown");
  await expect(number(page, "2027-02-05")).toBeFocused();
  await expect(page.getByRole("grid", { name: "February 2027" })).toBeVisible();
  await page.keyboard.press("PageUp");
  await expect(number(page, "2027-01-05")).toBeFocused();
  await page.getByRole("button", { name: "Today", exact: true }).click();

  const title = "Review weekly priorities";
  await agenda(page).getByRole("button", { name: `Move ${title}` }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByText(`Picked up ${title}.`).or(page.getByText(`${title} is not over a day.`))).toBeAttached();
  await page.keyboard.press("ArrowLeft");
  await expect(cell(page, "2027-01-29")).toHaveClass(/is-over/);
  await page.keyboard.press("ArrowUp");
  await expect(cell(page, "2027-01-22")).toHaveClass(/is-over/);
  await page.keyboard.press("ArrowLeft");
  await expect(cell(page, "2027-01-21")).toHaveClass(/is-over/);
  await page.keyboard.press("Space");
  await expect(cell(page, "2027-01-21").getByRole("button", { name: title })).toBeVisible();
  await expect(number(page, "2027-01-29")).toBeFocused();
});

test("the selected day creates, completes, edits and filters tasks", async ({ page }) => {
  await openCalendar(page);
  await number(page, otherDay()).click();
  await expect(agenda(page).getByText("Nothing due this day")).toBeVisible();
  await agenda(page).getByRole("button", { name: /^Add task on/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Due date")).toHaveValue(otherDay());
  await dialog.getByLabel("Task title").fill("Book the venue");
  await dialog.getByRole("button", { name: "Save Task" }).click();
  await expect(agenda(page).getByRole("heading", { name: "Book the venue" })).toBeVisible();
  await agenda(page).getByRole("button", { name: "Complete Book the venue" }).click();
  await expect(agenda(page).getByRole("button", { name: "Reopen Book the venue" })).toBeVisible();

  // A label in the month opens the task itself.
  await cell(page, otherDay()).getByRole("button", { name: "Book the venue" }).click();
  await expect(dialog.getByLabel("Task title")).toHaveValue("Book the venue");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByLabel("Search tasks").fill("handoff");
  await expect(agenda(page).getByText("No matching tasks")).toBeVisible();
  await expect(page.getByRole("gridcell").getByRole("button", { name: "Prepare project handoff" })).toBeVisible();
  await expect(page.getByRole("gridcell").getByRole("button", { name: "Book the venue" })).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });
  test("the month fits, tapping a day lists its tasks, and press and hold reschedules", async ({ page }) => {
    await openCalendar(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await number(page, otherDay()).tap();
    await expect(agenda(page).getByText("Nothing due this day")).toBeVisible();
    await number(page, today()).tap();

    const heading = agenda(page).getByRole("heading", { name: "Review weekly priorities" });
    await page.getByRole("grid").evaluate(node => node.scrollIntoView({ block: "start" }));
    const from = await heading.boundingBox();
    const to = await cell(page, otherDay()).boundingBox();
    const touch = await page.context().newCDPSession(page);
    const send = (type, x, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await send("touchStart", from.x + 20, from.y + 8);
    await expect(page.getByRole("grid")).toHaveClass(/is-dragging/);
    for (let step = 1; step <= 6; step++) await send("touchMove", from.x + 20 + (to.x + 15 - from.x - 20) * step / 6, from.y + 8 + (to.y + 30 - from.y - 8) * step / 6);
    await expect(cell(page, otherDay())).toHaveClass(/is-over/);
    await send("touchEnd");
    await expect(number(page, otherDay())).toHaveAccessibleName(/1 task$/);
    await expect(heading).toHaveCount(0);
  });
});
