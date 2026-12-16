// From the repository root, with Playwright and both browser engines installed.
const pw = require("playwright"),
  assert = require("node:assert/strict"),
  yaml = require("yaml");
(async () => {
  for (const engine of ["chromium", "webkit"]) {
    const b = await pw[engine].launch();
    try {
      const width = engine === "webkit" ? 320 : 1280;
      const p = await b.newPage({
        viewport: { width, height: 800 },
        isMobile: width === 320,
        hasTouch: width === 320,
      });
      p.setDefaultTimeout(3200);
      p.on("pageerror", console.error);
      await p.setContent(
        '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><ha-sidebar-studio style="height:100dvh"></ha-sidebar-studio>',
      );
      await p.addScriptTag({
        path: "custom_components/sidebar_studio/panel.js",
      });
      await p.evaluate(() => {
        const config = {
          title: "Example",
          order: [
            { item: "/home", match: "href", exact: true },
            {
              item: "Service",
              new_item: true,
              on_click: {
                action: "call-service",
                service: "light.toggle",
                data: { entity_id: "light.office" },
              },
              icon: "mdi:lamp",
            },
          ],
        };
        document.querySelector("ha-sidebar-studio").hass = {
          user: { name: "Sam" },
          panels: {
            home: { title: "Overview" },
            history: { title: "History" },
            energy: { title: "Energy" },
          },
          callWS: async (m) =>
            m.action === "load"
              ? { config, revision: "r", backups: [] }
              : { value: { hiddenPanels: ["energy"] } },
        };
      });
      const click = (s) => p.locator(s).first().click(),
        fill = (k, v) => p.fill("#f" + k, v),
        choose = (k, v) => p.selectOption("#f" + k, v);
      const row = (t) =>
        p.locator(".row:not(.unavailable)").filter({ hasText: t }).first();
      const check = async () =>
        assert.equal(
          await p
            .locator("#modal")
            .evaluate((m) => m.scrollWidth <= m.clientWidth + 1),
          true,
        );
      const draft = async () => {
        await click("#exporter");
        const d = yaml.parse(await p.inputValue("#out"));
        await click("#close");
        return d;
      };
      await p.locator("#pinned").waitFor();
      assert.equal((await draft()).order.length, 2);
      await row("History").getByTitle("Pin to bottom").click();
      assert.equal((await draft()).order.at(-1).bottom, true);
      assert.match(
        await p.locator("#pinned .row").first().innerText(),
        /History/,
      );
      await row("History").getByTitle("Move to menu").click();
      await click("#undo");
      await row("Sam").getByTitle("Edit").click();
      await fill("name", "Account");
      await click("#save");
      assert.deepEqual(
        (await draft()).order.filter((i) => i.bottom).map((i) => i.item),
        ["/history", "/config", "Notifications", "/profile"],
      );
      if (engine === "chromium") {
        await row("Overview").dragTo(row("Settings"));
        assert.equal(
          (await draft()).order.find((i) => i.item === "/home").bottom,
          true,
        );
        await click("#undo");
      }
      await row("Service").getByTitle("Edit").click();
      await check();
      await fill("info", "Office light");
      await click("#save");
      assert.equal(
        (await draft()).order.find((i) => i.item === "Service").on_click.data
          .entity_id,
        "light.office",
      );
      await click("#add");
      await click("#custom");
      await fill("item", "Details");
      await click("#body details summary");
      await choose("action", "more-info");
      await fill("entity", "light.office");
      await check();
      await p.locator("#body details summary").last().click();
      await fill("text_color", "#112233");
      await check();
      await click("#save");
      assert.equal(
        (await draft()).order.find((i) => i.item === "Details").text_color,
        "#112233",
      );
      await click("#tab1");
      await click("#content details summary");
      await fill("global_text_color", "#334455");
      await click("#add");
      await click("#custom");
      await fill("item", "Docs");
      await fill("href", "https://example.org");
      await click("#body details summary");
      await choose("target", "_blank");
      await p.locator("#body details summary").last().click();
      await fill("text_color", "#aa1122");
      await click("#save");
      const colored = await draft();
      assert.equal(colored.text_color, "#334455");
      assert.equal(
        colored.order.find((i) => i.item === "Docs").text_color,
        "#aa1122",
      );
      assert.equal(
        colored.order.find((i) => i.item === "Docs").target,
        "_blank",
      );
      await click("#tab1");
      await click("#behavior");
      await fill("wide", "300");
      await fill("drawer", "85vw");
      await fill("landing", "/home");
      await fill("allow", "/sidebar-studio\n/config/*");
      await choose("editable", "false");
      await check();
      await click("#saveBehavior");
      const d = await draft();
      assert.deepEqual(d.width, { extended: 300, hidden: "85vw" });
      assert.equal(d.sidebar_editable, false);
      await click("#tab2");
      await click("#create");
      const displayName = 'Tester & </textarea><b id="profile-marker">text</b>';
      const device = "Tablet &amp; <mobile>";
      await fill("user", "Guest\n" + displayName);
      await fill("device", device);
      await choose("users", "not_user");
      await choose("is_admin", "false");
      await choose("is_owner", "false");
      await check();
      await click("#make");
      const ex = (await draft()).exceptions[0];
      assert.equal(ex.is_admin, false);
      assert.deepEqual(ex.not_user, ["Guest", displayName]);
      assert.equal(ex.matchers_conditions, "AND");
      await click("#tab2");
      await click("#conditions");
      assert.equal(await p.inputValue("#fuser"), "Guest\n" + displayName);
      assert.equal(await p.inputValue("#fdevice"), device);
      assert.equal(await p.locator("#profile-marker").count(), 0);
      await choose("logic", "OR");
      await click("#make");
      assert.equal((await draft()).exceptions[0].matchers_conditions, "OR");
      console.log(
        engine,
        "pin, movement, fixed order, profile editing, service action, item style, width, redirects and draft export passed",
      );
    } finally {
      await b.close();
    }
  }
})();
