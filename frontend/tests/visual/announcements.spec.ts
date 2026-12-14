import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixture } from "../helpers/local-course-fixture.mjs";

test("staff links a source, visitors read it and staff can revoke without deleting", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  const local = await fixture(baseURL!);
  const slug = `pengumuman-${local.suffix}`;
  const title = `Bakti sosial ${local.suffix}`;
  const service = randomUUID();
  try {
    local.execute(`
      insert into public.events(title,slug,summary,starts_at,ends_at,status,venue)
        values ('${title}','${slug}','Mari melayani',now(),now()+interval '1 day','published','Tempat uji');
      insert into public.worship_services(id,service_type,service_date,start_time,status,announce)
        values ('${service}','rabu_malam',current_date+35,'19:00','published',true);
      insert into public.announcements(title,slug,summary,body,status,visible_until)
        values ('Kabar uji','${slug}','Ringkasan uji',E'Paragraf satu.\n\nParagraf dua.','published',null),
               ('Sudah lewat','${slug}-lama','Ringkasan uji','Isi','published',current_date-1);`);
    await local.login(page.context(), "admin");
    await page.goto("/staff?tab=announcements");
    const add = page.getByRole("button", { name: "Tambah Pengumuman", exact: true });
    await add.click();
    await page.getByText("Tulis pengumuman baru").click();
    await page.locator("#content-title").fill("Berita jemaat");
    await expect(page.getByText("Berita jemaat", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Batal", exact: true }).click();
    await add.click();
    await page.getByText("Ambil dari Kegiatan / Jadwal Ibadah").click();
    await page.getByRole("button", { name: new RegExp(title) }).click();
    const row = page.getByRole("row").filter({ hasText: title });
    await expect(row).toContainText("Aktif");
    const visitor = await page.context().browser()!.newPage({ baseURL, reducedMotion: "reduce" });
    try {
      await visitor.goto("/");
      const banner = visitor.getByTestId("announcement-banner");
      await expect(banner.getByText(title, { exact: true })).toBeVisible();
      await banner.getByLabel("Sorotan berikutnya").click();
      await banner.getByText("Semua pengumuman").click();
      await visitor.getByRole("button", { name: "Ibadah", exact: true }).click();
      await expect(visitor.locator(`a[href="/kegiatan/${slug}"]`)).toHaveCount(0);
      await visitor.locator(`a[href="/kegiatan#ibadah-${service}"]`).click();
      await expect(visitor.locator(`#ibadah-${service}`)).toBeInViewport();
      for (const width of [320, 375, 1440]) {
        await visitor.setViewportSize({ width, height: 900 });
        await visitor.goto(`/pengumuman/${slug}`);
        await expect(visitor.locator("article").getByText("Paragraf dua.", { exact: true })).toBeVisible();
        expect(await visitor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      expect((await visitor.goto(`/pengumuman/${slug}-lama`))?.status()).toBe(404);
    } finally {
      await visitor.close();
    }
    await row.getByText("Cabut dari pengumuman").click();
    await expect(row).toHaveCount(0);
    expect(local.execute(`select venue from public.events where slug='${slug}' and not announce`)).toBe("Tempat uji");
  } finally {
    local.execute(`delete from public.events where slug='${slug}';
      delete from public.announcements where slug in ('${slug}','${slug}-lama');
      delete from public.worship_services where id='${service}';`);
    local.cleanup();
  }
});
