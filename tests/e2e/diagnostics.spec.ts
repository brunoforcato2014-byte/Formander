import { expect, test } from "@playwright/test";

test("reports local API and dedicated worker status", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Formander" })).toBeVisible();
  await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
  await expect(page.getByText("Pronto", { exact: true })).toBeVisible();
  await expect(page.getByText("Indisponível", { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Phase WASM ainda não foi compilado/),
  ).toBeVisible();
});
