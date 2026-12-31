import { expect, test } from "@playwright/test";

test("loads the real pinned Phase WASM inside a dedicated worker", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await expect(page.getByText("Pronto", { exact: true })).toBeVisible();
  await expect(page.getByText("Carregado", { exact: true })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByText(/Phase respondeu:/)).toBeVisible();
  await expect(
    page.getByText(/versão 0\.153\.0 · revisão 9de77673d732/),
  ).toBeVisible();
});
