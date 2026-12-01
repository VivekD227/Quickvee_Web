import { expect } from "@playwright/test";
import { webBaseUrl } from "../utilities/baseUrl";

// Merchant panel > Customer Management > Customers. Covers finding a customer
// and changing their "Online Ordering Access" (used by stores that allow
// online ordering for approved customers only).

const ACCESS_API = /Customer_merchant_api\/update_customer_approval_status/;

// Dialog option → approval_status the API reports and the badge on the card.
export const ONLINE_ACCESS = {
  pickupAndDelivery: { option: "Pickup & Delivery", status: "1", badge: "Approved" },
  pickupOnly: { option: "Pickup only", status: "2", badge: "Approved · Pickup" },
  deliveryOnly: { option: "Delivery only", status: "3", badge: "Approved · Delivery" },
  unapproved: { option: "Unapprove", status: "4", badge: "Unapproved" },
};

export class CustomerManagement {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.url = `${webBaseUrl}/merchants/customer-management`;
    this.searchInput = page.getByPlaceholder("Search customers by phone number, name, email");
    this.pendingApprovalsBtn = page.getByRole("button", { name: /Pending Approvals/ });
    this.accessDialog = page.getByRole("dialog", { name: /Online Ordering Access/ });
  }

  async open() {
    await this.page.goto(this.url, { waitUntil: "domcontentloaded" });
    await expect(this.searchInput).toBeVisible({ timeout: 60_000 });
  }

  // The customer card holding this email (one card per customer).
  card(email) {
    return this.page
      .locator("div")
      .filter({ has: this.page.getByText(email, { exact: true }) })
      .filter({ has: this.page.getByRole("button", { name: "More options" }) })
      .last();
  }

  async search(email) {
    await this.searchInput.fill(email);
    await expect(this.card(email)).toBeVisible({ timeout: 60_000 });
  }

  // The customer list can lag a little behind a save, so reload until the
  // card shows the new badge.
  async verifyBadge(email, access) {
    await expect(async () => {
      await this.open();
      await this.search(email);
      await expect(this.card(email).getByText(access.badge, { exact: true })).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 90_000 });
  }

  // Sets the customer's online ordering access. Returns the API body, or null
  // when the customer already had that access (Save stays disabled then).
  async setOnlineAccess(email, access) {
    await this.open();
    await this.search(email);
    await this.card(email).getByRole("button", { name: "More options" }).click();
    await this.page.getByRole("menuitem", { name: "Online Ordering Access" }).click();
    await expect(this.accessDialog).toBeVisible();

    const radio = this.accessDialog.getByRole("radio", { name: new RegExp(`^${escapeRegExp(access.option)}`) });
    if (await radio.isChecked()) {
      await this.accessDialog.getByRole("button", { name: "Cancel" }).click();
      return null;
    }
    await radio.check();
    const response = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && ACCESS_API.test(res.url()),
      { timeout: 60_000 },
    );
    await this.accessDialog.getByRole("button", { name: "Save" }).click();
    const body = await (await response).json();
    expect(body.status, JSON.stringify(body)).toBe(true);
    expect(body.approval_status).toBe(access.status);
    await expect(this.accessDialog).toBeHidden();
    return body;
  }
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
