import { test, expect } from "@playwright/test";
import { EmployeeManagement } from "../../pageObjects/EmployeeManagement";
import { AddEmployee } from "../../pageObjects/AddEmployee";
import { LoginPage } from "../../pageObjects/LoginPage";
import { Dashboard } from "../../pageObjects/Dashboard";
import { navigateToLoginPage } from "../../utilities/helper/navigationHelper";
import routes from "../../utilities/routes.js";
import { envName } from "../../utilities/baseUrl.js";
import { EmployeeApi, parseForm } from "../../utilities/helper/employeeApi.js";

// TS Employee Code / Location Code for an employee assigned to two stores of
// one merchant (QA: Chain Smoker and Gang Smoker). The codes belong to the
// employee, so both stores show the same values, an edit from either store
// shows in the other, and taking a store away keeps the codes.
//
// QA only for now. Credentials come from the environment only:
//   QV_ENV=qa QV_MS_USER=... QV_MS_PASS=... npx playwright test tests/employeeCodesMultiStore.spec.js

const randomAlpha = (length = 8) =>
  Array.from({ length }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join("");
const randomPin = () => String(1000 + Math.floor(Math.random() * 9000));

test.describe("Employee codes across stores", () => {
  test.skip(envName !== "qa", "On QA only until the feature goes live (QV_ENV=qa)");
  test.skip(!process.env.QV_MS_USER || !process.env.QV_MS_PASS, "Set QV_MS_USER and QV_MS_PASS for the multi-store login");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  const stamp = Date.now();
  const email = `tscodems${stamp}@test.com`;
  const first = { ts_emp_code: `TS-MS-${stamp}`, location_code: `LOC-MS-${stamp}` };
  const second = { ts_emp_code: `TS-GANG-${stamp}`, location_code: `LOC-GANG-${stamp}` };
  // One logged-in session per store: { context, page, em, add, api }.
  const chain = {};
  const gang = {};
  let chainStore; // { name, merchant_id }
  let gangStore;
  let employeeId;

  async function login(side, storeLogin, browser) {
    side.context = await browser.newContext();
    side.page = await side.context.newPage();
    side.page.setDefaultNavigationTimeout(90_000);
    side.em = new EmployeeManagement(side.page);
    side.add = new AddEmployee(side.page);
    side.api = new EmployeeApi(side.page);
    const sessionReady = side.api.watchSession();
    await navigateToLoginPage(side.page);
    await new LoginPage(side.page).login(storeLogin, process.env.QV_MS_USER, process.env.QV_MS_PASS);
    await side.page.waitForURL(/\/merchants\/dashboard/, { timeout: 90_000 });
    await side.page.waitForTimeout(5_000);
    const dashboard = new Dashboard(side.page);
    await dashboard.menuClick();
    await dashboard.employeeClick();
    await dashboard.manage_employeeClick();
    await expect(side.em.searchBar).toBeVisible({ timeout: 30_000 });
    await sessionReady;
  }

  const tsInput = (side) => side.add.modal.getByPlaceholder("TS Employee Code");
  const locationInput = (side) => side.add.modal.getByPlaceholder("Location Code");

  async function openEdit(side) {
    if (await side.add.modal.isVisible().catch(() => false)) await side.add.cancelButton.click();
    await side.em.search(email);
    const card = side.em.getEmployeeCard(email);
    await expect(card).toBeVisible({ timeout: 30_000 });
    for (let attempt = 0; ; attempt++) {
      await card.getByRole("button", { name: /Edit/i }).click();
      try {
        await expect(side.add.modal.getByPlaceholder("Email")).toHaveValue(email, { timeout: 30_000 });
        return;
      } catch (error) {
        if (attempt === 1) throw error;
        await side.page.keyboard.press("Escape");
      }
    }
  }

  const assignedIds = (employee) => String(employee.assigned_store || "").split(",").filter(Boolean).sort();

  test.beforeAll(
    async ({ browser }) => {
      test.setTimeout(300_000);
      await login(chain, "chain", browser);
      await login(gang, "gang", browser);
      const stores = await chain.api.stores();
      chainStore = stores.find((s) => /chain/i.test(s.name));
      gangStore = stores.find((s) => /gang/i.test(s.name));
      expect(chainStore, `stores: ${JSON.stringify(stores)}`).toBeTruthy();
      expect(gangStore, `stores: ${JSON.stringify(stores)}`).toBeTruthy();
    },
    { timeout: 300_000 },
  );

  test.afterAll(async () => {
    test.setTimeout(120_000);
    // This spec's employees (a retried run leaves one behind too).
    const ours = (await chain.api?.search("tscodems").catch(() => [])) || [];
    for (const emp of ours) await chain.api.deleteEmployee(emp.id).catch(() => {});
    await chain.context?.close();
    await gang.context?.close();
  });

  test("An employee assigned to both stores is saved with both codes", async () => {
    const { add, em } = chain;
    await em.addEmployeeClick();
    await add.fillAllRequiredFields({
      firstName: randomAlpha(), lastName: "MultiStore", email, pin: randomPin(), role: "Cashier",
      store: chainStore.name, password: add.validPasswordSample,
    });
    await add.selectStore(gangStore.name);
    await add.verifySelectedStoreDisplayed(chainStore.name);
    await add.verifySelectedStoreDisplayed(gangStore.name);
    await tsInput(chain).fill(first.ts_emp_code);
    await locationInput(chain).fill(first.location_code);

    const res = await add.submitAndWaitForAddEmployeeApi();
    const body = await add.expectAddEmployeeApiSuccess(res);
    const sent = parseForm(res.request().postData());
    expect(sent.assigned_stores.split(",").sort()).toEqual([chainStore.merchant_id, gangStore.merchant_id].sort());
    expect(body.inserted_data).toMatchObject(first);
    employeeId = body.inserted_data.id;
  });

  test("Both stores show the same codes", async () => {
    const fromChain = await chain.api.getEmployee(employeeId);
    expect(fromChain).toMatchObject(first);
    expect(assignedIds(fromChain)).toEqual([chainStore.merchant_id, gangStore.merchant_id].sort());

    const [row] = await gang.api.search(email);
    expect(row, `${email} in Gang Smoker's list`).toMatchObject({ id: String(employeeId), ...first });
    expect(await gang.api.getEmployee(employeeId)).toMatchObject(first);

    await openEdit(gang);
    await expect(tsInput(gang)).toHaveValue(first.ts_emp_code);
    await expect(locationInput(gang)).toHaveValue(first.location_code);
    await gang.add.cancelButton.click();
  });

  test("An edit from Gang Smoker shows in Chain Smoker", async () => {
    await openEdit(gang);
    await tsInput(gang).fill(second.ts_emp_code);
    await locationInput(gang).fill(second.location_code);
    const saved = gang.page.waitForRequest((r) => r.url() === routes.API_URL.addEmployee_URL);
    await gang.em.saveEmployeeEdit();
    expect(parseForm((await saved).postData())).toMatchObject(second);

    expect(await chain.api.getEmployee(employeeId)).toMatchObject(second);
    await chain.page.reload();
    await expect(chain.em.searchBar).toBeVisible({ timeout: 30_000 });
    await openEdit(chain);
    await expect(tsInput(chain)).toHaveValue(second.ts_emp_code);
    await expect(locationInput(chain)).toHaveValue(second.location_code);
    await chain.add.cancelButton.click();
  });

  test("Taking Gang Smoker away keeps the codes", async () => {
    await openEdit(chain);
    await chain.add.removeSelectedStore(gangStore.name);
    await expect(chain.add.modal.getByText(gangStore.name, { exact: true })).toBeHidden();
    const saved = chain.page.waitForRequest((r) => r.url() === routes.API_URL.addEmployee_URL);
    await chain.em.saveEmployeeEdit();
    const sent = parseForm((await saved).postData());
    expect(sent.assigned_stores).toBe(chainStore.merchant_id);
    expect(sent).toMatchObject(second);

    const stored = await chain.api.getEmployee(employeeId);
    expect(stored).toMatchObject(second);
    expect(assignedIds(stored)).toEqual([chainStore.merchant_id]);
    // Gang Smoker's session still reads the same codes.
    expect(await gang.api.getEmployee(employeeId)).toMatchObject(second);
  });
});
