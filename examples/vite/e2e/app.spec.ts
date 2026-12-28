import { expect, test } from "@playwright/test";

const LIGHT = "rgb(255, 255, 255)";
const DARK = "rgb(17, 21, 28)";
const MIDNIGHT = "rgb(0, 0, 0)";

test.describe("the served HTML, with JavaScript off", () => {
  test.use({ javaScriptEnabled: false });

  test("follows the window's width", async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("row")).toHaveCSS("flex-direction", "column");
    await expect(page.getByTestId("page")).toHaveCSS("padding-top", "16px");

    await page.setViewportSize({ width: 900, height: 800 });
    await expect(page.getByTestId("row")).toHaveCSS("flex-direction", "row");
    await expect(page.getByTestId("page")).toHaveCSS("padding-top", "32px");
  });

  test("stays on its default theme for a visitor whose device is dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.getByTestId("page")).toHaveCSS("background-color", LIGHT);
  });
});

test("hydrates without a mismatch in a wide window", async ({ page }) => {
  const errors: string[] = [];

  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 900, height: 800 });
  await page.goto("/");
  await expect(page.getByTestId("toggle")).toHaveText("day #1c2430 wide");
  expect(errors).toEqual([]);
});

test("switches between three themes, and follows the device when asked", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  const background = page.getByTestId("page");

  await expect(background).toHaveCSS("background-color", LIGHT);
  await page.getByTestId("toggle").click();
  await expect(background).toHaveCSS("background-color", DARK);
  await expect(page.getByTestId("card").first()).toHaveCSS("border-top-color", "rgb(232, 237, 245)");
  await expect(page.getByTestId("toggle")).toContainText("night #e8edf5");
  await page.getByTestId("toggle").click();
  await expect(background).toHaveCSS("background-color", MIDNIGHT);
  await expect(page.getByTestId("toggle")).toContainText("midnight #99ccff");
  await page.getByTestId("toggle").click();
  await expect(background).toHaveCSS("background-color", LIGHT);
  await page.getByTestId("device").click();
  await expect(background).toHaveCSS("background-color", DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(background).toHaveCSS("background-color", LIGHT);
  await expect(page.getByTestId("toggle")).toContainText("day #1c2430");
});

test("shows a saved theme before the app's script runs", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("toggle").click();
  await page.getByTestId("toggle").click();
  await page.route("**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.getByTestId("page")).toHaveCSS("background-color", MIDNIGHT);
});

test("keeps a saved theme after hydration", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("toggle").click();
  await page.reload();
  await expect(page.getByTestId("page")).toHaveCSS("background-color", DARK);
  await expect(page.getByTestId("toggle")).toContainText("night #e8edf5");
});

test.describe("text", () => {
  test.use({ javaScriptEnabled: false });

  test("has its variant's size and weight for the width, in the served HTML", async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.goto("/");

    const heading = page.getByRole("heading", { level: 1, name: "Your week" });

    await expect(heading).toHaveCSS("font-size", "24px");
    await expect(heading).toHaveCSS("font-weight", "400");
    await page.setViewportSize({ width: 900, height: 800 });
    await expect(heading).toHaveCSS("font-size", "32px");
    await expect(heading).toHaveCSS("line-height", "40px");
    await expect(heading).toHaveCSS("font-weight", "700");
  });
});

test("text passes down through text, and through Views where asked", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("bold-italic")).toHaveCSS("font-weight", "700");
  await expect(page.getByTestId("bold-italic")).toHaveCSS("font-style", "italic");
  await expect(page.getByTestId("bold")).toHaveCSS("color", "rgb(11, 95, 255)");
  await expect(page.getByTestId("nested-eyebrow")).toHaveCSS("text-transform", "uppercase");
  await expect(page.getByTestId("in-view")).toHaveCSS("font-size", "11px");
  await expect(page.getByTestId("in-view")).toHaveCSS("text-align", "right");
  await expect(page.getByTestId("animated")).toHaveCSS("opacity", "0.5");
  await expect(page.getByTestId("name")).toHaveCSS("font-weight", "700");

  await page.getByTestId("toggle").click();
  await expect(page.getByTestId("sentence")).toHaveCSS("color", "rgb(232, 237, 245)");
  await expect(page.getByTestId("bold")).toHaveCSS("color", "rgb(126, 176, 255)");
  await expect(page.getByTestId("in-view")).toHaveCSS("color", "rgb(232, 237, 245)");
});
