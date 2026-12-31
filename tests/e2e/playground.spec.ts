import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

test("loads the pinned Phase WASM and opens a four-seat diagnostic game", async ({
  page,
}) => {
  test.setTimeout(120_000);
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
  await page.getByRole("button", { name: "··· Mais" }).click();
  await expect(page.locator(".diagnostics")).toHaveAttribute("open", "");
  await expect(page.locator(".field-player-select").first()).toBeVisible();
  await expect(page.locator(".field-player-select").last()).toBeVisible();
  await expect(
    page.locator('details[aria-label="Ações legais"]'),
  ).toContainText("ações devolvidas pela engine");
  await page.getByRole("button", { name: /P2.*vida/ }).click();
  await expect(
    page.locator('details[aria-label="Projeção do jogador"] summary'),
  ).toHaveText("Projeção autorizada · P2");
  const projection = page.locator(
    'details[aria-label="Projeção do jogador"] pre',
  );
  const raw = JSON.parse((await projection.textContent())!);
  const names = raw.state.state.players.map((p: { hand: number[] }) =>
    p.hand.map((id) => raw.state.state.objects[id]?.name),
  );
  expect(names[0]).toEqual(Array(7).fill("Hidden Card"));
  expect(names[1]).toEqual(Array(7).fill("Island"));
  await page.getByRole("button", { name: /P1.*vida/ }).click();
  await expect(
    page.locator('details[aria-label="Projeção do jogador"] summary'),
  ).toHaveText("Projeção autorizada · P1");
  const before = JSON.parse((await projection.textContent())!);
  expect(before.state.state.waiting_for.data.pending).toHaveLength(4);
  await page.locator(".actions button").first().click();
  await expect
    .poll(async () => {
      const after = JSON.parse((await projection.textContent())!);
      return after.state.state.waiting_for.data.pending.length;
    })
    .toBe(3);
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Restaurar em novo worker" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Restaurar em novo worker" }).click();
  await expect(page.locator("details").last()).toContainText(
    "Restaurar em novo worker: concluído",
    { timeout: 120_000 },
  );
  await expect
    .poll(async () => {
      const restored = JSON.parse((await projection.textContent())!);
      return restored.state.state.waiting_for.data.pending.length;
    })
    .toBe(3);
  await page.getByRole("button", { name: /P2.*vida/ }).click();
  await expect(
    page.locator('details[aria-label="Projeção do jogador"] summary'),
  ).toHaveText("Projeção autorizada · P2");
  await page.locator(".actions button").first().click();
  await expect
    .poll(async () => {
      const continued = JSON.parse((await projection.textContent())!);
      return continued.state.state.waiting_for.data.pending.length;
    })
    .toBe(2);
  for (const seat of [3, 4]) {
    await page
      .getByRole("button", { name: new RegExp(`P${seat}.*vida`) })
      .click();
    await expect(
      page.locator('details[aria-label="Projeção do jogador"] summary'),
    ).toHaveText(`Projeção autorizada · P${seat}`);
    await page.locator(".actions button").first().click();
    await expect
      .poll(async () => {
        const waiting = JSON.parse((await projection.textContent())!).state
          .state.waiting_for;
        return waiting.type === "MulliganDecision"
          ? waiting.data.pending.length
          : 0;
      })
      .toBe(4 - seat);
  }
  const priority = JSON.parse((await projection.textContent())!);
  expect(priority.state.state.waiting_for.type).toBe("Priority");
  await page.getByRole("button", { name: /P1.*vida/ }).click();
  await expect(
    page.locator('details[aria-label="Projeção do jogador"] summary'),
  ).toHaveText("Projeção autorizada · P1");
  const actorSnapshot = JSON.parse((await projection.textContent())!);
  expect(actorSnapshot.actions.map((x: { type: string }) => x.type)).toEqual([
    "PassPriority",
  ]);
  await page.getByRole("button", { name: "Smart Auto-Pass" }).click();
  await expect
    .poll(async () => {
      const status = await page.getByRole("status").textContent();
      return Number(status?.match(/(\d+) passes automáticos/)?.[1] ?? 0);
    })
    .toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Parar agora" })).toBeDisabled({
    timeout: 120_000,
  });
  await expect(page.getByRole("status")).toContainText(
    "P1: outras ações disponíveis",
  );
  await expect(page.locator(".seat.selected")).toContainText("P1");
  const mainSnapshot = JSON.parse((await projection.textContent())!);
  expect(mainSnapshot.state.state.waiting_for.type).toBe("Priority");
  await expect(page.getByRole("status")).toContainText("8 passes automáticos");
  await page.getByRole("button", { name: "Full Control" }).click();
  await page.locator("app-card-tile").first().click();
  const cardMenu = page.getByRole("region", {
    name: "Ações da carta selecionada",
  });
  await expect(cardMenu).toContainText("instância #2");
  await expect(
    cardMenu.getByRole("button", { name: "PlayLand" }),
  ).toBeVisible();
  await cardMenu.getByRole("button", { name: "PlayLand" }).click();
  await expect(
    page.getByRole("heading", { name: "Campo de batalha" }).locator(".."),
  ).toContainText("Mountain");
  await page.screenshot({
    path: "test-results/playground.png",
    fullPage: true,
  });
});

test("rejects a deck file without four Phase seats", async ({ page }) => {
  await page.goto("/playground");
  await page
    .locator("input[type=file]")
    .nth(1)
    .setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"player":{}}'),
    });
  await expect(page.getByRole("alert")).toContainText("DeckList do Phase");
  await expect(
    page.getByRole("button", { name: "Criar Commander" }),
  ).toBeDisabled();
});

test("reports missing WASM artifact with a preparation command", async ({
  page,
}) => {
  await page.route("**/phase/engine_wasm.js", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.goto("/playground");
  await page.getByRole("button", { name: "Inicializar WASM" }).click();
  await expect(page.getByRole("alert")).toContainText("pnpm phase:build");
});
