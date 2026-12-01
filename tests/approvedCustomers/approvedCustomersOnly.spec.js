import { test, expect } from "@playwright/test";
import { OnlineStore } from "../../pageObjects/OnlineStore";
import { CustomerManagement, ONLINE_ACCESS } from "../../pageObjects/CustomerManagement";
import { LoginPage } from "../../pageObjects/LoginPage";
import { navigateToLoginPage } from "../../utilities/helper/navigationHelper";
import { webBaseUrl } from "../../utilities/baseUrl";

// Online Ordering for Approved Customers Only (Store Settings > Online Store
// Settings). With it on, only customers the merchant approved can see the
// online store and order; the merchant can also limit a customer to pickup or
// delivery, or take the access away.
//
// Runs on the Ash Rum store (login store name "ash"), where the setting is on.
// The tests never change the store setting. They change the online ordering
// access of one customer and put it back to "Pickup & Delivery" at the end, so
// use a customer kept for this test, not a shared one. Credentials come from
// the environment only:
//   QV_MS_USER, QV_MS_PASS                    Ash Rum merchant login
//   QV_AC_CUSTOMER_USER, QV_AC_CUSTOMER_PASS  the test customer (email login)
//   QV_CUSTOMER_USER, QV_CUSTOMER_PASS        optional: an approved customer
//                                             with ID verification done, who
//                                             places the order (only orders)
// With the order customer set, each run places one Cash pickup order.
//
// Not covered (manual): a new sign-up waiting in Pending Approvals, because the
// sign-up form has a captcha.

const STORE = process.env.QV_AC_STORE || "ash";
const MERCHANT_USER = process.env.QV_MS_USER;
const MERCHANT_PASS = process.env.QV_MS_PASS;
const CUSTOMER_USER = process.env.QV_AC_CUSTOMER_USER;
const CUSTOMER_PASS = process.env.QV_AC_CUSTOMER_PASS;
// Places the order; needs ID verification done already. Its access is never
// changed by these tests.
const ORDER_USER = process.env.QV_CUSTOMER_USER;
const ORDER_PASS = process.env.QV_CUSTOMER_PASS;
const MSG = OnlineStore.ACCESS_MESSAGES;

// Customer-facing replies that mean the store refused the customer.
const REFUSAL = /"status":\s*"?40[13]"?|Please sign in to view this store|does not have access|awaiting merchant approval/i;

test.describe("Online ordering for approved customers only", () => {
  test.describe.configure({ mode: "serial", timeout: 300_000 });
  test.skip(
    !MERCHANT_USER || !MERCHANT_PASS || !CUSTOMER_USER || !CUSTOMER_PASS,
    "Set QV_MS_USER, QV_MS_PASS, QV_AC_CUSTOMER_USER and QV_AC_CUSTOMER_PASS",
  );

  let merchantContext;
  let customers;
  let merchantId;
  let shopContext;
  let shop;
  let product;

  async function setAccess(access) {
    await customers.setOnlineAccess(CUSTOMER_USER, access);
    await customers.verifyBadge(CUSTOMER_USER, access);
  }

  // A store page in a new browser with nobody signed in.
  async function guestStore(browser) {
    const context = await browser.newContext();
    const guestPage = await context.newPage();
    guestPage.setDefaultNavigationTimeout(120_000);
    return { context, store: new OnlineStore(guestPage, merchantId) };
  }

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300_000);
    merchantContext = await browser.newContext();
    const page = await merchantContext.newPage();
    page.setDefaultNavigationTimeout(120_000);
    await navigateToLoginPage(page);
    await new LoginPage(page).login(STORE, MERCHANT_USER, MERCHANT_PASS);
    // The dashboard keeps loading for a while; navigating away at once can hang.
    await page.waitForURL(/\/merchants\/dashboard/, { timeout: 60_000 });
    await page.waitForTimeout(5_000);
    const storeLink = await page.getByRole("link", { name: "View Online Store" }).getAttribute("href");
    merchantId = storeLink.match(/\/merchant\/([^/?]+)/)[1];

    customers = new CustomerManagement(page);
    await customers.setOnlineAccess(CUSTOMER_USER, ONLINE_ACCESS.pickupAndDelivery);

    shopContext = await browser.newContext();
    const shopPage = await shopContext.newPage();
    shopPage.setDefaultNavigationTimeout(120_000);
    shop = new OnlineStore(shopPage, merchantId);
    await shop.login(CUSTOMER_USER, CUSTOMER_PASS);
    await shop.clearCart();
  });

  test.afterAll(async () => {
    test.setTimeout(300_000);
    if (customers) {
      await customers
        .setOnlineAccess(CUSTOMER_USER, ONLINE_ACCESS.pickupAndDelivery)
        .catch((e) => console.log(`Restore customer access: ${e.message}`));
    }
    if (shop) await shop.clearCart().catch((e) => console.log(`Cleanup cart: ${e.message}`));
    await shopContext?.close();
    await merchantContext?.close();
  });

  test("guest sees the approved-customers banner and no products", async ({ browser }) => {
    const { context, store } = await guestStore(browser);
    try {
      await store.openHome();
      await store.verifyAccessGate(MSG.guest);
      await expect(store.accessGate.getByRole("button", { name: "Sign in" })).toBeVisible();
      await expect(store.accessGate.getByRole("button", { name: "Create account" })).toBeVisible();

      await store.openHome("delivery");
      await store.verifyAccessGate(MSG.guest);

      // Direct links to the checkout send the guest back to the store home.
      await store.page.goto(`${webBaseUrl}/payment-cart/${merchantId}?orderMethod=pickup`, {
        waitUntil: "domcontentloaded",
      });
      await expect(store.page).toHaveURL(new RegExp(`/merchant/${merchantId}`), { timeout: 60_000 });
      await store.verifyAccessGate(MSG.guest);
    } finally {
      await context.close();
    }
  });

  test("approved customer sees the whole store without access errors", async () => {
    const refused = [];
    const watch = async (res) => {
      if (!["xhr", "fetch"].includes(res.request().resourceType())) return;
      const body = (await res.text().catch(() => "")).slice(0, 300);
      if (res.status() === 401 || res.status() === 403 || REFUSAL.test(body)) {
        refused.push(`${res.status()} ${res.url().split("?")[0]} ${body.slice(0, 120)}`);
      }
    };
    shop.page.on("response", watch);
    try {
      const access = await shop.openHomeWithAccess();
      expect(access).toMatchObject({ access: true, allow_pickup: true, allow_delivery: true });
      await shop.verifyStoreOpen();
      product = await shop.firstProduct();

      for (const filter of ["bogo", "mixnmatch"]) {
        await shop.page.goto(`${shop.homeUrl}&filter_type=${filter}`, { waitUntil: "domcontentloaded" });
        await shop.page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
      }
      await shop.verifyProductOpens(product.productId, product.categoryId);
      await shop.openHome("delivery");
      await shop.verifyStoreOpen();
    } finally {
      shop.page.off("response", watch);
    }
    expect(refused, "store calls refused for an approved customer").toEqual([]);
  });

  test("pickup-only customer can shop for pickup but not delivery", async () => {
    await setAccess(ONLINE_ACCESS.pickupOnly);
    const access = await shop.openHomeWithAccess("pickup");
    expect(access).toMatchObject({ access: true, allow_pickup: true, allow_delivery: false });
    await shop.verifyStoreOpen();
    await shop.openHome("delivery");
    await shop.verifyAccessGate(MSG.pickupOnly);
  });

  test("delivery-only customer can shop for delivery but not pickup", async () => {
    await setAccess(ONLINE_ACCESS.deliveryOnly);
    const access = await shop.openHomeWithAccess("delivery");
    expect(access).toMatchObject({ access: true, allow_pickup: false, allow_delivery: true });
    await shop.verifyStoreOpen();
    await shop.openHome("pickup");
    await shop.verifyAccessGate(MSG.deliveryOnly);
  });

  test("unapproved customer loses the store and the cart", async () => {
    // Fill the cart while approved, then take the access away.
    await setAccess(ONLINE_ACCESS.pickupAndDelivery);
    await shop.clearCart();
    await shop.addProductToCart(product.productId, product.categoryId);
    const cartItems = shop.page.getByRole("button", { name: /^Remove .* from cart$/ });
    await expect(async () => {
      await shop.openCart();
      await expect(cartItems.first()).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
    await shop.closeCart();
    await setAccess(ONLINE_ACCESS.unapproved);

    const access = await shop.openHomeWithAccess();
    expect(access).toMatchObject({ access: false, allow_pickup: false, allow_delivery: false });
    await shop.verifyAccessGate(MSG.unapproved);
    await shop.openHome("delivery");
    await shop.verifyAccessGate(MSG.unapproved);
    await shop.verifyProductBlocked(product.productId, product.categoryId);

    // The item stays in the cart, but the cart can't be refreshed and
    // checkout stays disabled.
    await shop.openCart();
    await expect(shop.accessGate).toBeVisible();
    await expect(cartItems.first()).toBeVisible();
    await expect(shop.continueToCheckoutLink).toHaveAttribute("aria-disabled", "true", { timeout: 30_000 });
    await shop.closeCart();
    await shop.page.goto(`${webBaseUrl}/payment-cart/${merchantId}?orderMethod=pickup`, {
      waitUntil: "domcontentloaded",
    });
    await expect(shop.page).toHaveURL(new RegExp(`/merchant/${merchantId}`), { timeout: 60_000 });
    await shop.verifyAccessGate(MSG.unapproved);
  });

  test("re-approved customer gets the store back and can check out", async () => {
    await setAccess(ONLINE_ACCESS.pickupAndDelivery);
    const access = await shop.openHomeWithAccess();
    expect(access).toMatchObject({ access: true, allow_pickup: true, allow_delivery: true });
    await shop.verifyStoreOpen();

    // The item from the previous test is orderable again. The test customer
    // has no ID on file, so checkout stops at "Your details"; the order itself
    // is placed by the next test with a verified customer.
    // The store reloads its access in the background; a click made before it
    // settles can be lost, so open the cart again until checkout opens.
    await expect(async () => {
      await shop.openCart();
      await shop.page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      await expect(shop.page.getByRole("button", { name: /^Remove .* from cart$/ }).first()).toBeVisible();
      await expect(shop.continueToCheckoutLink).not.toHaveAttribute("aria-disabled", "true");
      await shop.continueToCheckoutLink.click();
      await expect(shop.page).toHaveURL(/\/payment-cart\//, { timeout: 15_000 });
    }).toPass({ timeout: 120_000 });
    await expect(
      shop.proceedToCheckoutBtn
        .or(shop.popupOkBtn)
        .or(shop.page.getByRole("heading", { name: "Your details", level: 1 })),
    ).toBeVisible({ timeout: 60_000 });
  });

  test("approved customer can place an order", async ({ browser }) => {
    test.skip(!ORDER_USER || !ORDER_PASS, "Set QV_CUSTOMER_USER and QV_CUSTOMER_PASS (a customer with ID on file)");
    const context = await browser.newContext();
    const orderPage = await context.newPage();
    orderPage.setDefaultNavigationTimeout(120_000);
    const store = new OnlineStore(orderPage, merchantId);
    try {
      await store.login(ORDER_USER, ORDER_PASS);
      await store.clearCart();
      await store.addProductToCart(product.productId, product.categoryId);
      await store.goToPayment();
      await store.chooseCashPickup();
      const result = await store.placeOrder();
      expect(result.invalidProducts).toEqual([]);
      expect(result.orderId, JSON.stringify(result)).toBeTruthy();
    } finally {
      await store.clearCart().catch(() => {});
      await context.close();
    }
  });

  test("categories show in the sidebar after signing in from the store", async ({ browser }) => {
    // After "Sign in" on the banner the store loads without a page reload; the
    // sidebar used to stay on the guest data ("Browse Categories 0") until a
    // reload (fixed 30 Nov 2026).
    const { context, store } = await guestStore(browser);
    try {
      await store.signInFromStore(CUSTOMER_USER, CUSTOMER_PASS);
      await store.verifyStoreOpen();
      await expect(store.sidebarCategoryLinks.first()).toBeVisible({ timeout: 30_000 });
    } finally {
      await context.close();
    }
  });
});
