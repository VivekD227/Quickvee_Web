import { expect } from "@playwright/test";
import { webBaseUrl } from "../utilities/baseUrl";

// Promotions > Coupons > Item Coupon in the merchant panel.
//
// Two kinds of item coupon:
//   Universal     - a percentage off any item in the cart.
//   Specific Item - an amount or percentage off the products picked with
//                   "Add Products +"; optional per-product minimum quantity
//                   ("Quantity based Items").
// Money and percentage inputs fill from the right like a till ("1500" is
// 15.00), so values are typed as plain digits.

const LIST_URL = `${webBaseUrl}/merchants/promotions/coupons/item-coupons`;
const ADD_URL = /\/merchants\/promotions\/coupons\/item-coupons\/add/;
const EDIT_URL = /\/item-coupons\/edit-item-coupons\/\d+/;
const PRODUCT_LIST_API = /product_list_with_deal/;
const ADD_API = /Couponapi_live\/add_coupon/;

export class ItemCoupons {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.addItemCouponBtn = page
      .getByRole("button", { name: /Add Item Coupon/ })
      .or(page.getByRole("link", { name: /Add Item Coupon/ }));
    this.universalCard = page.getByRole("heading", { name: "Universal Coupon" });
    this.specificCard = page.getByRole("heading", { name: "Specific Item Coupon" });
    // The code box has no accessible name; it follows the "Coupon Code" label.
    this.codeInput = page.getByText("Coupon Code", { exact: true }).locator("xpath=following::input[1]");
    this.descriptionInput = page.getByRole("textbox", { name: "Description" });
    this.percentInput = page.getByRole("textbox", { name: /Enter Discount Percentage/ });
    this.amountInput = page.getByRole("textbox", { name: "Enter Discount Amount" });
    this.amountTypeBtn = page.getByText("Amount ($)", { exact: true });
    this.percentTypeBtn = page.getByText("Percentage (%)", { exact: true });
    this.minQtyInput = page.getByRole("textbox", { name: "Minimum Quantity" });
    this.startDateInput = page.getByRole("textbox", { name: "Start Date" });
    this.endDateInput = page.getByRole("textbox", { name: "End Date" });
    this.combineToggleLabel = page.getByText("Combine with other Discounts", { exact: true });
    this.qtyBasedLabel = page.getByText("Quantity based Items", { exact: true });
    this.altriaLabel = page.getByText("Altria Funded Discount", { exact: true });
    // Toggle order on the Specific Item form: Combine, Quantity based, Altria.
    this.qtyBasedToggle = page.getByRole("checkbox").nth(1);
    this.addProductsBtn = page.getByText("Add Products +");
    this.addBtn = page.getByRole("button", { name: "Add", exact: true });
    this.saveBtn = page.getByRole("button", { name: "Save", exact: true });
    this.picker = page.getByRole("dialog", { name: "Add products to coupon" });
    this.pickerSearch = this.picker.getByRole("textbox", { name: /Search product/ });
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  async openList() {
    await this.page.goto(LIST_URL, { waitUntil: "domcontentloaded" });
    await expect(this.addItemCouponBtn.first()).toBeVisible({ timeout: 90_000 });
  }

  async openAddForm(type = "universal") {
    await this.openList();
    await this.addItemCouponBtn.first().click();
    await expect(this.page).toHaveURL(ADD_URL);
    await expect(this.specificCard).toBeVisible({ timeout: 60_000 });
    if (type === "specific") await this.specificCard.click();
    await expect(type === "specific" ? this.amountInput : this.percentInput).toBeVisible();
  }

  // The list card for a coupon code (holds its type, dates and the icons).
  card(code) {
    return this.page
      .locator("div")
      .filter({ has: this.page.getByText(code, { exact: true }) })
      .filter({ hasText: "Coupon Type" })
      .last();
  }

  // ---------------------------------------------------------------------------
  // Form
  // ---------------------------------------------------------------------------

  static formatDate(date) {
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${m}/${d}/${date.getFullYear()}`;
  }

  static dayFromToday(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return ItemCoupons.formatDate(date);
  }

  async setDates(start, end) {
    await this.startDateInput.fill(start);
    await this.endDateInput.fill(end);
    await this.endDateInput.press("Tab");
  }

  // Types digits into a right-filling money/percent box ("1000" -> 10.00).
  async typeMoney(input, digits) {
    await input.click();
    await input.press("Control+a");
    await input.press("Backspace");
    await input.pressSequentially(digits, { delay: 60 });
    await input.press("Tab");
  }

  // Opens the picker, finds the product, checks it is in no other deal (the
  // coupon would take it over), selects it and adds it to the coupon.
  async addProduct(search, title) {
    await this.addProductsBtn.click();
    await expect(this.picker).toBeVisible({ timeout: 30_000 });
    const response = this.page.waitForResponse(
      (res) =>
        PRODUCT_LIST_API.test(res.url()) && (res.request().postData() || "").includes(search),
      { timeout: 60_000 },
    );
    await this.pickerSearch.fill(search);
    const body = await (await response).json();
    const row = (body.data || []).find((p) => p.product_title === title);
    expect(row, `${title} found by "${search}"`).toBeTruthy();
    expect(row.is_in_deal, `${title} must not be in another deal`).toBe("0");
    await this.picker.getByRole("button", { name: new RegExp(`^${title}`) }).first().click();
    await this.picker.getByRole("button", { name: /^Add 1 product$/ }).click();
    await expect(this.picker).toBeHidden();
    return row;
  }

  // A product added to the coupon (with its "Min Qty" box when the coupon is
  // quantity based).
  productChip(title) {
    return this.page
      .locator("div")
      .filter({ hasText: title })
      .filter({ has: this.page.getByPlaceholder("Min Qty") })
      .last();
  }

  // Clicks Add and returns the add_coupon API body (null when the form
  // refused before calling the API).
  async submitAdd() {
    const response = this.page
      .waitForResponse((res) => res.request().method() === "POST" && ADD_API.test(res.url()), {
        timeout: 8_000,
      })
      .catch(() => null);
    await this.addBtn.click();
    const res = await response;
    return res ? res.json() : null;
  }

  async expectRefused(...messages) {
    const body = await this.submitAdd();
    expect(body, "the form must not call add_coupon").toBeNull();
    await expect(this.page).toHaveURL(ADD_URL);
    for (const message of messages) {
      await expect(this.page.getByText(message, { exact: true }).first()).toBeVisible();
    }
  }

  async expectAdded(code) {
    const body = await this.submitAdd();
    expect(body?.status, JSON.stringify(body)).toBe(true);
    await expect(this.page).toHaveURL(new RegExp(`${LIST_URL.replace(webBaseUrl, "")}/?$`), {
      timeout: 60_000,
    });
    await expect(this.card(code)).toBeVisible({ timeout: 60_000 });
  }

  // ---------------------------------------------------------------------------
  // Edit / delete
  // ---------------------------------------------------------------------------

  async openEdit(code) {
    await this.openList();
    await this.page
      .getByText(code, { exact: true })
      .locator("xpath=following::a[contains(@href,'edit-item-coupons')][1]")
      .click();
    await expect(this.page).toHaveURL(EDIT_URL);
    await expect(this.saveBtn).toBeVisible({ timeout: 60_000 });
  }

  deleteIcon(code) {
    return this.page.getByText(code, { exact: true }).locator("xpath=following::img[@alt='delete'][1]");
  }

  async clickDelete(code) {
    await this.deleteIcon(code).click();
    await expect(this.page.getByRole("button", { name: "Delete", exact: true })).toBeVisible();
  }

  async deleteCoupon(code) {
    await this.openList();
    await this.clickDelete(code);
    await this.page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(this.page.getByText(code, { exact: true })).toHaveCount(0, { timeout: 30_000 });
  }

  // Cards render after the list call, so the API decides whether the coupon
  // still exists.
  async deleteIfPresent(code) {
    const listPromise = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && /get_coupon_list/.test(res.url()),
      { timeout: 90_000 },
    );
    await this.openList();
    const body = await (await listPromise).json().catch(() => null);
    if (body && !(body.data ?? []).some((c) => c.name === code)) return;
    await expect(this.page.getByText(code, { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await this.deleteCoupon(code);
  }
}
