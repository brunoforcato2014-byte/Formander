import { expect, test } from "@playwright/test";

test("declares an attack by clicking the creature and defending player", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto("/playground");
  await expect(page.getByText("4/4 decks preparados")).toBeVisible({
    timeout: 120_000,
  });
  await page.getByRole("button", { name: "Iniciar mesa" }).click();
  await expect(page.getByRole("region", { name: "Mulligan" })).toBeVisible();

  const attackerId = await page.evaluate(async () => {
    const debug = (
      window as unknown as {
        ng: { getComponent(element: Element): { store: any } };
      }
    ).ng;
    const store = debug.getComponent(
      document.querySelector("app-playground")!,
    ).store;
    store.autoFollow.set(false);
    for (const seat of [0, 1, 2, 3]) {
      await store.selectSeat(seat);
      const keep = store
        .legal()
        .actions.find(
          (action: any) =>
            action.type === "MulliganDecision" &&
            action.data?.choice?.type === "Keep",
        );
      if (!keep) throw new Error(`P${seat + 1} has no keep action`);
      await store.submit(keep);
    }
    for (let step = 0; step < 700; step++) {
      const state = store.state();
      const waiting = state?.waiting_for;
      if (waiting?.type === "DeclareAttackers") {
        const actor = waiting.data.player;
        if (store.selectedSeat() !== actor) await store.selectSeat(actor);
        const attack = store
          .legal()
          .actions.find(
            (action: any) =>
              action.type === "DeclareAttackers" &&
              action.data?.attacks?.length,
          );
        if (actor === 0 && attack) return attack.data.attacks[0][0] as number;
        const noAttack = store
          .legal()
          .actions.find(
            (action: any) =>
              action.type === "DeclareAttackers" &&
              action.data?.attacks?.length === 0,
          );
        if (!noAttack) throw new Error(`No empty attack at step ${step}`);
        await store.submit(noAttack);
      } else if (waiting?.type === "DeclareBlockers") {
        const actor = waiting.data.player;
        if (store.selectedSeat() !== actor) await store.selectSeat(actor);
        const noBlock = store
          .legal()
          .actions.find(
            (action: any) =>
              action.type === "DeclareBlockers" &&
              action.data?.assignments?.length === 0,
          );
        if (!noBlock) throw new Error(`No empty block at step ${step}`);
        await store.submit(noBlock);
      } else if (waiting?.type === "Priority") {
        const actor = waiting.data.player;
        if (store.selectedSeat() !== actor) await store.selectSeat(actor);
        const actions = store.legal().actions;
        if (actor === 0 && state.phase === "PreCombatMain") {
          const lands = store
            .battlefield()
            .filter(
              (card: any) =>
                card.controller === 0 &&
                card.card_types?.core_types?.includes("Land"),
            ).length;
          const land = actions.find(
            (action: any) => action.type === "PlayLand",
          );
          if (lands < 4 && land) {
            await store.submit(land);
            continue;
          }
          const commander = store
            .commanders()
            .find((card: any) => card.name === "Adamaro, First to Desire");
          const cast = actions.find(
            (action: any) =>
              action.type === "CastSpell" &&
              action.data?.object_id === commander?.id,
          );
          if (cast) {
            await store.submit(cast);
            continue;
          }
        }
        if (actor === 2 && state.phase === "PreCombatMain") {
          const land = actions.find(
            (action: any) => action.type === "PlayLand",
          );
          if (land) {
            await store.submit(land);
            continue;
          }
          const elf = store
            .hand()
            .find((card: any) => card.name === "Llanowar Elves");
          const cast = actions.find(
            (action: any) =>
              action.type === "CastSpell" && action.data?.object_id === elf?.id,
          );
          if (cast) {
            await store.submit(cast);
            continue;
          }
        }
        const pass = actions.find(
          (action: any) => action.type === "PassPriority",
        );
        if (!pass)
          throw new Error(
            `No priority pass at step ${step}: ${JSON.stringify(waiting)}`,
          );
        await store.submit(pass);
      } else {
        const actor = waiting?.data?.player;
        if (!Number.isInteger(actor))
          throw new Error(
            `Unexpected prompt at step ${step}: ${JSON.stringify(waiting)}`,
          );
        if (store.selectedSeat() !== actor) await store.selectSeat(actor);
        const action = store
          .legal()
          .actions.find((candidate: any) => candidate.type !== "Concede");
        if (!action)
          throw new Error(
            `No legal choice at step ${step}: ${JSON.stringify(waiting)}`,
          );
        await store.submit(action);
      }
      if (store.error()) throw new Error(store.error());
    }
    throw new Error(
      "Did not reach an actionable attack within 700 engine actions",
    );
  });

  await expect(
    page.getByRole("region", { name: "Declaração de combate" }),
  ).toContainText("Declare os atacantes");
  await page
    .locator(`[data-combat-card-id="${attackerId}"] app-card-tile`)
    .first()
    .click();
  await page.locator('[data-combat-seat="2"] .field-player-select').click();
  await expect(page.locator(".combat-arrows line")).toHaveCount(1);
  await page.getByRole("button", { name: "Confirmar ataque" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const store = (
          window as unknown as {
            ng: { getComponent(element: Element): { store: any } };
          }
        ).ng.getComponent(document.querySelector("app-playground")!).store;
        return store.state()?.combat?.attackers?.length ?? 0;
      }),
    )
    .toBeGreaterThan(0);
  await page.evaluate(async () => {
    const store = (
      window as unknown as {
        ng: { getComponent(element: Element): { store: any } };
      }
    ).ng.getComponent(document.querySelector("app-playground")!).store;
    for (let step = 0; step < 30; step++) {
      const waiting = store.state()?.waiting_for;
      if (waiting?.type === "DeclareBlockers") return;
      if (waiting?.type !== "Priority")
        throw new Error(
          `Expected priority before blockers: ${JSON.stringify(waiting)}`,
        );
      if (store.selectedSeat() !== waiting.data.player)
        await store.selectSeat(waiting.data.player);
      const pass = store
        .legal()
        ?.actions.find((action: any) => action.type === "PassPriority");
      if (!pass) throw new Error("No priority pass before blockers");
      await store.submit(pass);
    }
    throw new Error("Did not reach blocker declaration");
  });
  await page.locator('[data-combat-seat="2"] .field-player-select').click();
  await expect(
    page.getByRole("region", { name: "Declaração de combate" }),
  ).toContainText("Declare os bloqueadores");
  await page
    .locator('[data-combat-seat="2"] .combat-card')
    .filter({ hasText: "Llanowar Elves" })
    .click();
  await page
    .locator(`[data-combat-card-id="${attackerId}"] app-card-tile`)
    .first()
    .click();
  await expect(page.locator(".combat-arrows line.block-arrow")).toHaveCount(1);
  await page.getByRole("button", { name: "Confirmar bloqueios" }).click();
});
