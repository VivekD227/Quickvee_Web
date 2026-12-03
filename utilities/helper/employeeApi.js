import { expect } from "@playwright/test";
import routes from "../routes.js";

// Calls the employee endpoints the app uses (addEdit_employee,
// getEmployeeByEmpid, employee_list, employee_list_v2, delete / restore) with
// the session of a logged-in page: its Authorization header and the
// token_id / login_* fields every call sends.

export const parseForm = (postData) =>
  Object.fromEntries(
    [...(postData || "").matchAll(/name="([^"]+)"\r?\n\r?\n([^\r\n]*)/g)].map((m) => [m[1], m[2]]),
  );

const SESSION_KEYS = [
  "merchant_id",
  "token_id",
  "login_type",
  "login_user_type",
  "session_id",
  "login_merchant_id",
  "login_user_email",
];

export class EmployeeApi {
  constructor(page) {
    this.page = page;
  }

  // Starts waiting for the employee list call the Manage Employees page makes;
  // await the result after opening that page.
  watchSession() {
    return this.page
      .waitForRequest((r) => r.method() === "POST" && r.url() === routes.API_URL.employeeList_URL, { timeout: 90_000 })
      .then(async (req) => {
        this.auth = (await req.allHeaders()).authorization;
        const form = parseForm(req.postData());
        this.session = Object.fromEntries(SESSION_KEYS.map((k) => [k, form[k]]));
        expect(this.auth, "Authorization header").toMatch(/^Bearer /);
        return this.session;
      });
  }

  // Builds the multipart body by hand: Playwright's `multipart` option leaves
  // out fields whose value is "".
  async post(url, fields) {
    const boundary = `----QvBoundary${Date.now()}`;
    const body =
      Object.entries({ ...this.session, ...fields })
        .map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v ?? ""}\r\n`)
        .join("") + `--${boundary}--\r\n`;
    const send = () =>
      this.page.request.post(url, {
        headers: { authorization: this.auth, "content-type": `multipart/form-data; boundary=${boundary}` },
        data: Buffer.from(body, "utf8"),
        timeout: 60_000,
      });
    // QA sometimes drops a connection ("socket hang up"): one retry.
    const res = await send().catch(() => send());
    expect(res.status(), url).toBe(200);
    return res.json();
  }

  async getEmployee(id) {
    const body = await this.post(routes.API_URL.employeeById_URL, { employee_id: String(id) });
    expect(body.status, JSON.stringify(body).slice(0, 300)).toBeTruthy();
    return body.result;
  }

  // employee_list_v2 rows matching a search.
  async search(text) {
    const body = await this.post(routes.API_URL.employeeList_URL, {
      employee_id: "0", search: text, store_ids: "", role_ids: "", role_names: "", sort_field: "", sort_order: "",
      include_deleted: "0", page: "1", limit: "25",
    });
    expect(body.status, JSON.stringify(body).slice(0, 300)).toBeTruthy();
    return body.data;
  }

  // The stores this login can assign: [{ name, merchant_id }].
  async stores() {
    const body = await this.post(routes.API_URL.employeeListAll_URL, {});
    return body.stores_list || [];
  }

  deleteEmployee(id) {
    return this.post(routes.API_URL.deleteEmployee_URL, { employee_id: String(id), email: this.session.login_user_email });
  }

  restoreEmployee(id) {
    return this.post(routes.API_URL.restoreEmployee_URL, { employee_id: String(id), email: this.session.login_user_email });
  }
}
