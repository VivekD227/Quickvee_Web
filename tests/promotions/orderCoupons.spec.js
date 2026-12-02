import { test, expect } from "@playwright/test";
import { Coupons } from "../../pageObjects/Coupons";
import { OnlineStore } from "../../pageObjects/OnlineStore";
import { LoginPage } from "../../pageObjects/LoginPage";
import { navigateToLoginPage } from "../../utilities/helper/navigationHelper";
import { getStores } from "../../utilities/apiHelper/getStoresAPI";
import sessionDataStorage from "../../utilities/helper/sessionDataStorage";
import merchants from "../../api/testData/merchants.json";

// Promotions > Coupons > Order Coupon in the merchant panel.
//
// Runs on the Ash Rum store (login store name "ash") with QV_MS_USER /
// QV_MS_PASS, or on Test Automation (merchants.json) with
// QV_COUPON_STORE=automation. Every coupon a run creates is deleted in
// afterAll.
//
// The checkout tests apply coupons on the online store's payment page as an
// approved customer (QV_CUSTOMER_USER / QV_CUSTOMER_PASS, with ID on file) and
// never place an order. They use one $20 product in no other deal
// (QV_COUPON_PRODUCT_ID / QV_COUPON_CATEGORY_ID, default Auto NoTax on Ash Rum).

const STORE = process.env.QV_COUPON_STORE || "ash";
const ON_AUTOMATION = STORE === merchants.merchantLogin.storename;
const MERCHANT_USER = ON_AUTOMATION ? merchants.merchantLogin.username : process.env.QV_MS_USER;
const MERCHANT_PASS = ON_AUTOMATION ? merchants.merchantLogin.password : process.env.QV_MS_PASS;
const CUSTOMER_USER = process.env.QV_CUSTOMER_USER;
const CUSTOMER_PASS = process.env.QV_CUSTOMER_PASS;
const PRODUCT_ID = process.env.QV_COUPON_PRODUCT_ID || "14407773";
const CATEGORY_ID = process.env.QV_COUPON_CATEGORY_ID || "102995";
const PRODUCT_PRICE = 20;
// Another store of the same login for "Copy coupon to other stores".
const COPY_STORE = process.env.QV_COUPON_COPY_STORE || "Chain Smoker";

test.describe("Coupons Module", () => {
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.skip(!MERCHANT_USER || !MERCHANT_PASS, "Set QV_MS_USER and QV_MS_PASS for the Ash Rum login");

  let context;
  let page;
  let amountCode;
  let percentCode;
  let coupons;
  let shopContext;
  let shop;
  let merchantId;
  const created = new Set();
  const stamp = Date.now().toString().slice(-5);
  // Coupons for the checkout tests (created in "Add coupons used at checkout").
  const checkout = {
    minOrder: { code: `QAOCMIN${stamp}`, minOrder: "50.00", discount: "1.00" },
    maxDiscount: {
      code: `QAOCMAX${stamp}`,
      minOrder: "1.00",
      discount: "50.00",
      discountType: "percentage",
      maxDiscount: "3.00",
    },
    minQty: { code: `QAOCQTY${stamp}`, minOrder: "5.00", discount: "1.00", minQty: 3 },
    listed: { code: `QAOCLST${stamp}`, minOrder: "5.00", discount: "1.00", listOnline: true },
    full: { code: `QAOC100${stamp}`, minOrder: "1.00", discount: "100.00", discountType: "percentage" },
    endsToday: { code: `QAOCDAY${stamp}`, minOrder: "5.00", discount: "1.00", sameDates: true },
    edited: { code: `QAOCEDT${stamp}`, minOrder: "5.00", discount: "1.00" },
    deleted: { code: `QAOCDEL${stamp}`, minOrder: "5.00", discount: "1.00" },
    limited: { code: `QAOCRDM${stamp}`, minOrder: "5.00", discount: "1.00", redemptionLimit: 1 },
  };

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(120_000);
    coupons = new Coupons(page);

    await navigateToLoginPage(page);
    const storesPromise = getStores(page);
    await new LoginPage(page).login(STORE, MERCHANT_USER, MERCHANT_PASS);
    const storeResponse = await storesPromise;
    sessionDataStorage.set("storeCount", (storeResponse?.data ?? []).length);
    // The dashboard keeps loading for a while; navigating away at once can hang.
    await page.waitForURL(/\/merchants\/dashboard/, { timeout: 60_000 });
    await page.waitForTimeout(5_000);
    const storeLink = await page.getByRole("link", { name: "View Online Store" }).getAttribute("href");
    merchantId = storeLink.match(/\/merchant\/([^/?]+)/)[1];
    await coupons.openOrderCouponsPage();
  });

  test.afterAll(async () => {
    test.setTimeout(400_000);
    if (shop) await shop.clearCart().catch((e) => console.log(`Cleanup cart: ${e.message}`));
    for (const code of created) {
      await coupons
        .deleteIfPresent(code)
        .catch((e) => console.log(`Cleanup coupon ${code}: ${e.message}`));
    }
    await shopContext?.close();
    await context?.close();
  });

  // Payment page with the product in the cart (quantity 1 or 3).
  async function openCheckout(browser, quantity) {
    if (!shop) {
      shopContext = await browser.newContext();
      const shopPage = await shopContext.newPage();
      shopPage.setDefaultNavigationTimeout(120_000);
      shop = new OnlineStore(shopPage, merchantId);
      await shop.login(CUSTOMER_USER, CUSTOMER_PASS);
    }
    await shop.clearCart();
    await shop.addProductQuantity(PRODUCT_ID, CATEGORY_ID, quantity);
    await shop.goToPayment();
  }

  test("Verify Coupons page UI elements are displayed", async () => {
    await coupons.verifyCouponsPageUI();
  });

  test("Switch Order Coupon and Item Coupon tabs", async () => {
    await coupons.openItemCouponTab();
    await coupons.openOrderCouponTab();
  });

  test("Verify Add Order Coupon form UI", async () => {
    await coupons.openAddOrderCouponForm();
    await coupons.verifyAddOrderCouponFormUI();
  });

  test("Empty Add shows required field errors", async () => {
    await coupons.submitEmptyAddForm();
    await coupons.cancelAddForm();
  });

  test("Discount amount 0.00 is required", async () => {
    await coupons.openAddOrderCouponForm();
    await coupons.verifyDiscountAmountRequired();
    await coupons.cancelAddForm();
  });

  test("Min order must be greater than discount amount", async () => {
    await coupons.openAddOrderCouponForm();
    await coupons.verifyMinOrderGreaterThanDiscount();
    await coupons.cancelAddForm();
  });

  test("End date before the start date is refused", async () => {
    // The app refuses it but says "End Date is required" although a date is
    // filled in.
    await coupons.openOrderCouponsPage();
    await coupons.openAddOrderCouponForm();
    await coupons.fillOrderCouponForm({
      code: coupons.generateUniqueCouponCode(),
      startDate: coupons.dayFromToday(5),
      endDate: coupons.dayFromToday(1),
    });
    await coupons.expectAddRefused("End Date is required");
    await coupons.cancelAddForm();
  });

  test("Past start and end dates are refused", async () => {
    await coupons.openAddOrderCouponForm();
    await coupons.fillOrderCouponForm({
      code: coupons.generateUniqueCouponCode(),
      startDate: coupons.dayFromToday(-3),
      endDate: coupons.dayFromToday(-1),
    });
    // Seen with either wording: "... cannot be before the current date" or
    // "... is required" (the date picker drops a past date).
    await coupons.expectAddRefused(
      /^Start Date (cannot be before the current date|is required)$/,
      /^End Date (cannot be before the current date|is required)$/,
    );
    await coupons.cancelAddForm();
  });

  test("Discount percentage over 100 is refused", async () => {
    await coupons.openAddOrderCouponForm();
    await coupons.fillOrderCouponForm({
      code: coupons.generateUniqueCouponCode(),
      minOrder: "500.00",
      discount: "150.00",
      discountType: "percentage",
    });
    await expect(coupons.discountPercentInput).toHaveValue("150.00");
    await coupons.expectAddRefused();
    await expect(coupons.page.getByText(/cannot exceed 100/).first()).toBeVisible();
    await coupons.cancelAddForm();
  });

  test("Adding a new amount order coupon", async () => {
    amountCode = coupons.generateUniqueCouponCode();
    created.add(amountCode);
    await coupons.openAddOrderCouponForm();
    await coupons.addOrderCoupon(amountCode);
  });

  test("Adding a new percentage order coupon", async () => {
    percentCode = coupons.generateUniqueCouponCode();
    created.add(percentCode);
    await coupons.openAddOrderCouponForm();
    await coupons.addPercentOrderCoupon(percentCode);
  });

  test("List Online coupon cannot be created with duplicate name", async () => {
    const code = coupons.generateUniqueCouponCode();
    created.add(code);
    await coupons.openAddOrderCouponForm();
    await coupons.addOrderCouponWithListOnline(code);
    await coupons.openAddOrderCouponForm();
    await coupons.verifyDuplicateCouponNameNotAllowed(code);
  });

  test("Same start and end date coupon adds without Expire Date on list", async () => {
    const code = coupons.generateUniqueCouponCode();
    created.add(code);
    await coupons.openAddOrderCouponForm();
    await coupons.addOrderCouponWithSameDates(code);
  });

  test("Add a coupon with a minimum quantity", async () => {
    const c = checkout.minQty;
    created.add(c.code);
    await coupons.openAddOrderCouponForm();
    await coupons.submitNewCoupon(c.code, c);
    const card = coupons.page
      .locator("div")
      .filter({ has: coupons.page.getByText(c.code, { exact: true }) })
      .filter({ hasText: "Minimum Quantity" })
      .last();
    await expect(card).toContainText(/Minimum Quantity\s*3/);
  });

  test("100% coupon cannot be listed online", async () => {
    const c = checkout.full;
    created.add(c.code);
    await coupons.openAddOrderCouponForm();
    await coupons.listOnlineCheckbox.check({ force: true });
    await expect(coupons.listOnlineCheckbox).toBeChecked();

    // Setting 100% takes List Online off, and it cannot be ticked again.
    await coupons.percentageTypeBtn.click();
    await coupons.discountPercentInput.fill("100.00");
    await coupons.discountPercentInput.press("Tab");
    await expect(coupons.listOnlineCheckbox).not.toBeChecked();
    await coupons.listOnlineCheckbox.click({ force: true });
    await expect(coupons.listOnlineCheckbox).not.toBeChecked();

    const request = coupons.page.waitForRequest(
      (req) => req.method() === "POST" && req.url().includes("add_coupon"),
    );
    await coupons.submitNewCoupon(c.code, c);
    expect((await request).postData()).toMatch(/name="list_online"\s+0/);
  });

  test("Copy to other stores lists only active stores", async () => {
    test.skip(
      Number(sessionDataStorage.get("storeCount") ?? 0) <= 1,
      "Copy to other stores needs a login with more than one store",
    );
    // Known bug: inactive stores (Fun Rocker, token rockstar on Ash Rum) are listed too.
    test.fail(true, "Bug: inactive stores show in Copy coupon to other stores");
    const active = await coupons.switcherStores();
    const current = await coupons.currentStore();
    await coupons.openOrderCouponsPage();
    await coupons.openAddOrderCouponForm();
    let rest = await coupons.copyStoresText();
    for (const name of active.filter((n) => n !== current)) {
      expect(rest, `${name} in copy list`).toContain(name);
      rest = rest.split(name).join(" ");
    }
    expect(rest.trim(), "stores in copy list that are not active").toBe("");
    await coupons.cancelAddForm();
  });

  test("Coupon copied to another store appears there", async () => {
    test.skip(
      Number(sessionDataStorage.get("storeCount") ?? 0) <= 1,
      "Copy to other stores needs a login with more than one store",
    );
    test.setTimeout(400_000);
    const code = `QAOCCPY${stamp}`;
    created.add(code);
    await coupons.openOrderCouponsPage();
    await coupons.openAddOrderCouponForm();
    const response = coupons.page.waitForResponse(
      (res) => res.request().method() === "POST" && res.url().includes("add_coupon"),
    );
    await coupons.submitNewCoupon(code, { minOrder: "5.00", discount: "1.00", copyTo: COPY_STORE });
    expect((await response.then((r) => r.json())).copy_queued).toBe(true);
    const original = await coupons.findCouponInList(code);

    const home = await coupons.currentStore();
    await coupons.switchStore(COPY_STORE);
    try {
      // The copy is queued; give it a little time.
      let copy = null;
      await expect
        .poll(async () => (copy = await coupons.findCouponInList(code)), {
          timeout: 120_000,
          intervals: [5_000, 10_000, 20_000],
          message: `${code} copied to ${COPY_STORE}`,
        })
        .not.toBeNull();
      expect(copy.m_id).not.toBe(original.m_id);
      for (const field of ["discount", "min_amount", "flag", "date_valid", "date_expire"]) {
        expect(copy[field], field).toBe(original[field]);
      }
      await coupons.deleteIfPresent(code);
      expect(await coupons.findCouponInList(code)).toBeNull();
    } finally {
      await coupons.switchStore(home);
    }
    await coupons.openOrderCouponsPage();
  });

  test("Edit amount coupon; code is not editable", async () => {
    await coupons.editAmountCoupon(amountCode, {
      description: "Edited amount coupon",
      discount: "2.00",
    });
  });

  test("Edit percentage coupon; code is not editable", async () => {
    await coupons.editPercentCoupon(percentCode, {
      description: "Edited percent coupon",
      discount: "25.00",
      maxDiscount: "8.00",
    });
  });

  test("Cancel delete keeps the amount coupon", async () => {
    await coupons.cancelDeleteCoupon(amountCode);
  });

  test("Delete amount coupon with confirmation", async () => {
    await coupons.deleteOrderCoupon(amountCode);
    created.delete(amountCode);
  });

  test("Delete percentage coupon with confirmation", async () => {
    await coupons.deleteOrderCoupon(percentCode);
    created.delete(percentCode);
  });

  // ---------------------------------------------------------------------------
  // Online store checkout (coupons are applied, no order is placed)
  // ---------------------------------------------------------------------------

  test.describe("at checkout", () => {
    test.skip(!CUSTOMER_USER || !CUSTOMER_PASS, "Set QV_CUSTOMER_USER and QV_CUSTOMER_PASS");

    test("Add coupons used at checkout", async () => {
      checkout.notStarted = {
        code: `QAOCFUT${stamp}`,
        minOrder: "5.00",
        discount: "1.00",
        startDate: coupons.dayFromToday(2),
        endDate: coupons.dayFromToday(9),
      };
      for (const c of [
        checkout.minOrder,
        checkout.maxDiscount,
        checkout.listed,
        checkout.notStarted,
        checkout.endsToday,
        checkout.edited,
        checkout.deleted,
        checkout.limited,
      ]) {
        created.add(c.code);
        await coupons.openOrderCouponsPage();
        await coupons.openAddOrderCouponForm();
        await coupons.submitNewCoupon(c.code, c);
      }
    });

    test("List Online coupon is shown in the store's Coupons popup, others are not", async ({ browser }) => {
      await openCheckout(browser, 1);
      const listed = await shop.listedCouponCodes();
      expect(listed.api).toContain(checkout.listed.code);
      expect(listed.popupText).toContain(checkout.listed.code);
      expect(listed.api).not.toContain(checkout.minQty.code);
      expect(listed.popupText).not.toContain(checkout.minQty.code);
      expect(listed.api).not.toContain(checkout.full.code);
      expect(listed.popupText).not.toContain(checkout.full.code);
    });

    test("100% coupon is not listed but applies by its code", async ({ browser }) => {
      await openCheckout(browser, 1);
      const result = await shop.applyCoupon(checkout.full.code);
      expect(result.body.status).toBe(200);
      expect(result.discount).toBe(PRODUCT_PRICE.toFixed(2));
      await shop.removeCoupon();
    });

    test("Only one coupon can be applied to an order", async () => {
      const first = await shop.applyCoupon(checkout.listed.code);
      expect(first.discount).toBe("1.00");
      // The box shows the applied code and the Apply button goes away.
      await expect(shop.page.getByPlaceholder("Enter Coupon Code")).toHaveValue(
        new RegExp(`${checkout.listed.code}.*Applied`),
      );
      await expect(shop.page.getByRole("button", { name: /apply/i })).toHaveCount(0);
      await expect(shop.page.getByText(/Coupon Discount/)).toHaveCount(1);

      // Another coupon only after removing the first one.
      await shop.removeCoupon();
      const second = await shop.applyCoupon(checkout.maxDiscount.code);
      expect(second.discount).toBe("3.00");
      await expect(shop.page.getByText(/Coupon Discount/)).toHaveCount(1);
      await shop.removeCoupon();
    });

    test("Minimum order amount not met: no discount", async ({ browser }) => {
      await openCheckout(browser, 1);
      const result = await shop.applyCoupon(checkout.minOrder.code);
      expect(result.note).toContain("Minimum order amount should be $50.00");
      expect(result.discount).toBe("");
      await shop.removeCoupon();
    });

    test("Percentage discount is capped at the maximum discount", async () => {
      // 50% of $20 is $10, capped at $3.
      const result = await shop.applyCoupon(checkout.maxDiscount.code);
      expect(result.body.status).toBe(200);
      expect(result.discount).toBe("3.00");
      await shop.removeCoupon();
    });

    test("Coupon that has not started yet is refused", async () => {
      // The customer is told "Coupon is expired." although it starts later.
      const result = await shop.applyCoupon(checkout.notStarted.code);
      expect(Number(result.body.status)).toBe(400);
      expect(result.discount).toBe("");
      expect(result.note).toContain(result.body.message);
      await shop.removeCoupon();
    });

    test("Minimum quantity: refused below it, applied at it", async ({ browser }) => {
      const below = await shop.applyCoupon(checkout.minQty.code);
      expect(below.note).toContain(`${checkout.minQty.code} needs 3 items. Add 2 more to use it.`);
      expect(below.discount).toBe("");
      await shop.removeCoupon();

      await openCheckout(browser, 3);
      const at = await shop.applyCoupon(checkout.minQty.code);
      expect(at.discount).toBe("1.00");
      await expect(shop.page.getByText(`$${(PRODUCT_PRICE * 3).toFixed(2)}`).first()).toBeVisible();
      await shop.removeCoupon();
    });

    test("Coupon ending today applies today", async ({ browser }) => {
      await openCheckout(browser, 1);
      const result = await shop.applyCoupon(checkout.endsToday.code);
      expect(result.discount).toBe("1.00");
      await shop.removeCoupon();
    });

    test("Unknown coupon code is refused", async () => {
      const result = await shop.applyCoupon(`QAOCNONE${stamp}`);
      expect(Number(result.body.status)).toBe(400);
      expect(result.note).toContain("Coupon Not Found.");
      expect(result.discount).toBe("");
      await shop.removeCoupon();
    });

    test("Coupon code typed in lower case is applied", async () => {
      // The box turns the code into capitals. (A code pasted with spaces
      // around it empties the box instead - not covered here.)
      const lower = await shop.applyCoupon(checkout.listed.code.toLowerCase());
      await expect(shop.page.getByPlaceholder("Enter Coupon Code")).toHaveValue(
        new RegExp(checkout.listed.code),
      );
      expect(lower.discount).toBe("1.00");
      await shop.removeCoupon();
    });

    test("Edited discount is used at checkout", async () => {
      const before = await shop.applyCoupon(checkout.edited.code);
      expect(before.discount).toBe("1.00");
      await shop.removeCoupon();

      await coupons.openOrderCouponsPage();
      await coupons.editAmountCoupon(checkout.edited.code, {
        description: "Edited at checkout test",
        discount: "2.00",
      });

      const after = await shop.applyCoupon(checkout.edited.code);
      expect(after.discount).toBe("2.00");
      await shop.removeCoupon();
    });

    test("Deleted coupon is refused", async () => {
      const before = await shop.applyCoupon(checkout.deleted.code);
      expect(before.discount).toBe("1.00");
      await shop.removeCoupon();

      await coupons.deleteIfPresent(checkout.deleted.code);
      created.delete(checkout.deleted.code);

      const after = await shop.applyCoupon(checkout.deleted.code);
      expect(Number(after.body.status)).toBe(400);
      expect(after.note).toContain("Coupon Not Found.");
      expect(after.discount).toBe("");
      await shop.removeCoupon();
    });

    test("Coupon applies to a delivery order", async () => {
      const page = await shopContext.newPage();
      page.setDefaultNavigationTimeout(120_000);
      const delivery = new OnlineStore(page, merchantId).useDelivery();
      try {
        await delivery.clearCart();
        await delivery.addProductQuantity(PRODUCT_ID, CATEGORY_ID, 1);
        await delivery.goToPayment();
        await expect(page.getByText("Delivery order").first()).toBeVisible();
        const result = await delivery.applyCoupon(checkout.listed.code);
        expect(result.discount).toBe("1.00");
        await expect(page.getByText("Delivery Fee").first()).toBeVisible();
        await delivery.removeCoupon();
      } finally {
        await delivery.clearCart().catch(() => {});
        await page.close();
      }
    });

    test("Order placed with a coupon keeps the coupon discount", async ({ browser }) => {
      // Uses the coupon with a redemption limit of 1 (checked by the next test).
      const code = checkout.limited.code;
      await openCheckout(browser, 1);
      const result = await shop.applyCoupon(code);
      expect(result.discount).toBe("1.00");
      await shop.chooseCashPickup();
      const order = await shop.placeOrder();
      expect(order.orderId, JSON.stringify(order)).toBeTruthy();
      checkout.limited.used = true;
      console.log(`Order with coupon ${code}: ${order.orderId}`);

      // Receipt page after the order.
      await expect(shop.page.getByText(`Order #${order.orderId}`).first()).toBeVisible({ timeout: 60_000 });
      const receipt = (await shop.page.locator("body").innerText()).replace(/\s+/g, " ");
      expect(receipt).toContain(`Coupon (${code}) -$1.00`);
      expect(receipt).toContain(`Net Sale $${(PRODUCT_PRICE - 1).toFixed(2)}`);
    });

    test("Coupon with a redemption limit of 1 is refused once used", async ({ browser }) => {
      test.skip(!checkout.limited.used, "Needs the order from the previous test");
      await openCheckout(browser, 1);
      const result = await shop.applyCoupon(checkout.limited.code);
      expect(Number(result.body.status)).toBe(400);
      expect(result.note).toContain("This coupon has already been used or it's no longer valid.");
      expect(result.discount).toBe("");
      await shop.removeCoupon();
    });
  });
});
