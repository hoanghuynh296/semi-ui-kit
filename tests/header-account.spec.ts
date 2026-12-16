// Who is signed in, in AppShell's header on the pages of the account area (C-185): the nav item `settingsId` names and all
// under it, from md. It never cuts text: the detail line goes first, then the name. Fixture: app/demo/header-account.
import { expect, test, type Page } from "@playwright/test";

const BASE = "/demo/header-account";
// the nav's rail / full change is not animated: the header has its width at once
test.use({ contextOptions: { reducedMotion: "reduce" } });
const header = (p: Page) => p.locator("header[data-semi=RouteHeader]");
const who = (p: Page) => header(p).locator("[data-route-account]");

/** Nothing in the header is wider or taller than the box that shows it, and it all ends inside the header. */
const cut = (p: Page) =>
  header(p).evaluate((h) => {
    const end = h.getBoundingClientRect().right;
    return [...h.querySelectorAll<HTMLElement>("[data-account-name], [data-account-detail], [data-route-account] button, [data-route-page-actions] button")]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > end + 0.5)
      .map((el) => el.outerHTML.slice(0, 80));
  });
const titleCut = (p: Page) => p.locator("[data-header-title]").evaluate((el) => el.scrollWidth > el.clientWidth + 1);

async function open(page: Page, path: string, width: number, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}${path}`);
  await expect(header(page)).toBeVisible();
}

for (const width of [820, 1180, 1280, 1440, 2560]) {
  for (const path of ["/", "/sections/", "/tabs/", "/team/"]) {
    test(`the account area's header says who is signed in, after the page's actions · ${path} · ${width}`, async ({ page }) => {
      await open(page, path, width);
      const button = who(page).getByRole("button", { name: "Tài khoản: Thu Hà" });
      await expect(button).toBeVisible();
      if (width >= 1180) {
        await expect(who(page)).toHaveAttribute("data-form", "full");
        await expect(button).toContainText("Quản trị · thuha@cuahang.vn");
      }
      expect(await cut(page)).toEqual([]);
      const h = (await header(page).boundingBox())!;
      const box = (await who(page).boundingBox())!;
      expect(h.x + h.width - (box.x + box.width)).toBeCloseTo(16, 0);
      for (const action of await header(page).locator("[data-route-page-actions] button").all())
        if (await action.isVisible()) expect((await action.boundingBox())!.x).toBeLessThan(box.x);
      // the avatar of the nav's strip stays
      await expect(page.locator("aside").getByRole("button", { name: "Tài khoản: Thu Hà" })).toBeVisible();
    });
  }
}

test("it opens the account menu", async ({ page }) => {
  await open(page, "/", 1440);
  await who(page).getByRole("button").click();
  await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
});

test("another page and an app with no account show nothing", async ({ page }) => {
  await open(page, "/orders/", 1440);
  await expect(who(page)).toHaveCount(0);
  await open(page, "/?who=none", 1440);
  await expect(who(page)).toHaveCount(0);
});

test("it goes and comes with the navigation", async ({ page }) => {
  await open(page, "/orders/", 1440);
  await page.locator("aside").getByRole("link", { name: "Cài đặt" }).click();
  await expect(who(page)).toHaveAttribute("data-form", "full");
  await page.locator("aside").getByRole("link", { name: "Đơn hàng" }).click();
  await expect(who(page)).toHaveCount(0);
});

test("a phone's header is as it was", async ({ page }) => {
  await open(page, "/", 375, 667);
  await expect(who(page)).toBeHidden();
});

for (const path of ["/?who=long", "/?who=long&title=long", "/team/?who=long"]) {
  test(`with no room the text goes, detail first, and nothing is cut · ${path}`, async ({ page }) => {
    await open(page, path, 2560);
    await expect(who(page)).toHaveAttribute("data-form", "full");
    const forms: string[] = [];
    for (let width = 1600; width >= 768; width -= 52) {
      await page.setViewportSize({ width, height: 900 });
      // one read of the form and what it draws; never at the title's cost: a title in the header is cut only once the account is the avatar alone
      const state = async () => {
        const drawn = await who(page).evaluate((el) => ({ form: el.getAttribute("data-form")!, name: el.querySelectorAll("[data-account-name]").length, detail: el.querySelectorAll("[data-account-detail]").length }));
        const title = !path.startsWith("/team/") && drawn.form !== "avatar" && (await titleCut(page));
        return { cut: await cut(page), title, lines: drawn.name + drawn.detail - ({ full: 2, name: 1, avatar: 0 } as Record<string, number>)[drawn.form] };
      };
      await expect.poll(state, { message: `${width}` }).toEqual({ cut: [], title: false, lines: 0 });
      const form = (await who(page).getAttribute("data-form"))!;
      if (forms.at(-1) !== form) forms.push(form);
      await expect(who(page).getByRole("button", { name: /Phương Thảo/ })).toBeVisible();
    }
    // the detail line goes first (not in one order over the widths: the row is wider again where the nav turns into its rail)
    expect(forms.slice(0, 2)).toEqual(["full", "name"]);
    // a long title takes the narrowest row: the avatar alone, the name in its tooltip (with a short title, or a parent, room is left)
    if (!path.includes("title=long")) return;
    expect(forms.at(-1)).toBe("avatar");
    await who(page).getByRole("button").hover();
    await expect(page.getByRole("tooltip")).toContainText("Phương Thảo");
  });
}

test("page actions fold into ⋯ only after the account's text is gone", async ({ page }) => {
  await open(page, "/?who=long&title=long", 1600);
  for (let width = 1600; width >= 768; width -= 26) {
    await page.setViewportSize({ width, height: 900 });
    const state = async () => ((await header(page).getByRole("button", { name: "Lưu thay đổi" }).isVisible()) ? "inline" : (await who(page).getAttribute("data-form"))!);
    await expect.poll(state, { message: `${width}` }).toMatch(/inline|avatar/);
  }
});
