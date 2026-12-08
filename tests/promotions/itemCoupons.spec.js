import { test, expect } from "@playwright/test";
import { ItemCoupons } from "../../pageObjects/ItemCoupons";
import { Coupons } from "../../pageObjects/Coupons";
import { Products } from "../../pageObjects/Products";
import { OnlineStore } from "../../pageObjects/OnlineStore";
import { LoginPage } from "../../pageObjects/LoginPage";
import { navigateToLoginPage } from "../../utilities/helper/navigationHelper";
import sessionDataStorage from "../../utilities/helper/sessionDataStorage";
import { getStores } from "../../utilities/apiHelper/getStoresAPI";
import merchants from "../../api/testData/merchants.json";

// Promotions > Coupons > Item Coupon (Universal and Specific Item coupons).
// Item coupons are not offered on the online store, so everything here is in
// the merchant panel.
//
// Runs on the Ash Rum store (login store name "ash") with QV_MS_USER /
// QV_MS_PASS, or on Test Automation with QV_COUPON_STORE=automation. Every
// coupon a run creates is deleted in afterAll.
//
// Specific Item coupons use two products kept in the store for these tests
// ("QA Item Coupon Product A" / "B", override with QV_ITEM_COUPON_PRODUCT_A /
// _B); a run adds them once when they are missing. They must be in no BOGO,
// Mix N' Match or coupon deal.

const STORE = process.env.QV_COUPON_STORE || "ash";
const ON_AUTOMATION = STORE === merchants.merchantLogin.storename;
const MERCHANT_USER = ON_AUTOMATION ? merchants.merchantLogin.username : process.env.QV_MS_USER;
const MERCHANT_PASS = ON_AUTOMATION ? merchants.merchantLogin.password : process.env.QV_MS_PASS;
const PRODUCT = process.env.QV_ITEM_COUPON_PRODUCT_A || "QA Item Coupon Product A";
const PRODUCT_B = process.env.QV_ITEM_COUPON_PRODUCT_B || "QA Item Coupon Product B";
// Product with Size variants S and M, kept in the store the same way.
const VARIANT_PRODUCT = process.env.QV_ITEM_COUPON_VARIANT_PRODUCT || "QA Item Coupon Variant Product";
// Approved customer for the online-store check (skipped without it).
const CUSTOMER_USER = process.env.QV_CUSTOMER_USER;
const CUSTOMER_PASS = process.env.QV_CUSTOMER_PASS;
// Another store of the same login for "Copy coupon to other stores".
const COPY_STORE = process.env.QV_COUPON_COPY_STORE || "Chain Smoker";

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
    test.setTimeout(600_000);
    context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(120_000);
    coupons = new ItemCoupons(page);
    await navigateToLoginPage(page);
    const storesPromise = getStores(page);
    await new LoginPage(page).login(STORE, MERCHANT_USER, MERCHANT_PASS);
    sessionDataStorage.set("storeCount", ((await storesPromise)?.data ?? []).length);
    // The dashboard keeps loading for a while; navigating away at once can hang.
    await page.waitForURL(/\/merchants\/dashboard/, { timeout: 60_000 });
    await page.waitForTimeout(5_000);
    const products = new Products(page);
    for (const name of [PRODUCT, PRODUCT_B]) await products.findOrCreateTaxedProduct({ name });
    await products.findOrCreateVariantProduct({ name: VARIANT_PRODUCT, values: ["S", "M"] });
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
    await coupons.addProduct(PRODUCT, PRODUCT);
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

  // ---------------------------------------------------------------------------
  // More checks. They are last so that, in this serial suite, a failure here
  // does not skip the tests above.
  // ---------------------------------------------------------------------------

  test.describe("more checks", () => {
    const more = {
      sameDay: `QAICD${stamp}`,
      qtyEmpty: `QAICQ${stamp}`,
      multi: `QAICM${stamp}`,
      copy: `QAICC${stamp}`,
      twoA: `QAICA${stamp}`,
      twoB: `QAICB${stamp}`,
      raise: `QAICR${stamp}`,
      pct: `QAICP${stamp}`,
      uniQty: `QAICN${stamp}`,
      qtyEach: `QAICE${stamp}`,
      editProd: `QAICT${stamp}`,
      freed: `QAICF${stamp}`,
      onlineUni: `QAICO${stamp}`,
      onlineSpec: `QAICL${stamp}`,
      variant: `QAICV${stamp}`,
      copySpec: `QAICK${stamp}`,
    };
    const maxDiscountInput = () => coupons.page.getByPlaceholder("Enter Maximum Discount Amount");

    // Adds a Specific Item coupon ($1.00 off) with the given products.
    async function addSpecific(c, titles, { qtyBased = false } = {}) {
      created.add(c);
      await coupons.openAddForm("specific");
      await coupons.codeInput.fill(c);
      await coupons.typeMoney(coupons.amountInput, "100");
      await coupons.setDates(today, nextWeek);
      if (qtyBased) await coupons.qtyBasedToggle.check({ force: true });
      for (const title of titles) await coupons.addProduct(title, title);
    }

    async function removeCoupon(c) {
      await coupons.deleteCoupon(c);
      created.delete(c);
    }
    const duplicateMessage = /Coupon (name|code) already exist/;

    test("Specific Item coupon: percentage shows Maximum Discount and refuses over 100", async () => {
      await coupons.openAddForm("specific");
      await coupons.percentTypeBtn.click();
      await expect(coupons.percentInput).toBeVisible();
      await expect(coupons.page.getByPlaceholder("Enter Maximum Discount Amount")).toBeVisible();
      await expect(coupons.amountInput).toBeHidden();
      await coupons.codeInput.fill(code.refused);
      await coupons.typeMoney(coupons.percentInput, "15000");
      await expect(coupons.percentInput).toHaveValue("150.00");
      await coupons.setDates(today, nextWeek);
      await coupons.expectRefused();
      await expect(coupons.page.getByText(/Discount Percentage is cannot exceed 100/).first()).toBeVisible();
    });

    test("Past start and end dates are refused", async () => {
      await coupons.openAddForm("universal");
      await coupons.codeInput.fill(code.refused);
      await coupons.typeMoney(coupons.percentInput, "1000");
      await coupons.setDates(ItemCoupons.dayFromToday(-3), ItemCoupons.dayFromToday(-1));
      // The app drops a past date and asks for one.
      await coupons.expectRefused("Start Date is required", "End Date is required");
    });

    test("Coupon code takes 15 characters, in capitals, without spaces or symbols", async () => {
      await coupons.openAddForm("universal");
      await coupons.codeInput.fill("");
      await coupons.codeInput.pressSequentially("qa ic-1!abcdefghijklmnopqrst", { delay: 10 });
      await expect(coupons.codeInput).toHaveValue("QAIC1ABCDEFGHIJ");
    });

    test("Minimum Quantity takes digits only", async () => {
      await coupons.openAddForm("universal");
      await coupons.minQtyInput.fill("");
      await coupons.minQtyInput.pressSequentially("a-5x", { delay: 20 });
      await expect(coupons.minQtyInput).toHaveValue("5");
    });

    test("Coupon with the same start and end date is added", async () => {
      created.add(more.sameDay);
      await coupons.openAddForm("universal");
      await coupons.codeInput.fill(more.sameDay);
      await coupons.typeMoney(coupons.percentInput, "1000");
      await coupons.setDates(today, today);
      await coupons.expectAdded(more.sameDay);
      await expect(coupons.card(more.sameDay)).toContainText("Universal Coupon");
      await expect(coupons.card(more.sameDay)).toContainText(`${today} to ${today}`);
    });

    test("Code of an existing item coupon is refused", async () => {
      await coupons.openAddForm("universal");
      await coupons.codeInput.fill(more.sameDay);
      await coupons.codeInput.press("Tab");
      await expect(coupons.page.getByText(duplicateMessage).first()).toBeVisible();
      await coupons.typeMoney(coupons.percentInput, "1000");
      await coupons.setDates(today, nextWeek);
      await coupons.expectRefused();
    });

    test("Order coupon cannot use the code of an item coupon", async () => {
      // Codes are unique across order and item coupons.
      const orderCoupons = new Coupons(coupons.page);
      await orderCoupons.openOrderCouponsPage();
      await orderCoupons.openAddOrderCouponForm();
      await orderCoupons.verifyDuplicateCouponNameNotAllowed(more.sameDay);
    });

    test("Universal coupon percentage can be edited", async () => {
      await coupons.openEdit(more.sameDay);
      await expect(coupons.percentInput).toHaveValue("10.00", { timeout: 30_000 });
      await coupons.typeMoney(coupons.percentInput, "2000");
      await coupons.saveBtn.click();
      await expect(coupons.page).toHaveURL(/\/item-coupons\/?$/, { timeout: 60_000 });
      await coupons.openEdit(more.sameDay);
      await expect(coupons.percentInput).toHaveValue("20.00", { timeout: 30_000 });
    });

    test("Quantity based Items with no product Min Qty is added (Min Qty is optional)", async () => {
      created.add(more.qtyEmpty);
      await coupons.openAddForm("specific");
      await coupons.codeInput.fill(more.qtyEmpty);
      await coupons.typeMoney(coupons.amountInput, "100");
      await coupons.setDates(today, nextWeek);
      await coupons.qtyBasedToggle.check({ force: true });
      await coupons.addProduct(PRODUCT_B, PRODUCT_B);
      await expect(coupons.productChip(PRODUCT_B).getByPlaceholder("Min Qty")).toHaveValue("");
      await coupons.expectAdded(more.qtyEmpty);
      // Frees the product for the next tests.
      await coupons.deleteCoupon(more.qtyEmpty);
      created.delete(more.qtyEmpty);
    });

    test("Two products can be added and one removed; toggles are saved", async () => {
      created.add(more.multi);
      await coupons.openAddForm("specific");
      await coupons.codeInput.fill(more.multi);
      await coupons.typeMoney(coupons.amountInput, "100");
      await coupons.setDates(today, nextWeek);
      await coupons.addProduct(PRODUCT, PRODUCT);
      await coupons.addProduct(PRODUCT_B, PRODUCT_B);
      await expect(coupons.productTag(PRODUCT)).toBeVisible();
      await expect(coupons.productTag(PRODUCT_B)).toBeVisible();
      await coupons.removeProduct(PRODUCT_B);
      await expect(coupons.productTag(PRODUCT)).toBeVisible();

      // Toggle order on the Specific Item form: Combine, Quantity based, Altria.
      await coupons.page.getByRole("checkbox").nth(0).check({ force: true });
      await coupons.page.getByRole("checkbox").nth(2).check({ force: true });
      await coupons.expectAdded(more.multi);
      await expect(coupons.card(more.multi)).toContainText("Specific Item Coupon");
      await expect(coupons.card(more.multi)).toContainText(`${today} to ${nextWeek}`);

      await coupons.openEdit(more.multi);
      await expect(coupons.amountInput).toHaveValue("1.00", { timeout: 30_000 });
      await expect(coupons.productTag(PRODUCT)).toBeVisible();
      await expect(coupons.page.getByText(PRODUCT_B, { exact: true })).toHaveCount(0);
      await expect(coupons.page.getByRole("checkbox").nth(0), "Combine with other Discounts").toBeChecked();
      await expect(coupons.page.getByRole("checkbox").nth(1), "Quantity based Items").not.toBeChecked();
      await expect(coupons.page.getByRole("checkbox").nth(2), "Altria Funded Discount").toBeChecked();
    });

    test("Cancel on Edit keeps the saved values", async () => {
      await coupons.openEdit(more.multi);
      await expect(coupons.amountInput).toHaveValue("1.00", { timeout: 30_000 });
      await coupons.typeMoney(coupons.amountInput, "300");
      await coupons.page.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(coupons.page).toHaveURL(/\/item-coupons\/?$/, { timeout: 60_000 });
      await coupons.openEdit(more.multi);
      await expect(coupons.amountInput).toHaveValue("1.00", { timeout: 30_000 });
    });

    test("Edit refuses an empty end date", async () => {
      await coupons.openEdit(more.multi);
      await expect(coupons.endDateInput).not.toHaveValue("", { timeout: 30_000 });
      await coupons.endDateInput.fill("");
      await coupons.endDateInput.press("Tab");
      await coupons.saveBtn.click();
      await expect(coupons.page.getByText("Start date and end date are required").first()).toBeVisible();
      await expect(coupons.page).toHaveURL(/\/edit-item-coupons\/\d+/);
      await coupons.page.getByRole("button", { name: "Ok", exact: true }).click();
      await coupons.deleteCoupon(more.multi);
      created.delete(more.multi);
    });

    test("A product can be in two item coupons", async () => {
      // Allowed, although the form says a product in another deal "will be
      // moved to the current deal automatically".
      created.add(more.twoA);
      created.add(more.twoB);
      for (const [c, inDeal] of [
        [more.twoA, false],
        [more.twoB, true],
      ]) {
        await coupons.openAddForm("specific");
        await coupons.codeInput.fill(c);
        await coupons.typeMoney(coupons.amountInput, "100");
        await coupons.setDates(today, nextWeek);
        await coupons.addProduct(PRODUCT, PRODUCT, { inDeal });
        await coupons.expectAdded(c);
      }
      for (const c of [more.twoA, more.twoB]) {
        await coupons.openEdit(c);
        await expect(coupons.productTag(PRODUCT), `${PRODUCT} on ${c}`).toBeVisible({ timeout: 30_000 });
      }
      for (const c of [more.twoA, more.twoB]) {
        await coupons.deleteCoupon(c);
        created.delete(c);
      }
    });

    test("Picker lists only products priced above the discount amount", async () => {
      await coupons.openAddForm("specific");
      // $1.00 off: the $20.00 product is listed.
      await coupons.typeMoney(coupons.amountInput, "100");
      const cheap = await coupons.pickerShows(PRODUCT, PRODUCT);
      expect(cheap.row, `${PRODUCT} returned for a $1.00 discount`).toBeTruthy();
      expect(cheap.shown, `${PRODUCT} listed for a $1.00 discount`).toBe(true);
      // $25.00 off: it is not.
      await coupons.typeMoney(coupons.amountInput, "2500");
      const dear = await coupons.pickerShows(PRODUCT, PRODUCT);
      expect(dear.row, `${PRODUCT} returned for a $25.00 discount`).toBeUndefined();
      expect(dear.shown, `${PRODUCT} listed for a $25.00 discount`).toBe(false);
    });

    test("Raising the discount above a selected product's price removes the product", async () => {
      test.fail(true, "Bug: the product stays on the coupon after the discount is raised above its price");
      created.add(more.raise);
      await coupons.openAddForm("specific");
      await coupons.codeInput.fill(more.raise);
      await coupons.typeMoney(coupons.amountInput, "100");
      await coupons.setDates(today, nextWeek);
      await coupons.addProduct(PRODUCT, PRODUCT);
      await coupons.expectAdded(more.raise);

      // $25.00 off the $20.00 product.
      try {
        await coupons.openEdit(more.raise);
        await expect(coupons.amountInput).toHaveValue("1.00", { timeout: 30_000 });
        await coupons.typeMoney(coupons.amountInput, "2500");
        await coupons.saveBtn.click();
        await expect(coupons.page).toHaveURL(/\/item-coupons\/?$/, { timeout: 60_000 });
        await coupons.openEdit(more.raise);
        await expect(coupons.amountInput).toHaveValue("25.00", { timeout: 30_000 });
        await expect(coupons.page.getByText(PRODUCT, { exact: true }), `${PRODUCT} still on the coupon`).toHaveCount(0);
      } finally {
        // Frees the product for the next tests even when the check fails.
        await coupons.deleteIfPresent(more.raise);
        created.delete(more.raise);
      }
    });

    test("Specific Item percentage coupon with a Maximum Discount is saved", async () => {
      created.add(more.pct);
      await coupons.openAddForm("specific");
      await coupons.codeInput.fill(more.pct);
      await coupons.percentTypeBtn.click();
      await coupons.typeMoney(coupons.percentInput, "1000");
      await coupons.typeMoney(maxDiscountInput(), "300");
      await coupons.setDates(today, nextWeek);
      await coupons.addProduct(PRODUCT, PRODUCT);
      await coupons.expectAdded(more.pct);

      await coupons.openEdit(more.pct);
      await expect(coupons.percentInput).toHaveValue("10.00", { timeout: 30_000 });
      await expect(maxDiscountInput()).toHaveValue("3.00");
      await expect(coupons.amountInput).toBeHidden();
      await expect(coupons.productTag(PRODUCT)).toBeVisible();
      await removeCoupon(more.pct);
    });

    test("Universal coupon Minimum Quantity is saved", async () => {
      created.add(more.uniQty);
      await coupons.openAddForm("universal");
      await coupons.codeInput.fill(more.uniQty);
      await coupons.typeMoney(coupons.percentInput, "1000");
      await coupons.minQtyInput.fill("3");
      await coupons.setDates(today, nextWeek);
      await coupons.expectAdded(more.uniQty);

      await coupons.openEdit(more.uniQty);
      await expect(coupons.percentInput).toHaveValue("10.00", { timeout: 30_000 });
      await expect(coupons.minQtyInput).toHaveValue("3");
      await removeCoupon(more.uniQty);
    });

    test("Quantity based Items: each product keeps its own Min Qty", async () => {
      await addSpecific(more.qtyEach, [PRODUCT, PRODUCT_B], { qtyBased: true });
      await coupons.productChip(PRODUCT).getByPlaceholder("Min Qty").fill("2");
      await coupons.productChip(PRODUCT_B).getByPlaceholder("Min Qty").fill("4");
      await coupons.expectAdded(more.qtyEach);

      await coupons.openEdit(more.qtyEach);
      await expect(coupons.productChip(PRODUCT).getByPlaceholder("Min Qty")).toHaveValue("2", { timeout: 30_000 });
      await expect(coupons.productChip(PRODUCT_B).getByPlaceholder("Min Qty")).toHaveValue("4");
      await removeCoupon(more.qtyEach);
    });

    test("Products can be added and removed on Edit", async () => {
      await addSpecific(more.editProd, [PRODUCT]);
      await coupons.expectAdded(more.editProd);

      await coupons.openEdit(more.editProd);
      await expect(coupons.productTag(PRODUCT)).toBeVisible({ timeout: 30_000 });
      await coupons.addProduct(PRODUCT_B, PRODUCT_B);
      await coupons.removeProduct(PRODUCT);
      await coupons.saveBtn.click();
      await expect(coupons.page).toHaveURL(/\/item-coupons\/?$/, { timeout: 60_000 });

      await coupons.openEdit(more.editProd);
      await expect(coupons.productTag(PRODUCT_B)).toBeVisible({ timeout: 30_000 });
      await expect(coupons.page.getByText(PRODUCT, { exact: true })).toHaveCount(0);
      await removeCoupon(more.editProd);
    });

    test("Deleting a coupon frees its product", async () => {
      await addSpecific(more.freed, [PRODUCT]);
      await coupons.expectAdded(more.freed);
      const inDeal = async () => {
        await coupons.openAddForm("specific");
        await coupons.typeMoney(coupons.amountInput, "100");
        return (await coupons.pickerShows(PRODUCT, PRODUCT)).row?.is_in_deal;
      };
      expect(await inDeal(), `${PRODUCT} in a deal while ${more.freed} exists`).toBe("1");
      await removeCoupon(more.freed);
      expect(await inDeal(), `${PRODUCT} after ${more.freed} is deleted`).toBe("0");
    });

    test("One variant of a product can be put on a coupon", async () => {
      created.add(more.variant);
      await coupons.openAddForm("specific");
      await coupons.codeInput.fill(more.variant);
      await coupons.typeMoney(coupons.amountInput, "100");
      await coupons.setDates(today, nextWeek);
      await coupons.addVariant(VARIANT_PRODUCT, VARIANT_PRODUCT, "S");
      const tag = new RegExp(`^${VARIANT_PRODUCT}\\s*~\\s*S$`);
      await expect(coupons.page.getByText(tag)).toBeVisible();
      await expect(coupons.page.getByText(new RegExp(`${VARIANT_PRODUCT}\\s*~\\s*M`))).toHaveCount(0);
      await coupons.expectAdded(more.variant);

      await coupons.openEdit(more.variant);
      await expect(coupons.page.getByText(tag)).toBeVisible({ timeout: 30_000 });
      await expect(coupons.page.getByText(new RegExp(`${VARIANT_PRODUCT}\\s*~\\s*M`))).toHaveCount(0);
      await removeCoupon(more.variant);
    });

    test("Specific Item coupon copied to another store keeps its product", async () => {
      test.skip(
        Number(sessionDataStorage.get("storeCount") ?? 0) <= 1,
        "Copy to other stores needs a login with more than one store",
      );
      test.setTimeout(400_000);
      await addSpecific(more.copySpec, [PRODUCT]);
      await coupons.page.getByPlaceholder(/Search Stores/i).click();
      await coupons.page.getByText(COPY_STORE, { exact: true }).last().click();
      await coupons.page.keyboard.press("Escape");
      const body = await coupons.submitAdd();
      expect(body?.status, JSON.stringify(body)).toBe(true);
      expect(body.copy_queued).toBe(true);

      // The copy brings the product along (added to that store when missing).
      const header = new Coupons(coupons.page);
      const home = await header.currentStore();
      await header.switchStore(COPY_STORE);
      try {
        await expect
          .poll(async () => (await coupons.listCoupons()).some((c) => c.name === more.copySpec), {
            timeout: 120_000,
            intervals: [5_000, 10_000, 20_000],
            message: `${more.copySpec} copied to ${COPY_STORE}`,
          })
          .toBe(true);
        await coupons.openEdit(more.copySpec);
        await expect(coupons.productTag(PRODUCT), `${PRODUCT} on the copy`).toBeVisible({ timeout: 30_000 });
        await coupons.deleteIfPresent(more.copySpec);
      } finally {
        await header.switchStore(home);
      }
      await removeCoupon(more.copySpec);
    });

    test("Item coupons are not shown or accepted on the online store", async ({ browser }) => {
      test.skip(!CUSTOMER_USER || !CUSTOMER_PASS, "Set QV_CUSTOMER_USER and QV_CUSTOMER_PASS");
      test.setTimeout(400_000);
      created.add(more.onlineUni);
      await coupons.openAddForm("universal");
      await coupons.codeInput.fill(more.onlineUni);
      await coupons.typeMoney(coupons.percentInput, "1000");
      await coupons.setDates(today, nextWeek);
      await coupons.expectAdded(more.onlineUni);
      await addSpecific(more.onlineSpec, [PRODUCT]);
      await coupons.expectAdded(more.onlineSpec);

      const storeLink = await coupons.page.getByRole("link", { name: /View online store/i }).first().getAttribute("href");
      const merchantId = storeLink.match(/\/merchant\/([^/?]+)/)[1];
      const { productId, categoryId } = await new Products(coupons.page).findOrCreateTaxedProduct({ name: PRODUCT });
      const shopContext = await browser.newContext();
      try {
        const shopPage = await shopContext.newPage();
        shopPage.setDefaultNavigationTimeout(120_000);
        const shop = new OnlineStore(shopPage, merchantId);
        await shop.login(CUSTOMER_USER, CUSTOMER_PASS);

        // Not in the store's Coupons popup.
        const listed = await shop.listedCouponCodes();
        for (const c of [more.onlineUni, more.onlineSpec]) {
          expect(listed.api, `${c} in the coupon list`).not.toContain(c);
          expect(listed.popupText, `${c} in the Coupons popup`).not.toContain(c);
        }

        // Typed by hand on the payment page, with the coupon's product in the cart.
        await shop.clearCart();
        await shop.addProductQuantity(productId, categoryId, 1);
        await shop.goToPayment();
        for (const c of [more.onlineUni, more.onlineSpec]) {
          const result = await shop.applyCoupon(c);
          expect(Number(result.body.status), `${c} check_coupon status`).toBe(400);
          expect(result.note).toContain("Coupon Not Found.");
          expect(result.discount).toBe("");
          await shop.removeCoupon();
        }
        await shop.clearCart();
      } finally {
        await shopContext.close();
      }
      await removeCoupon(more.onlineUni);
      await removeCoupon(more.onlineSpec);
    });

    test("Coupon copied to another store appears there", async () => {
      test.skip(
        Number(sessionDataStorage.get("storeCount") ?? 0) <= 1,
        "Copy to other stores needs a login with more than one store",
      );
      test.setTimeout(400_000);
      created.add(more.copy);
      await coupons.openAddForm("universal");
      await coupons.codeInput.fill(more.copy);
      await coupons.typeMoney(coupons.percentInput, "1000");
      await coupons.setDates(today, nextWeek);
      await coupons.page.getByPlaceholder(/Search Stores/i).click();
      await coupons.page.getByText(COPY_STORE, { exact: true }).last().click();
      await coupons.page.keyboard.press("Escape");
      const body = await coupons.submitAdd();
      expect(body?.status, JSON.stringify(body)).toBe(true);
      expect(body.copy_queued).toBe(true);

      // The store switcher in the header is the same on every page.
      const header = new Coupons(coupons.page);
      const home = await header.currentStore();
      await header.switchStore(COPY_STORE);
      try {
        await expect
          .poll(async () => (await coupons.listCoupons()).some((c) => c.name === more.copy), {
            timeout: 120_000,
            intervals: [5_000, 10_000, 20_000],
            message: `${more.copy} copied to ${COPY_STORE}`,
          })
          .toBe(true);
        await coupons.deleteIfPresent(more.copy);
      } finally {
        await header.switchStore(home);
      }
    });
  });
});
