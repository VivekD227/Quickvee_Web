import { expect } from "@playwright/test";
import { webBaseUrl } from "../utilities/baseUrl";

// Customer-facing online store (quickvee.com/merchant/<merchantId>), used for
// Pickup orders. Covers the age gate, the Uber delivery popup, customer login,
// product links, search, the cart drawer and the 3-step checkout.

export class OnlineStore {
  /**
   * @param {import('@playwright/test').Page} page
   * @param {string} merchantId store id from the storefront URL, e.g. "VIV1458857AE"
   */
  constructor(page, merchantId) {
    this.page = page;
    this.merchantId = merchantId;
    this.homeUrl = `${webBaseUrl}/merchant/${merchantId}?orderMethod=pickup`;

    this.ageGateYesBtn = page.getByRole("button", { name: /Yes, I am 21/i });
    this.uberOverlay = page.locator(".uber-delivery-modal-overlay");
    this.searchInput = page.getByPlaceholder(/Search Product/i).first();
    this.addToCartBtn = page.getByRole("button", { name: "Add to cart", exact: true });
    this.openCartBtn = page.getByRole("button", { name: /Open shopping cart/ });
    this.continueToCheckoutLink = page.getByRole("link", { name: /Continue to checkout/ });
    this.popupOkBtn = page.getByRole("button", { name: "Ok", exact: true });
    this.proceedToCheckoutBtn = page.getByRole("button", { name: /^Proceed to checkout$/i }).first();
    this.paymentHeading = page.getByRole("heading", { name: "Payment & fulfillment" });
    this.cashOption = page.getByText("Cash", { exact: true }).first();
    this.pickupDateInput = page.locator('input[name="pickupdate"]');
    this.pickupTimeSelect = page.locator("#pickup-time-select");
    this.placeOrderBtn = page.getByRole("button", { name: /^PLACE ORDER$/i });
    this.unavailableInCart = page.getByText(
      "This item is no longer available at this store. Remove it to continue.",
    );

    // Stores that allow online ordering for approved customers only show this
    // banner (with a message for the customer's state) instead of products.
    this.accessGate = page.getByRole("alert").filter({ hasText: /is for approved customers/ });
    this.productLinks = page.locator('main a[href*="/product/"]');
    this.storeNavigation = page.getByRole("complementary", { name: "Store navigation" });
    this.sidebarCategoryLinks = this.storeNavigation.locator('a[href*="isSideBarFilter=true"]');
  }

  // Messages on the approved-customers banner.
  static ACCESS_MESSAGES = {
    guest:
      "This store is only available to approved customers. Please sign in or create an account to request access.",
    unapproved:
      "Your account does not have access to this online store. Please contact the store for more information.",
    pickupOnly: "Your account is approved for pickup orders only at this store.",
    deliveryOnly: "Your account is approved for delivery orders only at this store.",
  };

  // Order method of this store page: "pickup" (default) or "delivery".
  get orderMethod() {
    return this.homeUrl.includes("orderMethod=delivery") ? "delivery" : "pickup";
  }

  // Same store page for delivery orders.
  useDelivery() {
    this.homeUrl = this.homeUrl.replace("orderMethod=pickup", "orderMethod=delivery");
    return this;
  }

  productUrl(productId, categoryId) {
    return `${webBaseUrl}/product/${this.merchantId}?orderMethod=${this.orderMethod}&categoryid=${categoryId}&product=${productId}`;
  }

  // ---------------------------------------------------------------------------
  // Popups and login
  // ---------------------------------------------------------------------------

  async dismissPopups() {
    if (await this.ageGateYesBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await this.ageGateYesBtn.click();
    }
    for (let i = 0; i < 5; i++) {
      if (!(await this.uberOverlay.isVisible({ timeout: 1_500 }).catch(() => false))) return;
      await this.uberOverlay
        .locator("button, [role=button], img, svg")
        .first()
        .click({ force: true })
        .catch(() => {});
      if (await this.uberOverlay.isVisible().catch(() => false)) {
        await this.page.keyboard.press("Escape");
      }
    }
  }

  async login(username, password) {
    await this.page.goto(`${webBaseUrl}/customer-login`, { waitUntil: "domcontentloaded" });
    await this.dismissPopups();
    await this.page.locator('input[name="username"]').fill(username);
    await this.page.locator('input[name="password"]').fill(password);
    await this.page.locator('input[name="password"]').press("Enter");
    await expect(this.page).not.toHaveURL(/customer-login/, { timeout: 60_000 });
    await this.openHome();
    await expect(this.page.getByRole("button", { name: "Open account menu" })).toBeVisible({
      timeout: 30_000,
    });
  }

  async openHome(orderMethod = "pickup") {
    const url = this.homeUrl.replace("orderMethod=pickup", `orderMethod=${orderMethod}`);
    await this.page.goto(url, { waitUntil: "domcontentloaded" });
    await expect(this.openCartBtn).toBeVisible({ timeout: 60_000 });
    await this.dismissPopups();
  }

  // ---------------------------------------------------------------------------
  // Approved-customers-only stores
  // ---------------------------------------------------------------------------

  // Opens the store home and returns the check_store_access answer for the
  // signed-in customer ({ access, allow_pickup, allow_delivery, ... }).
  async openHomeWithAccess(orderMethod = "pickup") {
    const response = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && /check_store_access/.test(res.url()),
      { timeout: 60_000 },
    );
    await this.openHome(orderMethod);
    return (await response).json();
  }

  async verifyAccessGate(message) {
    await expect(this.accessGate).toBeVisible({ timeout: 60_000 });
    await expect(this.accessGate).toContainText(message);
    await expect(this.productLinks).toHaveCount(0);
  }

  async verifyStoreOpen() {
    await expect(this.productLinks.first()).toBeVisible({ timeout: 60_000 });
    await expect(this.accessGate).toBeHidden();
  }

  // First product on the store home, as { productId, categoryId }.
  async firstProduct() {
    const href = await this.productLinks.first().getAttribute("href");
    const url = new URL(href, this.page.url());
    return { productId: url.searchParams.get("product"), categoryId: url.searchParams.get("categoryid") };
  }

  // Signs in from the banner's "Sign in" button; the app sends the customer
  // back to the store without a full page load.
  async signInFromStore(username, password) {
    await this.openHome();
    await this.accessGate.getByRole("button", { name: "Sign in" }).click();
    await this.page.locator('input[name="username"]').fill(username);
    await this.page.locator('input[name="password"]').fill(password);
    await this.page.locator('input[name="password"]').press("Enter");
    await expect(this.page.getByRole("button", { name: "Open account menu" })).toBeVisible({
      timeout: 60_000,
    });
    await this.dismissPopups();
  }

  // ---------------------------------------------------------------------------
  // Product page
  // ---------------------------------------------------------------------------

  // Opens a product link. A product that can't be ordered online sends the
  // customer back to the store home; an orderable one shows "Add to cart".
  async openProduct(productId, categoryId) {
    await this.page.goto(this.productUrl(productId, categoryId), { waitUntil: "domcontentloaded" });
    await expect
      .poll(
        async () =>
          (await this.addToCartBtn.isVisible()) || /\/merchant\//.test(this.page.url()),
        { timeout: 45_000, message: `product ${productId} page settles` },
      )
      .toBe(true);
    await this.dismissPopups();
  }

  async verifyProductOpens(productId, categoryId) {
    await this.openProduct(productId, categoryId);
    await expect(this.page).toHaveURL(/\/product\//);
    await expect(this.addToCartBtn).toBeVisible();
  }

  async verifyProductBlocked(productId, categoryId) {
    await this.openProduct(productId, categoryId);
    await expect(this.page).toHaveURL(new RegExp(`/merchant/${this.merchantId}`));
    await expect(this.addToCartBtn).toBeHidden();
  }

  async addProductToCart(productId, categoryId, productName) {
    await this.verifyProductOpens(productId, categoryId);
    await this.addToCartBtn.click();
    await this.page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    if (productName) {
      // The cart is saved on the server; check it from a fresh page.
      await expect(async () => {
        await this.openCart();
        await expect(this.cartItem(productName)).toBeVisible({ timeout: 10_000 });
      }).toPass({ timeout: 60_000 });
      await this.closeCart();
    }
  }

  // ---------------------------------------------------------------------------
  // Search
  // ---------------------------------------------------------------------------

  // Types in the header search and returns whether the product is among the
  // results of the search-products call the search box makes.
  async searchShows(text, productName) {
    await this.openHome();
    const response = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        /search-products/.test(res.url()) &&
        (res.request().postData() || "").includes(text),
      { timeout: 30_000 },
    );
    await this.searchInput.click();
    await this.searchInput.pressSequentially(text, { delay: 80 });
    const body = await (await response).text();
    const titles = [...body.matchAll(/"title":"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
    return titles.includes(productName);
  }

  // Search is backed by an index that can lag a few minutes behind a save on
  // Live.
  async verifyInSearch(text, productName, shown, timeout = 300_000) {
    await expect
      .poll(() => this.searchShows(text, productName), {
        timeout,
        intervals: [5_000, 10_000, 20_000],
        message: `"${productName}" ${shown ? "shown" : "hidden"} in search for "${text}"`,
      })
      .toBe(shown);
  }

  // ---------------------------------------------------------------------------
  // Cart
  // ---------------------------------------------------------------------------

  async openCart() {
    await this.openHome();
    await this.openCartBtn.click();
    await expect(this.page.getByText("Your cart", { exact: true })).toBeVisible();
    await expect(this.page.getByText(/Loading your cart/i)).toBeHidden({ timeout: 30_000 });
  }

  async closeCart() {
    await this.page.keyboard.press("Escape");
  }

  async clearCart() {
    await this.openCart();
    const remove = this.page.getByRole("button", { name: /^Remove .* from cart$/ }).first();
    for (let i = 0; i < 10 && (await remove.isVisible().catch(() => false)); i++) {
      const before = await this.page.getByRole("button", { name: /^Remove .* from cart$/ }).count();
      await remove.click();
      await expect(this.page.getByRole("button", { name: /^Remove .* from cart$/ })).toHaveCount(
        before - 1,
      );
    }
    await this.closeCart();
  }

  cartItem(productName) {
    return this.page.getByRole("button", { name: `Remove ${productName} from cart` });
  }

  // ---------------------------------------------------------------------------
  // Checkout
  // ---------------------------------------------------------------------------

  // Cart drawer → step 1 → step 2 → "Payment & fulfillment".
  async goToPayment() {
    await this.openCart();
    await expect(this.page.getByRole("button", { name: /^Remove .* from cart$/ }).first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(this.continueToCheckoutLink).not.toHaveAttribute("aria-disabled", "true");
    await this.continueToCheckoutLink.click();
    await expect(this.proceedToCheckoutBtn.or(this.popupOkBtn).first()).toBeVisible({
      timeout: 60_000,
    });
    if (await this.popupOkBtn.isVisible().catch(() => false)) await this.popupOkBtn.click();
    await this.dismissPopups();
    await expect(async () => {
      if (await this.proceedToCheckoutBtn.isVisible()) await this.proceedToCheckoutBtn.click();
      await expect(this.paymentHeading).toBeVisible({ timeout: 5_000 });
    }).toPass({ timeout: 60_000 });
    await this.dismissPopups();
  }

  // ---------------------------------------------------------------------------
  // Coupons (payment page)
  // ---------------------------------------------------------------------------

  // Applies a coupon code on the payment page. Returns the check_coupon body,
  // the note under the coupon box and the "Coupon Discount" line ("" when no
  // discount was given).
  async applyCoupon(code) {
    const couponBox = this.page.getByPlaceholder("Enter Coupon Code");
    const response = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && /check_coupon/.test(res.url()),
      { timeout: 30_000 },
    );
    await couponBox.fill(code);
    await this.page.getByRole("button", { name: /apply/i }).first().click();
    const body = await (await response).json();
    await this.page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const text = await this.page.locator("body").innerText();
    const note = (text.split("Do you have any discount code?")[1] || "")
      .split("Use Loyalty")[0]
      .replace("Only one discount code per order can be applied.", "")
      .replace("View All Coupons", "")
      .replace(/\s+/g, " ")
      .trim();
    const discount = (text.match(/Coupon Discount\s*\n?\s*-\s*\$\s*([\d.]+)/) || [])[1] || "";
    return { body, note, discount };
  }

  // Applies a coupon from the "View All Coupons" list on the payment page
  // (tick its box, then Apply). Returns the check_coupon body and the
  // "Coupon Discount" line ("" when no discount was given).
  async applyCouponFromList(code) {
    await this.page.getByText("View All Coupons", { exact: true }).first().click();
    const box = this.page.locator(`input.available-coupons-checkbox[value="${code}"]`);
    await expect(box, `${code} in the coupon list`).toBeVisible({ timeout: 30_000 });
    await box.check({ force: true });
    const response = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && /check_coupon/.test(res.url()),
      { timeout: 30_000 },
    );
    await this.page.getByRole("button", { name: "Apply", exact: true }).last().click();
    const body = await (await response).json();
    await this.page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const text = await this.page.locator("body").innerText();
    const discount = (text.match(/Coupon Discount\s*\n?\s*-\s*\$\s*([\d.]+)/) || [])[1] || "";
    return { body, discount };
  }

  // Takes an applied coupon off, or clears the coupon box.
  async removeCoupon() {
    const remove = this.page.getByText("Remove", { exact: true }).first();
    if (await remove.isVisible().catch(() => false)) {
      await remove.click();
      await expect(this.page.getByText(/Coupon Discount/)).toBeHidden({ timeout: 15_000 });
    } else {
      await this.page.getByPlaceholder("Enter Coupon Code").fill("");
    }
  }

  // Dollar amount of a line in the payment page's order summary, e.g.
  // summaryAmount("Tax"). `label` is a regex source matched at the start of a
  // line, so "Total" does not match "Sub Total". Returns the last match, or
  // null when the line is not shown.
  async summaryAmount(label) {
    const text = await this.page.locator("body").innerText();
    const pattern = new RegExp(`(?:^|\\n)[ \\t]*${label}[ \\t]*:?\\s*-?\\s*\\$\\s*([\\d,]+\\.\\d{2})`, "gi");
    const matches = [...text.matchAll(pattern)];
    if (!matches.length) return null;
    return Number(matches[matches.length - 1][1].replace(/,/g, ""));
  }

  // Order total on the payment page.
  async orderTotal() {
    const total = await this.summaryAmount("(?:Grand\\s+)?Total");
    expect(total, "order total shown on the payment page").not.toBeNull();
    return total;
  }

  // Codes listed in the store's Coupons popup (List Online coupons).
  async listedCouponCodes() {
    const response = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && /coupon_list/.test(res.url()),
      { timeout: 30_000 },
    );
    await this.openHome();
    await this.storeNavigation.getByRole("button", { name: "Coupons" }).click();
    const body = await (await response).json();
    const popup = this.page.getByRole("dialog").last();
    await expect(popup).toBeVisible();
    const popupText = await popup.innerText();
    await this.page.keyboard.press("Escape");
    return { api: (body.result || []).map((c) => c.name), popupText };
  }

  // Adds one product with the given quantity from its product page.
  async addProductQuantity(productId, categoryId, quantity) {
    await this.verifyProductOpens(productId, categoryId);
    await this.page.waitForTimeout(2_000);
    const increase = this.page.getByRole("button", { name: "Increase quantity" });
    const shown = increase.locator("xpath=..");
    // A click made while the page is still settling can be lost, so click
    // again until the quantity moves (never past the next value).
    for (let i = 1; i < quantity; i++) {
      await expect(async () => {
        if ((await shown.innerText()).trim() === String(i)) await increase.click();
        await expect(shown).toHaveText(String(i + 1), { timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
    }
    await this.addToCartBtn.click();
    await this.page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  }

  // Cash and Pickup Now when offered; otherwise (or with later=true) Pickup
  // Later with the first open date and time slot.
  async chooseCashPickup({ later = false } = {}) {
    await this.cashOption.click();
    const pickupNow = this.page.getByText("Pickup Now", { exact: true });
    const pickupLater = this.page.getByText("Pickup Later", { exact: true });
    if (!later && (await pickupNow.isVisible().catch(() => false))) {
      await pickupNow.click();
      return;
    }
    if (await pickupLater.isVisible().catch(() => false)) await pickupLater.click();
    if (await this.pickupDateInput.isVisible().catch(() => false)) {
      await this.pickupDateInput.click();
      await this.page.locator("button[role=gridcell]:not([disabled])").first().click();
      await expect(this.pickupDateInput).not.toHaveValue(/^$|MM\/DD\/YYYY/);
      await this.pickupTimeSelect.click();
      await this.page
        .locator('ul[role=listbox] li[data-value]:not([data-value=""]):not([aria-disabled="true"])')
        .first()
        .click();
      await expect(this.page.locator('input[name="pickuptime"]')).not.toHaveValue("");
    }
  }

  // Clicks Place order and waits for the order to be accepted or refused.
  // Returns { orderId, invalidProducts, ... }.
  //
  // A click made while the payment page is still loading can pass the cart
  // checks yet never send the order (no saveOrder call, no message). So the
  // click waits for the page to settle, and is repeated if no order was sent;
  // that is safe because nothing was saved by the first click.
  async placeOrder({ attempts = 3 } = {}) {
    const posts = [];
    const logPost = (res) => {
      if (res.request().method() === "POST") posts.push(`${res.url().split("/").pop()} ${res.status()}`);
    };
    this.page.on("response", logPost);
    let saveResponse = null;
    let verified = null;
    let invalidProducts = [];
    for (let attempt = 1; attempt <= attempts && !saveResponse; attempt++) {
      await this.page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      const validate = this.page.waitForResponse(
        (res) => res.request().method() === "POST" && /validateProductOrderMethod/.test(res.url()),
        { timeout: 60_000 },
      );
      const saved = this.page
        .waitForResponse(
          (res) => res.request().method() === "POST" && /Process_order_online\/saveOrder/.test(res.url()),
          { timeout: 25_000 },
        )
        .catch(() => null);
      const cartCheck = this.page
        .waitForResponse(
          (res) => res.request().method() === "POST" && /verify_cart_quantity/.test(res.url()),
          { timeout: 30_000 },
        )
        .then((res) => res.json())
        .catch(() => null);
      await this.placeOrderBtn.click();
      const validateBody = await (await validate).json();
      invalidProducts = (validateBody.invalidProducts || []).map(String);
      if (invalidProducts.length) {
        this.page.off("response", logPost);
        return { orderId: null, invalidProducts, posts };
      }
      saveResponse = await saved;
      verified = await cartCheck;
      if (!saveResponse && (await this.placeOrderBtn.isVisible().catch(() => false)) === false) {
        // Left the payment page without an order call we saw: stop retrying.
        break;
      }
    }
    this.page.off("response", logPost);
    const body = saveResponse ? await saveResponse.json().catch(() => ({})) : {};
    return {
      orderId: body?.result?.order_id || null,
      invalidProducts,
      body,
      posts,
      cartCheck: verified,
      screenText: saveResponse
        ? ""
        : (await this.page.locator("body").innerText()).split("Pickup Option")[1]?.slice(0, 1200),
    };
  }
}
