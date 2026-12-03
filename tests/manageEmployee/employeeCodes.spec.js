import { test, expect } from "@playwright/test";
import { EmployeeManagement } from "../../pageObjects/EmployeeManagement";
import { AddEmployee } from "../../pageObjects/AddEmployee";
import { LoginPage } from "../../pageObjects/LoginPage";
import { Dashboard } from "../../pageObjects/Dashboard";
import { navigateToLoginPage } from "../../utilities/helper/navigationHelper";
import merchants from "../../api/testData/merchants.json";
import routes from "../../utilities/routes.js";
import { envName } from "../../utilities/baseUrl.js";
import { EmployeeApi, parseForm } from "../../utilities/helper/employeeApi.js";

// RNR requirement: two optional employee profile fields, "TS Employee Code"
// (ts_emp_code) and "Location Code" (location_code), max 100 characters.
// The form cases go through the Add / Edit Employee modal; the API cases call
// the same endpoints the app uses (addEdit_employee, getEmployeeByEmpid,
// employee_list, employee_list_v2, deleted_employee_list) with the session the
// UI login created. (Tip Report cases come later.)
//
// QA only for now (QV_ENV=qa). Employees it creates are deleted at the end.

const STORE = "Test Automation";
const PASSWORD = "Vivek@123";

const randomAlpha = (length = 8) =>
  Array.from({ length }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join("");
const randomPin = () => String(1000 + Math.floor(Math.random() * 9000));

test.describe("Employee TS Employee Code and Location Code", () => {
  test.skip(envName !== "qa", "On QA only until the feature goes live (QV_ENV=qa)");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  let context;
  let page;
  let em;
  let add;
  let api; // employee endpoints with the UI session
  let session; // token_id, login_type, ... sent with every call
  let addTemplate; // the add request the form sent (C1)
  const created = []; // { id, email, pin, f_name }
  const stamp = Date.now();

  const post = (url, fields) => api.post(url, fields);
  const getEmployee = (id) => api.getEmployee(id);

  // Adds an employee through the API. `codes` holds ts_emp_code /
  // location_code; a key left out is not sent at all.
  async function addViaApi(codes = {}, extra = {}) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const emp = { f_name: randomAlpha(), email: `tscodeapi${Date.now()}${attempt}@test.com`, pin: randomPin() };
      const fields = { ...addTemplate, ...emp, l_name: "Codes", ...extra };
      delete fields.ts_emp_code;
      delete fields.location_code;
      Object.assign(fields, codes);
      const body = await post(routes.API_URL.addEmployee_URL, fields);
      if (!body.status && /pin/i.test(body.message || "")) continue; // PIN taken: try another
      if (body.status) created.push({ id: body.inserted_data.id, ...emp, email: extra.email || emp.email, pin: extra.pin || emp.pin });
      return body;
    }
    throw new Error("could not find a free PIN");
  }

  // Edits an employee through the API, sending its current details.
  async function editViaApi(emp, codes = {}) {
    const fields = { ...addTemplate, employee_id: String(emp.id), f_name: emp.f_name, l_name: "Codes", email: emp.email, pin: emp.pin };
    delete fields.ts_emp_code;
    delete fields.location_code;
    Object.assign(fields, codes);
    return post(routes.API_URL.addEmployee_URL, fields);
  }

  async function openManageEmployees() {
    const dashboard = new Dashboard(page);
    await dashboard.menuClick();
    await dashboard.employeeClick();
    await dashboard.manage_employeeClick();
    await expect(em.searchBar).toBeVisible({ timeout: 30_000 });
  }

  async function openEdit(email, tab = { page, em, add }) {
    if (await tab.add.modal.isVisible().catch(() => false)) await tab.add.cancelButton.click();
    await tab.em.search(email);
    const card = tab.em.getEmployeeCard(email);
    await expect(card).toBeVisible({ timeout: 30_000 });
    // The edit modal opens once getEmployeeByEmpid answers, which is slow on
    // QA at times: wait for the employee's email in the form, click again if
    // the modal never opened.
    for (let attempt = 0; ; attempt++) {
      await card.getByRole("button", { name: /Edit/i }).click();
      try {
        await expect(tab.add.modal.getByPlaceholder("Email")).toHaveValue(email, { timeout: 30_000 });
        break;
      } catch (error) {
        if (attempt === 1) throw error;
        await tab.page.keyboard.press("Escape");
      }
    }
  }

  const tsInput = () => add.modal.getByPlaceholder("TS Employee Code");
  const locationInput = () => add.modal.getByPlaceholder("Location Code");

  test.beforeAll(
    async ({ browser }) => {
      test.setTimeout(180_000);
      // Clipboard access for the paste case.
      context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
      page = await context.newPage();
      page.setDefaultNavigationTimeout(90_000);
      em = new EmployeeManagement(page);
      add = new AddEmployee(page);

      api = new EmployeeApi(page);
      const sessionReady = api.watchSession();
      await navigateToLoginPage(page);
      await new LoginPage(page).login(
        merchants.merchantLogin.storename,
        merchants.merchantLogin.username,
        merchants.merchantLogin.password,
      );
      await page.waitForURL(/\/merchants\/dashboard/, { timeout: 90_000 });
      await page.waitForTimeout(5_000);
      await openManageEmployees();
      session = await sessionReady;
    },
    { timeout: 180_000 },
  );

  test.afterAll(async () => {
    test.setTimeout(120_000);
    for (const emp of created) await api?.deleteEmployee(emp.id).catch(() => {});
    // Left behind by an earlier probe.
    for (const emp of (await api?.search("tscodeperm").catch(() => [])) || []) await api.deleteEmployee(emp.id).catch(() => {});
    await context?.close();
  });

  test("C1/A1 Add form: both codes are shown, optional, max 100, and saved", async () => {
    await em.addEmployeeClick();
    await expect(add.modal.getByText("TS Employee Code").first()).toBeVisible();
    await expect(add.modal.getByText("Location Code").first()).toBeVisible();
    await expect(tsInput()).toHaveAttribute("maxlength", "100");
    await expect(locationInput()).toHaveAttribute("maxlength", "100");

    const emp = { firstName: randomAlpha(), lastName: "Codes", email: `tscode${stamp}@test.com`, pin: randomPin(), role: "Cashier", store: STORE, password: PASSWORD };
    await add.fillAllRequiredFields(emp);
    await tsInput().fill("TS1001");
    await locationInput().fill("LOC-NY-01");
    const res = await add.submitAndWaitForAddEmployeeApi();
    const body = await add.expectAddEmployeeApiSuccess(res);

    const sent = parseForm(res.request().postData());
    expect(sent).toMatchObject({ ts_emp_code: "TS1001", location_code: "LOC-NY-01" });
    expect(body.inserted_data).toMatchObject({ ts_emp_code: "TS1001", location_code: "LOC-NY-01" });
    addTemplate = { ...sent };
    for (const k of Object.keys(session)) delete addTemplate[k];
    created.push({ id: body.inserted_data.id, f_name: emp.firstName, email: emp.email, pin: sent.pin, ui: true });
  });

  test("C1 Add form: an employee saves with both codes left empty", async () => {
    await em.addEmployeeClick();
    const emp = { firstName: randomAlpha(), lastName: "Codes", email: `tscodeempty${stamp}@test.com`, pin: randomPin(), role: "Cashier", store: STORE, password: PASSWORD };
    await add.fillAllRequiredFields(emp);
    const res = await add.submitAndWaitForAddEmployeeApi();
    const body = await add.expectAddEmployeeApiSuccess(res);
    expect(body.inserted_data.ts_emp_code ?? "").toBe("");
    expect(body.inserted_data.location_code ?? "").toBe("");
    created.push({ id: body.inserted_data.id, f_name: emp.firstName, email: emp.email, pin: parseForm(res.request().postData()).pin, ui: true });
  });

  test("C2 Edit form shows the saved codes, and empty fields (not 'null') when none are set", async () => {
    const [withCodes, withoutCodes] = created;
    await openEdit(withCodes.email);
    await expect(tsInput()).toHaveValue("TS1001");
    await expect(locationInput()).toHaveValue("LOC-NY-01");
    await add.cancelButton.click();

    await openEdit(withoutCodes.email);
    await expect(tsInput()).toHaveValue("");
    await expect(locationInput()).toHaveValue("");
    await add.cancelButton.click();
  });

  test("A3/C3 Edit form: a new TS code is saved and a cleared Location Code is emptied", async () => {
    const emp = created[0];
    await openEdit(emp.email);
    await tsInput().fill("TS2002");
    await locationInput().fill("");
    const saved = page.waitForRequest((r) => r.url() === routes.API_URL.addEmployee_URL);
    await em.saveEmployeeEdit();
    expect(parseForm((await saved).postData())).toMatchObject({ ts_emp_code: "TS2002", location_code: "" });

    const stored = await getEmployee(emp.id);
    expect(stored.ts_emp_code).toBe("TS2002");
    expect(stored.location_code ?? "").toBe("");

    await openEdit(emp.email);
    await expect(tsInput()).toHaveValue("TS2002");
    await expect(locationInput()).toHaveValue("");
    await add.cancelButton.click();
  });

  test("C4 Typing more than 100 characters stops at 100", async () => {
    await em.addEmployeeClick();
    for (const input of [tsInput(), locationInput()]) {
      await input.pressSequentially("X".repeat(105));
      await expect(input).toHaveValue("X".repeat(100));
    }
    await add.cancel();
  });

  test("A2 API add without the two keys saves both as null", async () => {
    const body = await addViaApi();
    expect(body.status, JSON.stringify(body).slice(0, 300)).toBeTruthy();
    expect(body.inserted_data.ts_emp_code).toBeNull();
    expect(body.inserted_data.location_code).toBeNull();
  });

  test("A4 API edit without the two keys keeps the old values", async () => {
    const body = await addViaApi({ ts_emp_code: "TS-KEEP", location_code: "LOC-KEEP" });
    const emp = created.at(-1);
    expect(body.inserted_data).toMatchObject({ ts_emp_code: "TS-KEEP", location_code: "LOC-KEEP" });
    const edit = await editViaApi(emp);
    expect(edit.status, JSON.stringify(edit)).toBeTruthy();
    expect(await getEmployee(emp.id)).toMatchObject({ ts_emp_code: "TS-KEEP", location_code: "LOC-KEEP" });
  });

  test("A3/A5 API edit sets new values, and empty strings clear them", async () => {
    const emp = created.at(-1);
    expect((await editViaApi(emp, { ts_emp_code: "TS-NEW", location_code: "LOC-NEW" })).status).toBeTruthy();
    expect(await getEmployee(emp.id)).toMatchObject({ ts_emp_code: "TS-NEW", location_code: "LOC-NEW" });

    expect((await editViaApi(emp, { ts_emp_code: "", location_code: "" })).status).toBeTruthy();
    const stored = await getEmployee(emp.id);
    expect(stored.ts_emp_code ?? "").toBe("");
    expect(stored.location_code ?? "").toBe("");
  });

  test("A6 Leading and trailing spaces are trimmed", async () => {
    const body = await addViaApi({ ts_emp_code: "  TS1  ", location_code: "  LOC1  " });
    expect(body.inserted_data).toMatchObject({ ts_emp_code: "TS1", location_code: "LOC1" });
    expect(await getEmployee(body.inserted_data.id)).toMatchObject({ ts_emp_code: "TS1", location_code: "LOC1" });
  });

  test("A7 Special characters and leading zeros are saved as sent", async () => {
    const body = await addViaApi({ ts_emp_code: "A-12/B#", location_code: "00045" });
    expect(body.status, JSON.stringify(body).slice(0, 300)).toBeTruthy();
    expect(await getEmployee(body.inserted_data.id)).toMatchObject({ ts_emp_code: "A-12/B#", location_code: "00045" });
  });

  test("A8 Two employees may share the same codes", async () => {
    const codes = { ts_emp_code: `TS-SAME-${stamp}`, location_code: `LOC-SAME-${stamp}` };
    const first = await addViaApi(codes);
    const second = await addViaApi(codes);
    expect(first.status && second.status).toBeTruthy();
    expect(await getEmployee(first.inserted_data.id)).toMatchObject(codes);
    expect(await getEmployee(second.inserted_data.id)).toMatchObject(codes);
  });

  test("A9 Exactly 100 characters are saved", async () => {
    const codes = { ts_emp_code: "T".repeat(100), location_code: "L".repeat(100) };
    const body = await addViaApi(codes);
    expect(body.status, JSON.stringify(body).slice(0, 300)).toBeTruthy();
    expect(await getEmployee(body.inserted_data.id)).toMatchObject(codes);
  });

  test("A10 101 characters through the API: refused or cut to 100, never stored as 101", async () => {
    const body = await addViaApi({ ts_emp_code: "T".repeat(101), location_code: "L".repeat(101) });
    if (!body.status) {
      console.log(`A10: refused — ${body.message}`);
      expect(body.message).toMatch(/Employee Not Created/i);
      return;
    }
    const stored = await getEmployee(body.inserted_data.id);
    console.log(`A10: saved — ts_emp_code length ${stored.ts_emp_code?.length}, location_code length ${stored.location_code?.length}`);
    expect(stored.ts_emp_code.length).toBeLessThanOrEqual(100);
    expect(stored.location_code.length).toBeLessThanOrEqual(100);
  });

  test("A11 Regression: duplicate email and duplicate PIN are still refused", async () => {
    const existing = created[0];
    const dupEmail = await addViaApi({}, { email: existing.email });
    expect(dupEmail.status, `duplicate email: ${JSON.stringify(dupEmail).slice(0, 200)}`).toBeFalsy();
    const dupPin = await post(routes.API_URL.addEmployee_URL, {
      ...addTemplate, f_name: randomAlpha(), l_name: "Codes", email: `tscodepin${Date.now()}@test.com`, pin: existing.pin,
    });
    if (dupPin.status) created.push({ id: dupPin.inserted_data.id });
    expect(dupPin.status, `duplicate PIN: ${JSON.stringify(dupPin).slice(0, 200)}`).toBeFalsy();
  });

  test("Editing only other fields on the form keeps both codes", async () => {
    const codes = { ts_emp_code: `TS-KEEPUI-${stamp}`, location_code: `LOC-KEEPUI-${stamp}` };
    await addViaApi(codes);
    const emp = created.at(-1);

    await openEdit(emp.email);
    await expect(tsInput()).toHaveValue(codes.ts_emp_code);
    await expect(locationInput()).toHaveValue(codes.location_code);
    await add.setLastNameValue("Renamed");
    await add.setPhoneValue("9876543210");
    const saved = page.waitForRequest((r) => r.url() === routes.API_URL.addEmployee_URL);
    await em.saveEmployeeEdit();
    expect(parseForm((await saved).postData())).toMatchObject(codes);
    expect(await getEmployee(emp.id)).toMatchObject({ ...codes, l_name: "Renamed", phone: "9876543210" });
  });

  test("Pasting more than 100 characters keeps the first 100", async () => {
    if (await add.modal.isVisible().catch(() => false)) await add.cancelButton.click();
    await em.addEmployeeClick();
    const text = `${"P".repeat(100)}EXTRA`;
    for (const input of [tsInput(), locationInput()]) {
      await page.evaluate((t) => navigator.clipboard.writeText(t), text);
      await input.click();
      await page.keyboard.press("Control+V");
      await expect(input).toHaveValue("P".repeat(100));
    }
    await add.cancel();
  });

  test("Restoring a deleted employee brings both codes back", async () => {
    const codes = { ts_emp_code: `TS-RESTORE-${stamp}`, location_code: `LOC-RESTORE-${stamp}` };
    await addViaApi(codes);
    const emp = created.at(-1);
    const del = await post(routes.API_URL.deleteEmployee_URL, { employee_id: String(emp.id), email: session.login_user_email });
    expect(del.status, JSON.stringify(del)).toBeTruthy();

    const restored = await post(routes.API_URL.restoreEmployee_URL, { employee_id: String(emp.id), email: session.login_user_email });
    expect(restored.status, `restore_employee: ${JSON.stringify(restored).slice(0, 300)}`).toBeTruthy();
    expect(await getEmployee(emp.id)).toMatchObject({ ...codes, is_deleted: "0" });

    // And on the form.
    await openEdit(emp.email);
    await expect(tsInput()).toHaveValue(codes.ts_emp_code);
    await expect(locationInput()).toHaveValue(codes.location_code);
    await add.cancelButton.click();
  });

  test("Codes keep the letter case they were typed in", async () => {
    // Through the form...
    await em.addEmployeeClick();
    const emp = { firstName: randomAlpha(), lastName: "Codes", email: `tscodecase${stamp}@test.com`, pin: randomPin(), role: "Cashier", store: STORE, password: PASSWORD };
    await add.fillAllRequiredFields(emp);
    await tsInput().fill("ts1001-Ab");
    await locationInput().fill("Loc-nY-01");
    const res = await add.submitAndWaitForAddEmployeeApi();
    const body = await add.expectAddEmployeeApiSuccess(res);
    created.push({ id: body.inserted_data.id, f_name: emp.firstName, email: emp.email, pin: parseForm(res.request().postData()).pin });
    expect(await getEmployee(body.inserted_data.id)).toMatchObject({ ts_emp_code: "ts1001-Ab", location_code: "Loc-nY-01" });

    // ...and through the API.
    const viaApi = await addViaApi({ ts_emp_code: "abc-DEF", location_code: "lower-UPPER" });
    expect(await getEmployee(viaApi.inserted_data.id)).toMatchObject({ ts_emp_code: "abc-DEF", location_code: "lower-UPPER" });
  });

  // Found 20 Nov 2026 (to confirm with dev): the form sends every field, so a
  // stale form saved in another tab puts back the old codes (and the old last
  // name) — the last save wins. Remove test.fail if that gets fixed.
  test.fail("Two tabs: saving a stale form in tab 2 does not undo the codes saved in tab 1", async () => {
    const old = { ts_emp_code: `TS-TAB-OLD-${stamp}`, location_code: `LOC-TAB-OLD-${stamp}` };
    const fresh = { ts_emp_code: `TS-TAB-NEW-${stamp}`, location_code: `LOC-TAB-NEW-${stamp}` };
    await addViaApi(old);
    const emp = created.at(-1);

    const page2 = await context.newPage();
    const tab2 = { page: page2, em: new EmployeeManagement(page2), add: new AddEmployee(page2) };
    try {
      await page2.goto(page.url());
      await expect(tab2.em.searchBar).toBeVisible({ timeout: 60_000 });
      // Tab 2 opens the form first (it holds the old codes)...
      await openEdit(emp.email, tab2);
      await expect(tab2.add.modal.getByPlaceholder("TS Employee Code")).toHaveValue(old.ts_emp_code);

      // ...tab 1 saves new codes...
      await openEdit(emp.email);
      await tsInput().fill(fresh.ts_emp_code);
      await locationInput().fill(fresh.location_code);
      await add.setLastNameValue("TabOne");
      await em.saveEmployeeEdit();
      expect(await getEmployee(emp.id)).toMatchObject({ ...fresh, l_name: "TabOne" });

      // ...then tab 2 changes only the phone and saves.
      await tab2.add.setPhoneValue("9876501234");
      const sent = page2.waitForRequest((r) => r.url() === routes.API_URL.addEmployee_URL);
      await tab2.em.saveEmployeeEdit();
      console.log(`Two tabs: tab 2 sent ${JSON.stringify(Object.fromEntries(Object.entries(parseForm((await sent).postData())).filter(([k]) => /code/.test(k))))}`);
      const stored = await getEmployee(emp.id);
      console.log(`Two tabs: after tab 2 — l_name ${stored.l_name}, ts_emp_code ${stored.ts_emp_code}, location_code ${stored.location_code}`);
      expect(stored.phone).toBe("9876501234");
      expect(stored, "codes after tab 2's save").toMatchObject(fresh);
    } finally {
      await page2.close();
    }
  });

  test("Saving from the Permissions button keeps both codes", async () => {
    const codes = { ts_emp_code: `TS-PERM-${stamp}`, location_code: `LOC-PERM-${stamp}` };
    await addViaApi(codes);
    const emp = created.at(-1);
    const before = await getEmployee(emp.id);

    if (await add.modal.isVisible().catch(() => false)) await add.cancelButton.click();
    await em.search(emp.email);
    await expect(em.getEmployeeCard(emp.email)).toBeVisible({ timeout: 30_000 });
    await em.clickPermissionsEmployee(emp.email);
    const saveBtn = page.getByRole("button", { name: "Save Permissions" });
    await expect(saveBtn).toBeVisible({ timeout: 30_000 });
    const modal = page.locator("div").filter({ has: page.getByText("Edit Permissions", { exact: true }) }).filter({ has: saveBtn }).last();
    const dashboard = modal.getByText("Dashboard", { exact: true }).first();
    await dashboard.click();

    const saved = page.waitForRequest(
      (r) => r.method() === "POST" && !/employee_list|deleted_employee_list|getEmployeeByEmpid/.test(r.url()),
      { timeout: 30_000 },
    );
    await saveBtn.click();
    const req = await saved;
    console.log(`Permissions save: ${new URL(req.url()).pathname}`);
    await expect(saveBtn).toBeHidden({ timeout: 30_000 });

    const after = await getEmployee(emp.id);
    expect(after.permissions, "permissions changed").not.toBe(before.permissions);
    expect(after).toMatchObject(codes);
  });

  test("Default (admin) employee: codes can be set while the store stays locked", async () => {
    const adminEmail = "vivekdemp@gmail.com";
    const [row] = await api.search(adminEmail);
    const original = await getEmployee(row.id);
    const codes = { ts_emp_code: `TS-ADMIN-${stamp}`, location_code: `LOC-ADMIN-${stamp}` };
    try {
      await openEdit(adminEmail);
      await expect(add.modal.getByRole("button", { name: "Remove store" })).toHaveCount(0);
      if (await add.addStore.isVisible()) await expect(add.addStore).toBeDisabled();
      await tsInput().fill(codes.ts_emp_code);
      await locationInput().fill(codes.location_code);
      await em.saveEmployeeEdit();
      const stored = await getEmployee(row.id);
      expect(stored).toMatchObject(codes);
      expect(stored.assigned_store).toBe(original.assigned_store);
    } finally {
      // Put the admin's codes back.
      await openEdit(adminEmail);
      await tsInput().fill(original.ts_emp_code ?? "");
      await locationInput().fill(original.location_code ?? "");
      await em.saveEmployeeEdit();
    }
    const restored = await getEmployee(row.id);
    expect(restored.ts_emp_code ?? "").toBe(original.ts_emp_code ?? "");
    expect(restored.location_code ?? "").toBe(original.location_code ?? "");
  });

  test("Cancel after changing the codes saves nothing", async () => {
    const codes = { ts_emp_code: `TS-CANCEL-${stamp}`, location_code: `LOC-CANCEL-${stamp}` };
    await addViaApi(codes);
    const emp = created.at(-1);
    let calls = 0;
    const count = (r) => { if (r.url() === routes.API_URL.addEmployee_URL) calls++; };
    page.on("request", count);
    try {
      await openEdit(emp.email);
      await tsInput().fill("TS-NOT-SAVED");
      await locationInput().fill("");
      await add.cancel();
      await page.waitForTimeout(1_000);
    } finally {
      page.off("request", count);
    }
    expect(calls, "addEdit_employee calls").toBe(0);
    expect(await getEmployee(emp.id)).toMatchObject(codes);
    await openEdit(emp.email);
    await expect(tsInput()).toHaveValue(codes.ts_emp_code);
    await expect(locationInput()).toHaveValue(codes.location_code);
    await add.cancelButton.click();
  });

  test("Changing one code leaves the other as it was", async () => {
    const codes = { ts_emp_code: `TS-ONE-${stamp}`, location_code: `LOC-ONE-${stamp}` };
    await addViaApi(codes);
    const emp = created.at(-1);

    await openEdit(emp.email);
    await locationInput().fill(`LOC-ONLY-${stamp}`);
    await em.saveEmployeeEdit();
    expect(await getEmployee(emp.id)).toMatchObject({ ts_emp_code: codes.ts_emp_code, location_code: `LOC-ONLY-${stamp}` });

    await openEdit(emp.email);
    await tsInput().fill(`TS-ONLY-${stamp}`);
    await em.saveEmployeeEdit();
    expect(await getEmployee(emp.id)).toMatchObject({ ts_emp_code: `TS-ONLY-${stamp}`, location_code: `LOC-ONLY-${stamp}` });
  });

  test("B1 getEmployeeByEmpid returns both codes", async () => {
    const stored = await getEmployee(created[0].id);
    expect(stored).toHaveProperty("ts_emp_code", "TS2002");
    expect(stored).toHaveProperty("location_code");
  });

  test("B2 employee_list returns both codes on every row", async () => {
    const body = await post(routes.API_URL.employeeListAll_URL, {});
    expect(body.status, JSON.stringify(body).slice(0, 300)).toBeTruthy();
    for (const row of body.result) {
      expect(row, `employee ${row.id}`).toHaveProperty("ts_emp_code");
      expect(row, `employee ${row.id}`).toHaveProperty("location_code");
    }
    const ours = body.result.find((r) => String(r.id) === String(created[0].id));
    expect(ours).toMatchObject({ ts_emp_code: "TS2002" });
  });

  test("B3 employee_list_v2 returns both codes; search and paging still work", async () => {
    const list = (fields) =>
      post(routes.API_URL.employeeList_URL, {
        employee_id: "0", search: "", store_ids: "", role_ids: "", role_names: "", sort_field: "", sort_order: "",
        include_deleted: "0", page: "1", limit: "25", ...fields,
      });
    const all = await list({});
    expect(all.status).toBeTruthy();
    expect(all.pagination).toMatchObject({ page: 1, limit: 25 });
    for (const row of all.data) {
      expect(row, `employee ${row.id}`).toHaveProperty("ts_emp_code");
      expect(row, `employee ${row.id}`).toHaveProperty("location_code");
    }
    const searched = await list({ search: created[0].email });
    expect(searched.data).toHaveLength(1);
    expect(searched.data[0]).toMatchObject({ email: created[0].email, ts_emp_code: "TS2002" });

    if (all.pagination.total_pages > 1) {
      const second = await list({ page: "2" });
      expect(second.pagination.page).toBe(2);
      expect(second.data.length).toBeGreaterThan(0);
    }
  });

  test("B4 deleted_employee_list returns both codes", async () => {
    const body = await addViaApi({ ts_emp_code: "TS-DEL", location_code: "LOC-DEL" });
    const emp = created.pop();
    const del = await post(routes.API_URL.deleteEmployee_URL, { employee_id: String(emp.id), email: session.login_user_email });
    expect(del.status, JSON.stringify(del)).toBeTruthy();
    const deleted = await post(routes.API_URL.deleteEmployeeList_URL, { email: session.login_user_email });
    expect(deleted.status).toBeTruthy();
    for (const row of deleted.data) {
      expect(row, `deleted employee ${row.id}`).toHaveProperty("ts_emp_code");
      expect(row, `deleted employee ${row.id}`).toHaveProperty("location_code");
    }
    const ours = deleted.data.find((r) => String(r.id) === String(body.inserted_data.id));
    expect(ours).toMatchObject({ ts_emp_code: "TS-DEL", location_code: "LOC-DEL" });
  });
});
