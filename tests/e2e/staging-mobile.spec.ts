import { devices, expect, test } from "@playwright/test";
import { resolve } from "node:path";

test.use({ ...devices["Pixel 7"] });

test("runs the staged four-seat fixture in a mobile browser", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto("/playground");
  await expect(
    page.getByRole("heading", { name: "Engine Playground" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inicializar WASM" }).click();
  await expect(page.getByText(/Estado: READY/)).toBeVisible({
    timeout: 120_000,
  });
  await page
    .locator("input[type=file]")
    .nth(0)
    .setInputFiles(resolve("build/playground/cards.json"));
  await expect(page.getByText(/Catálogo: 24/)).toBeVisible({
    timeout: 120_000,
  });
  await page
    .locator("input[type=file]")
    .nth(1)
    .setInputFiles(resolve("build/playground/decks.json"));
  await page.getByRole("button", { name: "Criar Commander" }).click();
  await expect(page.locator(".battlefields .player-field")).toHaveCount(4, {
    timeout: 120_000,
  });
  await expect(page.getByRole("button", { name: /P4.*vida/ })).toBeVisible();
});
