import { expect, test } from "@playwright/test";

test("real React → Flask → MySQL CRUD and keyboard navigation", async ({ page, request }, testInfo) => {
  const code = "e2e-" + testInfo.project.name + "-" + Date.now();
  const api = "http://127.0.0.1:5018/api/transacciones/";
  await page.goto("/");
  await expect(page.getByText("API conectada")).toBeVisible();
  await page.getByLabel("Código", { exact: true }).fill(code);
  await page.getByLabel("Monto", { exact: true }).fill("12345");
  await page.getByLabel("Impacto", { exact: true }).fill("-0.25");
  await page.getByRole("button", { name: "Crear transacción", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: code });
  try {
    await expect(row).toBeVisible();
    await expect(row).toContainText("12.345");
    await page.screenshot({ path: "test-results/" + testInfo.project.name + "-dashboard.png", fullPage: true, animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await row.getByRole("button", { name: "Editar" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Monto", { exact: true }).fill("500");
    await dialog.getByLabel("Tipo de transacción").selectOption("DEBITO");
    await page.screenshot({ path: "test-results/" + testInfo.project.name + "-edit.png", fullPage: false, animations: "disabled" });
    await dialog.getByRole("button", { name: "Confirmar edición" }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText("DEBITO");
    await expect(row).toContainText("500");
    await page.reload();
    await expect(row).toContainText("500");
    await row.getByRole("button", { name: "Eliminar" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(row.getByRole("button", { name: "Eliminar" })).toBeFocused();
    await row.getByRole("button", { name: "Eliminar" }).click();
    await page.screenshot({ path: "test-results/" + testInfo.project.name + "-delete.png", fullPage: false, animations: "disabled" });
    await page.getByRole("dialog").getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(row).toHaveCount(0);
  } finally {
    const response = await request.get(api);
    for (const item of await response.json()) {
      if (item.codigo === code) await request.delete(api + item.id);
    }
  }
});
