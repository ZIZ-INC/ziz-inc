import { test, expect } from "@playwright/test";

test("desktop layout, project filters and assets", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Создаём");
  await expect(page.locator(".project-card")).toHaveCount(4);
  await page.getByRole("button", { name: "Веб-дизайн", exact: true }).click();
  await expect(page.locator(".project-card")).toHaveCount(1);
  await expect(page.locator(".project-card")).toContainText("Erten Market");
  await page.getByRole("button", { name: "Все", exact: true }).click();
  for (const img of await page.locator('img[loading="lazy"]').all()) {
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveJSProperty("complete", true);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  expect(
    await page
      .locator("img")
      .evaluateAll((images) =>
        images.every(
          (img) =>
            (img as HTMLImageElement).complete &&
            (img as HTMLImageElement).naturalWidth > 0,
        ),
      ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});
test("mobile menu and no horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Открыть меню" }).click();
  await expect(page.locator("header nav")).toBeVisible();
  await page
    .locator("header nav")
    .getByRole("link", { name: "Наши проекты" })
    .click();
  await expect(page.locator("header nav")).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  for (const img of await page.locator('img[loading="lazy"]').all()) {
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveJSProperty("complete", true);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
});
test("brief + document → proposal → DOCX → mock payment → status", async ({
  page,
}) => {
  await page.goto("/proposal");
  await page
    .getByLabel("Описание проекта")
    .fill("Нужен интернет-магазин мебели с каталогом, корзиной и оплатой.");
  await page.locator("input[type=file]").setInputFiles({
    name: "brief.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "Нужны фильтры по цвету, личный кабинет клиента и адаптация под мобильные устройства.",
    ),
  });
  await expect(page.locator(".attachment")).toContainText("brief.txt");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Получить коммерческое предложение" })
    .click();
  await expect(page.locator(".proposal-document")).toBeVisible();
  await expect(page.locator(".proposal-document")).toContainText(
    "180340020087",
  );
  await expect(page.locator(".proposal-document")).toContainText("50%");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать DOCX" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.docx$/);
  await page.getByRole("button", { name: /Тестовая оплата/ }).click();
  await expect(page.locator("dialog")).toBeVisible();
  await expect(page.locator(".qr-image")).toBeVisible();
  await page
    .getByRole("button", { name: "Симулировать успешную оплату" })
    .click();
  await expect(page.locator("dialog")).toContainText("Оплата подтверждена");
  await page.getByRole("button", { name: "Закрыть оплату" }).click();
  await page.screenshot({ path: "test-results/proposal.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
test("invalid uploads and missing consent give actionable errors", async ({
  page,
}) => {
  await page.goto("/proposal");
  await page
    .getByLabel("Описание проекта")
    .fill("Нужен сайт для малого бизнеса.");
  await page
    .getByRole("button", { name: "Получить коммерческое предложение" })
    .click();
  await expect(page.locator(".error-message")).toContainText("согласие");
  await page.locator("input[type=file]").setInputFiles({
    name: "fake.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("not a PDF"),
  });
  await expect(page.locator(".error-message")).toContainText("не является PDF");
});
test("speech recognition result can be reviewed before submitting (browser mock)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class FakeSpeech {
      onresult?: (value: unknown) => void;
      onend?: () => void;
      start() {
        setTimeout(() => {
          this.onresult?.({
            results: [
              [{ transcript: "Нужно мобильное приложение для доставки еды" }],
            ],
          });
          this.onend?.();
        }, 100);
      }
      stop() {
        this.onend?.();
      }
    }
    Object.assign(window, { SpeechRecognition: FakeSpeech });
  });
  await page.goto("/proposal");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Записать голосовое сообщение" })
    .click();
  await expect(page.getByLabel("Описание проекта")).toHaveValue(
    "Нужно мобильное приложение для доставки еды",
  );
  await expect(page.locator(".proposal-document")).toHaveCount(0);
});
