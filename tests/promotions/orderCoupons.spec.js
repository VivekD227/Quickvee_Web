import { test, expect } from "@playwright/test";
import { Coupons } from "../../pageObjects/Coupons";
import { OnlineStore } from "../../pageObjects/OnlineStore";
import { Products } from "../../pageObjects/Products";
import { LoginPage } from "../../pageObjects/LoginPage";
import { navigateToLoginPage } from "../../utilities/helper/navigationHelper";
import { getStores } from "../../utilities/apiHelper/getStoresAPI";
import sessionDataStorage from "../../utilities/helper/sessionDataStorage";
import merchants from "../../api/testData/merchants.json";
import { webBaseUrl } from "../../utilities/baseUrl";

// Promotions > Coupons > Order Coupon in the merchant panel.
//
// Runs on the Ash Rum store (login store name "ash") with QV_MS_USER /
// QV_MS_PASS, or on Test Automation (merchants.json) with
// QV_COUPON_STORE=automation. Every coupon a run creates is deleted in
// afterAll.
//
// The checkout tests apply coupons on the online store's payment page as an
// approved customer (QV_CUSTOMER_USER / QV_CUSTOMER_PASS, with ID on file);
// only "Order placed with a coupon" places an order (cash, pickup). They use a
// $20 product in no other deal
// (QV_COUPON_PRODUCT_ID / QV_COUPON_CATEGORY_ID, default Auto NoTax on Ash Rum).
// The tax test and the order test use a $20 product with the store tax
// (QV_COUPON_TAX_PRODUCT, default "QA Coupon Tax Product"). It stays in the
// store; a run adds it once when it is missing.

const STORE = process.env.QV_COUPON_STORE || "ash";
const ON_AUTOMATION = STORE === merchants.merchantLogin.storename;
const MERCHANT_USER = ON_AUTOMATION ? merchants.merchantLogin.username : process.env.QV_MS_USER;
const MERCHANT_PASS = ON_AUTOMATION ? merchants.merchantLogin.password : process.env.QV_MS_PASS;
const CUSTOMER_USER = process.env.QV_CUSTOMER_USER;
const CUSTOMER_PASS = process.env.QV_CUSTOMER_PASS;
const PRODUCT_ID = process.env.QV_COUPON_PRODUCT_ID || "14407773";
const CATEGORY_ID = process.env.QV_COUPON_CATEGORY_ID || "102995";
const PRODUCT_PRICE = 20;
const TAX_PRODUCT_NAME = process.env.QV_COUPON_TAX_PRODUCT || "QA Coupon Tax Product";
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
    // Minimum order exactly the $20 product, and just above it.
    minEqual: { code: `QAOCMEQ${stamp}`, minOrder: "20.00", discount: "1.00" },
    minAbove: { code: `QAOCMAB${stamp}`, minOrder: "21.00", discount: "1.00" },
    limitedTwo: { code: `QAOCRD2${stamp}`, minOrder: "5.00", discount: "1.00", redemptionLimit: 2 },
    pctNoCap: { code: `QAOCPNC${stamp}`, minOrder: "5.00", discount: "10.00", discountType: "percentage" },
    moveLater: { code: `QAOCMVL${stamp}`, minOrder: "5.00", discount: "1.00" },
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
  async function openCheckout(browser, quantity, productId = PRODUCT_ID, categoryId = CATEGORY_ID) {
    if (!shop) {
      shopContext = await browser.newContext();
      const shopPage = await shopContext.newPage();
      shopPage.setDefaultNavigationTimeout(120_000);
      shop = new OnlineStore(shopPage, merchantId);
      await shop.login(CUSTOMER_USER, CUSTOMER_PASS);
    }
    await shop.clearCart();
    await shop.addProductQuantity(productId, categoryId, quantity);
    await shop.goToPayment();
  }

  // The taxed product ({ productId, categoryId }), found or added once per run
  // with the merchant page; the coupons page is opened again afterwards.
  let taxProductPromise;
  function taxProduct() {
    taxProductPromise ??= (async () => {
      const product = await new Products(page).findOrCreateTaxedProduct({ name: TAX_PRODUCT_NAME });
      await coupons.openOrderCouponsPage();
      return product;
    })();
    return taxProductPromise;
  }
  // "Sales Tax (7.75%)" line of the payment page.
  const TAX_LABEL = "Sales\\s+Tax[^\\n$]*";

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
        checkout.minEqual,
        checkout.minAbove,
        checkout.limitedTwo,
        checkout.pctNoCap,
        checkout.moveLater,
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
      // Placed with the taxed product, so the receipt also shows the tax.
      const code = checkout.limited.code;
      const { productId, categoryId } = await taxProduct();
      await openCheckout(browser, 1, productId, categoryId);
      const result = await shop.applyCoupon(code);
      expect(result.discount).toBe("1.00");
      await shop.chooseCashPickup();
      const order = await shop.placeOrder();
      expect(order.orderId, JSON.stringify(order)).toBeTruthy();
      checkout.limited.used = true;
      checkout.limited.orderId = order.orderId;
      console.log(`Order with coupon ${code}: ${order.orderId}`);

      // Receipt page after the order.
      await expect(shop.page.getByText(`Order #${order.orderId}`).first()).toBeVisible({ timeout: 60_000 });
      const receipt = (await shop.page.locator("body").innerText()).replace(/\s+/g, " ");
      expect(receipt).toContain(`Coupon (${code}) -$1.00`);
      expect(receipt).toContain(`Net Sale $${(PRODUCT_PRICE - 1).toFixed(2)}`);
      // Tax is charged on the amount after the coupon ($19.00).
      const net = (PRODUCT_PRICE - 1).toFixed(2);
      const taxLine = receipt.match(new RegExp(`Sales Tax ([\\d.]+)% \\$${net} \\$([\\d.]+)`));
      expect(taxLine, `receipt tax line on $${net}`).not.toBeNull();
      const [, rate, taxDue] = taxLine;
      expect(Number(taxDue)).toBeCloseTo(Math.round((PRODUCT_PRICE - 1) * Number(rate)) / 100, 2);
      expect(receipt).toContain(`Total Tax $${taxDue}`);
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

    test("Removing the coupon restores the order total", async ({ browser }) => {
      await openCheckout(browser, 1);
      const before = await shop.orderTotal();

      const result = await shop.applyCoupon(checkout.listed.code);
      expect(result.discount).toBe("1.00");
      await expect.poll(() => shop.orderTotal(), { message: "total with the coupon" }).toBeCloseTo(before - 1, 2);

      await shop.removeCoupon();
      await expect(shop.page.getByText(/Coupon Discount/)).toHaveCount(0);
      await expect(shop.page.getByPlaceholder("Enter Coupon Code")).toHaveValue("");
      await expect.poll(() => shop.orderTotal(), { message: "total after removing the coupon" }).toBeCloseTo(before, 2);
    });

    test("Minimum quantity coupon stops applying when the cart drops below it", async ({ browser }) => {
      await openCheckout(browser, 3);
      const at = await shop.applyCoupon(checkout.minQty.code);
      expect(at.discount).toBe("1.00");

      // Same cart with 1 item: the coupon must not carry its discount over.
      await openCheckout(browser, 1);
      await expect(shop.page.getByText(/Coupon Discount/)).toHaveCount(0);
      await shop.removeCoupon();
    });

    test("List Online turned on and off from Edit shows and hides the coupon online", async () => {
      const code = checkout.minOrder.code;
      await coupons.openOrderCouponsPage();
      await coupons.setListOnline(code, true);
      let listed = await shop.listedCouponCodes();
      expect(listed.api).toContain(code);
      expect(listed.popupText).toContain(code);

      await coupons.openOrderCouponsPage();
      await coupons.setListOnline(code, false);
      listed = await shop.listedCouponCodes();
      expect(listed.api).not.toContain(code);
      expect(listed.popupText).not.toContain(code);
    });

    test("Tax is worked out on the amount after the coupon", async ({ browser }) => {
      const { productId, categoryId } = await taxProduct();
      await openCheckout(browser, 1, productId, categoryId);
      const taxBefore = await shop.summaryAmount(TAX_LABEL);
      expect(taxBefore, "the product must be taxed").toBeGreaterThan(0);

      // $1 off the $20 product: tax on $19.
      const result = await shop.applyCoupon(checkout.listed.code);
      expect(result.discount).toBe("1.00");
      await expect
        .poll(() => shop.summaryAmount(TAX_LABEL), { message: "tax with the coupon" })
        .toBeCloseTo((taxBefore * (PRODUCT_PRICE - 1)) / PRODUCT_PRICE, 1);
      expect(await shop.summaryAmount(TAX_LABEL)).toBeLessThan(taxBefore);
      await shop.removeCoupon();
      await expect.poll(() => shop.summaryAmount(TAX_LABEL), { message: "tax after removing" }).toBe(taxBefore);
      await shop.clearCart();
    });

    test("Order with a coupon shows the coupon in the merchant's online orders", async () => {
      test.skip(!checkout.limited.orderId, "Needs the order from \"Order placed with a coupon\"");
      const { orderId, code } = checkout.limited;
      await page.goto(`${webBaseUrl}/merchants/order-new/online-new`, { waitUntil: "domcontentloaded" });
      const search = page.getByPlaceholder(/Search by Order ID/);
      await search.fill(orderId);
      await search.press("Enter");
      await expect(page.getByText(orderId).first()).toBeVisible({ timeout: 60_000 });
      await page.getByText("View Details", { exact: true }).first().click();

      const panel = page.locator("div").filter({ hasText: "Order Details" }).filter({ hasText: "Net Sale" }).last();
      await expect(panel).toContainText(orderId, { timeout: 30_000 });
      const text = (await panel.innerText()).replace(/\s+/g, " ");
      const net = (PRODUCT_PRICE - 1).toFixed(2);
      expect(text).toContain(`Coupon (${code}) -$1.00`);
      expect(text).toContain(`Net Sale $${net}`);
      // Tax on the amount after the coupon.
      expect(text).toMatch(new RegExp(`Sales Tax \\([\\d.]+%\\) \\$${net} \\$[\\d.]+`));
      await coupons.openOrderCouponsPage();
    });

    test("Coupon copied to another store applies at that store's checkout", async () => {
      test.skip(
        Number(sessionDataStorage.get("storeCount") ?? 0) <= 1,
        "Copy to other stores needs a login with more than one store",
      );
      test.setTimeout(400_000);
      const code = `QAOCCPS${stamp}`;
      created.add(code);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.submitNewCoupon(code, { minOrder: "5.00", discount: "1.00", copyTo: COPY_STORE });

      const home = await coupons.currentStore();
      await coupons.switchStore(COPY_STORE);
      let store = null;
      try {
        // The copy is queued; give it a little time.
        await expect
          .poll(() => coupons.findCouponInList(code), {
            timeout: 120_000,
            intervals: [5_000, 10_000, 20_000],
            message: `${code} copied to ${COPY_STORE}`,
          })
          .not.toBeNull();
        const storeLink = await page.getByRole("link", { name: /View online store/i }).first().getAttribute("href");
        const copyMerchantId = storeLink.match(/\/merchant\/([^/?]+)/)[1];
        const { productId, categoryId } = await new Products(page).findOrCreateTaxedProduct({ name: TAX_PRODUCT_NAME });

        store = new OnlineStore(shop.page, copyMerchantId);
        await store.clearCart();
        await store.addProductQuantity(productId, categoryId, 1);
        await store.goToPayment();
        const result = await store.applyCoupon(code);
        expect(result.discount, `${code} at ${COPY_STORE}`).toBe("1.00");
        await store.removeCoupon();
      } finally {
        if (store) await store.clearCart().catch(() => {});
        await coupons.deleteIfPresent(code).catch((e) => console.log(`Cleanup ${code} in ${COPY_STORE}: ${e.message}`));
        await coupons.switchStore(home);
      }
      await coupons.openOrderCouponsPage();
    });

    test("Minimum order is checked on the subtotal: equal applies, above is refused", async ({ browser }) => {
      // $20.00 product, no tax.
      await openCheckout(browser, 1);
      const equal = await shop.applyCoupon(checkout.minEqual.code);
      expect(equal.discount, "minimum order equal to the subtotal").toBe("1.00");
      await shop.removeCoupon();
      const above = await shop.applyCoupon(checkout.minAbove.code);
      expect(above.discount).toBe("");
      expect(above.note).toContain("Minimum order amount should be $21.00");
      await shop.removeCoupon();

      // Tax and fees do not count: $20.00 + tax + fee is still under $21.00.
      const { productId, categoryId } = await taxProduct();
      await openCheckout(browser, 1, productId, categoryId);
      expect(await shop.orderTotal()).toBeGreaterThan(21);
      const taxed = await shop.applyCoupon(checkout.minAbove.code);
      expect(taxed.discount).toBe("");
      expect(taxed.note).toContain("Minimum order amount should be $21.00");
      await shop.removeCoupon();
    });

    test("Percentage coupon without a maximum discount gives the full percentage", async ({ browser }) => {
      // 10% of $20.00, no cap.
      await openCheckout(browser, 1);
      const result = await shop.applyCoupon(checkout.pctNoCap.code);
      expect(result.discount).toBe((PRODUCT_PRICE * 0.1).toFixed(2));
      await shop.removeCoupon();
    });

    test("List Online coupon can be applied from View All Coupons", async ({ browser }) => {
      await openCheckout(browser, 1);
      const result = await shop.applyCouponFromList(checkout.listed.code);
      expect(result.body.status).toBe(200);
      expect(result.discount).toBe("1.00");
      await expect(shop.page.getByPlaceholder("Enter Coupon Code")).toHaveValue(new RegExp(checkout.listed.code));
      await shop.removeCoupon();
    });

    test("Coupon moved to a later start date on Edit is refused", async () => {
      const code = checkout.moveLater.code;
      const before = await shop.applyCoupon(code);
      expect(before.discount).toBe("1.00");
      await shop.removeCoupon();

      await coupons.openOrderCouponsPage();
      await coupons.openEditCoupon(code);
      await coupons.startDateInput.fill(coupons.dayFromToday(2));
      await coupons.endDateInput.fill(coupons.dayFromToday(9));
      await coupons.endDateInput.press("Tab");
      await coupons.saveEditedCoupon(code);

      // As for a coupon added with a later start: "Coupon is expired.".
      const after = await shop.applyCoupon(code);
      expect(Number(after.body.status)).toBe(400);
      expect(after.note).toContain(after.body.message);
      expect(after.discount).toBe("");
      await shop.removeCoupon();
    });

    test("Coupon with a redemption limit of 2 is refused after two orders", async ({ browser }) => {
      // Places two orders (cash, pickup).
      test.setTimeout(400_000);
      const code = checkout.limitedTwo.code;
      for (let i = 1; i <= 2; i++) {
        await openCheckout(browser, 1);
        const result = await shop.applyCoupon(code);
        expect(result.discount, `use ${i} of ${code}`).toBe("1.00");
        await shop.chooseCashPickup();
        const order = await shop.placeOrder();
        expect(order.orderId, JSON.stringify(order)).toBeTruthy();
        console.log(`Order ${i} with coupon ${code}: ${order.orderId}`);
        await expect(shop.page.getByText(`Order #${order.orderId}`).first()).toBeVisible({ timeout: 60_000 });
      }
      await openCheckout(browser, 1);
      const third = await shop.applyCoupon(code);
      expect(Number(third.body.status)).toBe(400);
      expect(third.note).toContain("This coupon has already been used or it's no longer valid.");
      expect(third.discount).toBe("");
      await shop.removeCoupon();
    });

    test("Loyalty points can be used together with a coupon", async ({ browser }) => {
      // Skipped when the customer has no points to use, loyalty is off in the
      // store settings, or the product's category does not allow points.
      await openCheckout(browser, 1);
      const loyaltyBox = shop.page.getByPlaceholder("Enter the $ amount");
      const pageText = await shop.page.locator("body").innerText();
      const points = Number((pageText.match(/Points = \$([\d,.]+)\)/) || [])[1]?.replace(/,/g, "") ?? 0);
      test.skip(!(await loyaltyBox.isVisible().catch(() => false)), "Loyalty points are not offered at checkout");
      test.skip(points < 1, `Customer has $${points} of loyalty points`);

      const before = await shop.orderTotal();
      const result = await shop.applyCoupon(checkout.listed.code);
      expect(result.discount).toBe("1.00");
      await loyaltyBox.click();
      await loyaltyBox.pressSequentially("1", { delay: 50 });
      await loyaltyBox.press("Tab");
      const refused = shop.page.getByRole("dialog").filter({ hasText: /Loyalty Points cannot be applied/i });
      if (await refused.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await shop.popupOkBtn.click();
        await shop.removeCoupon();
        test.skip(true, "This product's category does not allow loyalty points");
      }
      // The coupon stays and both come off the total.
      await expect(shop.page.getByText(/Coupon Discount/)).toHaveCount(1);
      await expect.poll(() => shop.orderTotal(), { message: "total with coupon and points" }).toBeCloseTo(before - 2, 2);
      await loyaltyBox.fill("");
      await loyaltyBox.press("Tab");
      await shop.removeCoupon();
    });
  });

  // ---------------------------------------------------------------------------
  // More Add / Edit form checks. They are last so that, in this serial suite,
  // a failure here does not skip the tests above.
  // ---------------------------------------------------------------------------

  test.describe("form checks", () => {
    const valCode = `QAOCVAL${stamp}`;

    test("Coupon not listed online cannot be added twice with the same code", async () => {
      const code = `QAOCDUP${stamp}`;
      created.add(code);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.submitNewCoupon(code);
      await coupons.openAddOrderCouponForm();
      await coupons.verifyDuplicateCouponNameNotAllowed(code);
    });

    test("Code of a deleted coupon can be used again", async () => {
      const code = `QAOCRUS${stamp}`;
      created.add(code);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.submitNewCoupon(code);
      await coupons.deleteOrderCoupon(code);
      await coupons.openAddOrderCouponForm();
      await coupons.submitNewCoupon(code);
    });

    test("Saved amounts are shown on the list", async () => {
      created.add(valCode);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.submitNewCoupon(valCode, { minOrder: "12.00", discount: "2.00" });

      const saved = await coupons.findCouponInList(valCode);
      expect(saved).not.toBeNull();
      expect(Number(saved.min_amount)).toBe(12);
      expect(Number(saved.discount)).toBe(2);

      // Cards render after the list call.
      await expect(coupons.page.getByText(valCode, { exact: true }).first()).toBeVisible({ timeout: 30_000 });
      const card = coupons.page
        .locator("div")
        .filter({ has: coupons.page.getByText(valCode, { exact: true }) })
        .filter({ hasText: "12.00" })
        .filter({ hasText: /(^|[^\d])2\.00/ })
        .last();
      await expect(card).toBeVisible();
    });

    test("Cancel on Edit keeps the saved values", async () => {
      await coupons.openOrderCouponsPage();
      await coupons.openEditCoupon(valCode);
      await coupons.descriptionInput.fill("Not saved");
      await coupons.discountAmountInput.fill("3.00");
      await coupons.cancelAddForm();

      const saved = await coupons.findCouponInList(valCode);
      expect(Number(saved.discount)).toBe(2);
      await expect(coupons.page.getByText("Not saved")).toHaveCount(0);
    });

    test("Edit refuses a discount over the minimum order and a 0.00 discount", async () => {
      await coupons.openOrderCouponsPage();
      await coupons.openEditCoupon(valCode);

      await coupons.discountAmountInput.fill("20.00");
      await coupons.expectSaveRefused();
      await expect(coupons.minGreaterThanDiscount).toBeVisible();
      await coupons.popupOkBtn.click();
      await expect(coupons.minGreaterThanDiscount).toBeHidden();

      await coupons.discountAmountInput.fill("0.00");
      await coupons.expectSaveRefused("Discount Amount is required");
      await coupons.cancelAddForm();

      const saved = await coupons.findCouponInList(valCode);
      expect(Number(saved.discount)).toBe(2);
    });

    test("Switching Amount and Percentage shows the matching discount boxes", async () => {
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await expect(coupons.discountAmountInput).toBeVisible();
      await expect(coupons.maxDiscountInput).toBeHidden();

      await coupons.percentageTypeBtn.click();
      await expect(coupons.discountPercentInput).toBeVisible();
      await expect(coupons.maxDiscountInput).toBeVisible();
      await expect(coupons.discountAmountInput).toBeHidden();

      await coupons.amountTypeBtn.click();
      await expect(coupons.discountAmountInput).toBeVisible();
      await expect(coupons.discountPercentInput).toBeHidden();
      await expect(coupons.maxDiscountInput).toBeHidden();
      await coupons.cancelAddForm();
    });

    test("Amount boxes take digits only and fill from the right", async () => {
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      for (const box of [coupons.minOrderInput, coupons.discountAmountInput]) {
        await box.fill("");
        await box.pressSequentially("1a2-b3!4");
        await expect(box).toHaveValue("12.34");
      }
      await coupons.cancelAddForm();
    });

    test("Redemption limit turned on needs a limit above 0", async () => {
      const code = `QAOCLIM${stamp}`;
      created.add(code);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.fillOrderCouponForm({ code, redemptionLimit: "" });
      await coupons.expectAddRefused();
      await coupons.redemptionLimitInput.fill("0");
      await coupons.expectAddRefused();
      await coupons.cancelAddForm();
    });

    test("Percentage coupon can be saved without a maximum discount", async () => {
      // Maximum Discount is optional: the coupon is saved without a cap.
      const code = `QAOCNMX${stamp}`;
      created.add(code);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.submitNewCoupon(code, { minOrder: "10.00", discount: "10.00", discountType: "percentage" });
    });

    test("Coupon code with spaces and symbols is not saved as typed", async () => {
      const typed = `QA OC-${stamp}!`;
      created.add(typed);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.fillOrderCouponForm({ code: typed });
      const shown = await coupons.couponCodeInput.inputValue();
      created.add(shown);
      // Either the box drops the spaces and symbols, or Add is refused.
      if (!/^[A-Za-z0-9]+$/.test(shown)) await coupons.expectAddRefused();
      await coupons.cancelAddForm();
    });

    test("Coupon code typed in lower case is saved in capitals", async () => {
      // The checkout box turns codes into capitals, so a code saved in lower
      // case could never be applied.
      const lower = `qaoclow${stamp}`;
      const upper = lower.toUpperCase();
      created.add(lower);
      created.add(upper);
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      await coupons.fillOrderCouponForm({ code: lower });
      const shown = await coupons.couponCodeInput.inputValue();
      const added = coupons.page.waitForResponse(
        (res) => res.request().method() === "POST" && res.url().includes("add_coupon"),
      );
      await coupons.addSubmitBtn.click();
      expect((await added).status()).toBe(200);
      expect(await coupons.findCouponInList(upper), `saved as ${upper} (box showed "${shown}")`).not.toBeNull();
      expect(await coupons.findCouponInList(lower)).toBeNull();
    });

    test("Coupon code takes at most 15 characters", async () => {
      await coupons.openOrderCouponsPage();
      await coupons.openAddOrderCouponForm();
      const typed = "ABCDEFGHIJ1234567890KLMNOPQRST";
      await coupons.couponCodeInput.fill("");
      await coupons.couponCodeInput.pressSequentially(typed, { delay: 10 });
      await expect(coupons.couponCodeInput).toHaveValue(typed.slice(0, 15));
      await coupons.cancelAddForm();
    });

    test("Copying to a store that already has the code updates that coupon", async () => {
      test.skip(
        Number(sessionDataStorage.get("storeCount") ?? 0) <= 1,
        "Copy to other stores needs a login with more than one store",
      );
      test.setTimeout(400_000);
      const code = `QAOCCP2${stamp}`;
      created.add(code);
      const home = await coupons.currentStore();
      await coupons.switchStore(COPY_STORE);
      try {
        await coupons.openOrderCouponsPage();
        await coupons.openAddOrderCouponForm();
        await coupons.submitNewCoupon(code, { minOrder: "5.00", discount: "1.00" });

        await coupons.switchStore(home);
        await coupons.openOrderCouponsPage();
        await coupons.openAddOrderCouponForm();
        await coupons.submitNewCoupon(code, { minOrder: "5.00", discount: "2.00", copyTo: COPY_STORE });

        await coupons.switchStore(COPY_STORE);
        // The copy is queued; give it time to run before counting.
        await coupons.page.waitForTimeout(90_000);
        const copies = await coupons.couponsNamed(code);
        expect(copies, `coupons named ${code} in ${COPY_STORE}`).toHaveLength(1);
        // The copy updates the coupon already there.
        expect(Number(copies[0].discount), "discount after the copy").toBe(2);
      } finally {
        if ((await coupons.currentStore()) !== COPY_STORE) await coupons.switchStore(COPY_STORE);
        await coupons.deleteIfPresent(code).catch((e) => console.log(`Cleanup ${code} in ${COPY_STORE}: ${e.message}`));
        await coupons.switchStore(home);
      }
      await coupons.openOrderCouponsPage();
    });
  });
});
