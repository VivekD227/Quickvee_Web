import { test, expect } from "@playwright/test";
import { ItemCoupons } from "../../pageObjects/ItemCoupons";
import { LoginPage } from "../../pageObjects/LoginPage";
import { navigateToLoginPage } from "../../utilities/helper/navigationHelper";
import merchants from "../../api/testData/merchants.json";

// Promotions > Coupons > Item Coupon (Universal and Specific Item coupons).
//
// Runs on the Ash Rum store (login store name "ash") with QV_MS_USER /
// QV_MS_PASS, or on Test Automation with QV_COUPON_STORE=automation. Every
// coupon a run creates is deleted in afterAll.
//
// The Specific Item coupon uses one product that is in no BOGO, Mix N' Match
// or coupon deal (a coupon takes over a product that is already in a deal).
// Override with QV_COUPON_PRODUCT (exact title) and QV_COUPON_PRODUCT_UPC.

const STORE = process.env.QV_COUPON_STORE || "ash";
const ON_AUTOMATION = STORE === merchants.merchantLogin.storename;
const MERCHANT_USER = ON_AUTOMATION ? merchants.merchantLogin.username : process.env.QV_MS_USER;
const MERCHANT_PASS = ON_AUTOMATION ? merchants.merchantLogin.password : process.env.QV_MS_PASS;
const PRODUCT = process.env.QV_COUPON_PRODUCT || "Auto NoTax 1789711211900";
const PRODUCT_UPC = process.env.QV_COUPON_PRODUCT_UPC || "468192725312";

test.describe("Item coupons", () => {
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.skip(!MERCHANT_USER || !MERCHANT_PASS, "Set QV_MS_USER and QV_MS_PASS for the Ash Rum login");

  const stamp = Date.now().toString().slice(-6);
  const code = {
    universal: `QAICU${stamp}`,
    specific: `QAICS${stamp}`,
    refused: `QAICX${stamp}`,
  };
  const created = new Set();
  let context;
  let coupons;
  const today = ItemCoupons.dayFromToday(0);
  const nextWeek = ItemCoupons.dayFromToday(7);

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(120_000);
    coupons = new ItemCoupons(page);
    await navigateToLoginPage(page);
    await new LoginPage(page).login(STORE, MERCHANT_USER, MERCHANT_PASS);
    // The dashboard keeps loading for a while; navigating away at once can hang.
    await page.waitForURL(/\/merchants\/dashboard/, { timeout: 60_000 });
    await page.waitForTimeout(5_000);
  });

  test.afterAll(async () => {
    test.setTimeout(300_000);
    for (const c of [...created, code.refused]) {
      await coupons.deleteIfPresent(c).catch((e) => console.log(`Cleanup coupon ${c}: ${e.message}`));
    }
    await context?.close();
  });

  // ---------------------------------------------------------------------------
  // Form
  // ---------------------------------------------------------------------------

  test("Universal coupon form: percentage only, no products", async () => {
    await coupons.openAddForm("universal");
    await expect(coupons.percentInput).toBeVisible();
    await expect(coupons.amountTypeBtn).toBeHidden();
    await expect(coupons.minQtyInput).toBeVisible();
    await expect(coupons.combineToggleLabel).toBeVisible();
    await expect(coupons.qtyBasedLabel).toBeHidden();
    await expect(coupons.altriaLabel).toBeHidden();
    await expect(coupons.addProductsBtn).toBeHidden();
  });

  test("Specific Item coupon form: amount or percentage and products", async () => {
    await coupons.openAddForm("specific");
    await expect(coupons.amountInput).toBeVisible();
    await expect(coupons.amountTypeBtn).toBeVisible();
    await expect(coupons.percentTypeBtn).toBeVisible();
    await expect(coupons.qtyBasedLabel).toBeVisible();
    await expect(coupons.altriaLabel).toBeVisible();
    await expect(coupons.addProductsBtn).toBeVisible();

    // Quantity based Items moves the minimum quantity onto each product.
    await coupons.qtyBasedToggle.check({ force: true });
    await expect(coupons.minQtyInput).toBeHidden();
    await coupons.qtyBasedToggle.uncheck({ force: true });
    await expect(coupons.minQtyInput).toBeVisible();
  });

  // ---------------------------------------------------------------------------
  // Validation (nothing is saved)
  // ---------------------------------------------------------------------------

  test("Universal coupon needs code, percentage and dates", async () => {
    await coupons.openAddForm("universal");
    await coupons.expectRefused(
      "Coupon name is required",
      "Discount Percentage is required",
      "Start Date is required",
      "End Date is required",
    );
  });

  test("Specific Item coupon needs dates and at least one product", async () => {
    await coupons.openAddForm("specific");
    await coupons.expectRefused("Coupon name is required", "Discount Amount is required");
    await coupons.codeInput.fill(code.refused);
    await coupons.typeMoney(coupons.amountInput, "100");
    await coupons.expectRefused(
      "Start Date is required",
      "End Date is required",
      "Please select at least one variant",
    );
  });

  test("Products can be added only after the discount amount", async () => {
    await coupons.openAddForm("specific");
    await coupons.addProductsBtn.click();
    await expect(coupons.page.getByText("Discount Amount is required").first()).toBeVisible();
    await expect(coupons.picker).toBeHidden();
  });

  test("Discount percentage over 100 is refused", async () => {
    await coupons.openAddForm("universal");
    await coupons.codeInput.fill(code.refused);
    await coupons.typeMoney(coupons.percentInput, "15000");
    await expect(coupons.percentInput).toHaveValue("150.00");
    await coupons.setDates(today, nextWeek);
    // Wording as shown by the app ("is cannot").
    await coupons.expectRefused("Discount Percentage is cannot exceed 100.00%");
  });

  test("Existing coupon code is refused", async () => {
    await coupons.openList();
    const existing = (await coupons.page.locator("body").innerText()).match(/\n([A-Z0-9]+)\s*\nCoupon Type/);
    test.skip(!existing, "No item coupon on the store to copy the code from");
    await coupons.openAddForm("universal");
    await coupons.codeInput.fill(existing[1]);
    await coupons.codeInput.press("Tab");
    await expect(coupons.page.getByText("Coupon name already exist.").first()).toBeVisible();
    await coupons.typeMoney(coupons.percentInput, "1000");
    await coupons.setDates(today, nextWeek);
    await coupons.expectRefused("Coupon name already exist.");
  });

  test("End date before the start date is refused", async () => {
    // The app refuses it but says "End Date is required" although a date is
    // filled in; only the refusal is checked.
    await coupons.openAddForm("universal");
    await coupons.codeInput.fill(code.refused);
    await coupons.typeMoney(coupons.percentInput, "1000");
    await coupons.setDates(ItemCoupons.dayFromToday(5), ItemCoupons.dayFromToday(1));
    await coupons.expectRefused();
  });

  // ---------------------------------------------------------------------------
  // Add, edit, delete
  // ---------------------------------------------------------------------------

  test("Add a Universal coupon", async () => {
    created.add(code.universal);
    await coupons.openAddForm("universal");
    await coupons.codeInput.fill(code.universal);
    await coupons.descriptionInput.fill("Automation universal coupon");
    await coupons.typeMoney(coupons.percentInput, "1000");
    await coupons.setDates(today, nextWeek);
    await coupons.expectAdded(code.universal);
    await expect(coupons.card(code.universal)).toContainText("Universal Coupon");
    await expect(coupons.card(code.universal)).toContainText(`${today} to ${nextWeek}`);
  });

  test("Add a Specific Item coupon with a product minimum quantity", async () => {
    created.add(code.specific);
    await coupons.openAddForm("specific");
    await coupons.codeInput.fill(code.specific);
    await coupons.typeMoney(coupons.amountInput, "100");
    await coupons.setDates(today, nextWeek);
    await coupons.qtyBasedToggle.check({ force: true });
    await coupons.addProduct(PRODUCT_UPC, PRODUCT);
    const chip = coupons.productChip(PRODUCT);
    await expect(chip).toBeVisible();
    await chip.getByPlaceholder("Min Qty").fill("2");
    await coupons.expectAdded(code.specific);
    await expect(coupons.card(code.specific)).toContainText("Specific Item Coupon");
  });

  test("Edit shows the saved values and keeps the code locked", async () => {
    await coupons.openEdit(code.specific);
    await expect(coupons.codeInput).toHaveValue(code.specific);
    await expect(coupons.codeInput).not.toBeEditable();
    await expect(coupons.amountInput).toHaveValue("1.00");
    await expect(coupons.productChip(PRODUCT)).toBeVisible();
    await expect(coupons.productChip(PRODUCT).getByPlaceholder("Min Qty")).toHaveValue("2");
  });

  test("Edit the discount of a Specific Item coupon", async () => {
    await coupons.openEdit(code.specific);
    await coupons.typeMoney(coupons.amountInput, "250");
    await coupons.saveBtn.click();
    await expect(coupons.page).toHaveURL(/\/item-coupons\/?$/, { timeout: 60_000 });
    await coupons.openEdit(code.specific);
    await expect(coupons.amountInput).toHaveValue("2.50");
  });

  test("Cancel delete keeps the coupon, Delete removes it", async () => {
    await coupons.openList();
    await coupons.clickDelete(code.universal);
    await coupons.page.getByRole("button", { name: "Cancel", exact: true }).last().click();
    await expect(coupons.card(code.universal)).toBeVisible();

    await coupons.deleteCoupon(code.universal);
    created.delete(code.universal);
    await coupons.deleteCoupon(code.specific);
    created.delete(code.specific);
  });
});
