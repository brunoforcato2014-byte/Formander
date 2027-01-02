import { devices, expect, test } from "@playwright/test";

test.use({ ...devices["Pixel 7"] });

test("runs the staged four-seat fixture in a mobile browser", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto("/playground");
  await expect(
    page.getByRole("heading", { name: "Engine Playground" }),
  ).toBeVisible();
  await expect(page.getByText("4/4 decks preparados")).toBeVisible({
    timeout: 120_000,
  });
  await page.getByRole("button", { name: "Iniciar mesa" }).click();
  await expect(page.locator(".battlefields .player-field")).toHaveCount(4, {
    timeout: 120_000,
  });
  await expect(page.getByRole("button", { name: /P4.*vida/ })).toBeVisible();
});
