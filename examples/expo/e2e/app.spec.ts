import { expect, test } from "@playwright/test";

const LIGHT = "rgb(255, 255, 255)";
const DARK = "rgb(17, 21, 28)";
const MIDNIGHT = "rgb(0, 0, 0)";

test("follows the window's width", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto("/");
  await expect(page.getByTestId("row")).toHaveCSS("flex-direction", "column");
  await expect(page.getByTestId("toggle")).toHaveText("day #1c2430 narrow");

  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.getByTestId("row")).toHaveCSS("flex-direction", "row");
  await expect(page.getByTestId("toggle")).toHaveText("day #1c2430 wide");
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

test("shows each weight and slope from its own font file", async ({ page }) => {
  const files: string[] = [];

  page.on("response", (response) => /\.ttf/.test(response.url()) && files.push(response.url()));
  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto("/");
  await expect(page.getByTestId("sentence")).toHaveCSS("font-family", "Inter_400Regular");
  await expect(page.getByTestId("italic")).toHaveCSS("font-family", "Inter_400Regular_Italic");
  await expect(page.getByTestId("bold")).toHaveCSS("font-family", "Inter_700Bold");
  await expect(page.getByTestId("bold-italic")).toHaveCSS("font-family", "Inter_700Bold_Italic");
  await expect(page.getByTestId("bold-italic")).toHaveCSS("font-weight", "400");
  await expect(page.getByTestId("bold-italic")).toHaveCSS("font-style", "normal");
  await expect(page.getByTestId("name")).toHaveCSS("font-family", "Inter_700Bold");
  await expect(page.getByTestId("heading")).toHaveCSS("font-family", "Inter_400Regular");
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.getByTestId("heading")).toHaveCSS("font-family", "Inter_700Bold");
  expect(await page.evaluate(() => [...document.fonts].filter((font) => font.status === "loaded").length)).toBe(4);
  expect(files).toHaveLength(4);
});
