import test from "node:test";
import assert from "node:assert/strict";
import { discover, visibility } from "./sidebar.mjs";

const panels = {
  lovelace: { title: "Overview" },
  home: { title: "home" },
  config: { title: "config" },
  profile: { title: "profile" },
  notfound: { title: "notfound" },
  map: { title: "Map" },
  energy: { title: "energy", default_visible: false },
  media: { title: "Media", show_in_sidebar: false },
  spook: { title: "Spook" },
  "sidebar-studio": { title: "Sidebar Studio" },
};
function hass(value) {
  return {
    panels,
    callWS: async (msg) => {
      assert.deepEqual(msg, { type: "frontend/get_user_data", key: "sidebar" });
      return { value };
    },
    localize: (k) => (k === "panel.home" ? "Overview" : undefined),
  };
}
test("personal visibility, default visibility and fixed navigation", async () => {
  const result = await discover(
    hass({ hiddenPanels: ["map"], panelOrder: ["lovelace", "spook"] }),
    [],
  );
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["lovelace", "spook", "home", "sidebar-studio"],
  );
  assert.equal(result.active[2][1], "Overview");
});
test("an opted-in dashboard and the default dashboard are visible", async () => {
  const result = await discover(
    hass({ hiddenPanels: ["home"], panelOrder: ["energy"] }),
    [],
  );
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["energy", "home", "lovelace", "map", "spook", "sidebar-studio"],
  );
});
test("rendered menu controls order and labels even with repeated names", async () => {
  const result = await discover(hass(null), [
    { path: "lovelace", title: "Overview" },
    { path: "spook", title: "Spook" },
    { path: "home", title: "Overview" },
  ]);
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["lovelace", "spook", "home"],
  );
});
test("no guessed panels if preferences and drawer are unavailable", async () => {
  assert.deepEqual(
    (
      await discover(
        {
          panels,
          callWS: async () => {
            throw Error();
          },
        },
        [],
      )
    ).active,
    [],
  );
});

test("all named panels remain discoverable without changing the visible menu", async () => {
  const result = await discover(hass({ hiddenPanels: ["map"] }), [
    { path: "home", title: "Overview" },
  ]);
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["home"],
  );
  assert.deepEqual(
    result.other.map((x) => x[0]),
    ["lovelace", "map", "energy", "media", "spook", "sidebar-studio"],
  );
  assert.deepEqual(
    result.other.slice(1, 4).map((x) => x[3]),
    ["Hidden in your profile", "Hidden by default", "Hidden in Home Assistant"],
  );
});
test("personal Media hiding and app-disabled dashboards are distinct from system routes", async () => {
  const client = hass({ hiddenPanels: ["media-browser"] });
  client.panels = {
    home: panels.home,
    "media-browser": { title: "media_browser", icon: "mdi:play-box-multiple" },
    climate: { title: "Climate", show_in_sidebar: false },
    config: panels.config,
    profile: panels.profile,
    internal: { title: null },
  };
  const { active, other } = await discover(client, []);
  assert.deepEqual(
    active.map((x) => x[0]),
    ["home"],
  );
  assert.deepEqual(
    other.map((x) => x[1]),
    ["Media", "Climate"],
  );
  assert.equal(other[0][3], "Hidden in your profile");
});

test("manual defaults, native media and calendar have one status per route", async () => {
  const hiddenPanels = [
    "map",
    "light",
    "security",
    "climate",
    "media-browser",
    "energy",
  ];
  const client = hass({ hiddenPanels });
  client.panels = Object.fromEntries(
    [
      "home",
      "logbook",
      "history",
      "calendar",
      "maintenance",
      ...hiddenPanels,
    ].map((key) => [
      key,
      {
        title: key,
        show_in_sidebar: ![
          "light",
          "security",
          "climate",
          "maintenance",
        ].includes(key),
      },
    ]),
  );
  const result = await discover(client, [{ path: "home", title: "Overview" }]);
  assert.deepEqual(result.unavailable, [["todo", "To-do lists"]]);
  const labels = new Map(
    result.other.map(([key, name, , reason]) => [key, [name, reason]]),
  );
  assert.deepEqual(labels.get("maintenance"), [
    "Maintenance",
    "Hidden in Home Assistant",
  ]);
  assert.deepEqual(labels.get("logbook"), [
    "Activity",
    "Hidden from this sidebar",
  ]);
  for (const key of hiddenPanels)
    assert.equal(labels.get(key)[1], "Hidden in your profile");
  assert.equal(labels.get("light")[0], "Lights");
  assert.equal(labels.get("media-browser")[0], "Media");
  assert.equal(
    new Set(
      [...result.active, ...result.other, ...result.unavailable].map(
        (x) => x[0],
      ),
    ).size,
    12,
  );
});
test("a hidden built-in with a missing title retains its name but is never inferred visible", async () => {
  const client = hass(null);
  client.panels = {
    home: panels.home,
    todo: { title: null, show_in_sidebar: false },
    internal: { title: null },
  };
  const result = await discover(client, []);
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["home"],
  );
  assert.deepEqual(
    result.other.map((x) => x[1]),
    ["To-do lists"],
  );
  assert.ok(!result.unavailable.some(([key]) => key === "todo"));
});

test("stock sidebar icons survive missing panel metadata, hiding and custom icons", async () => {
  const standard = {
    home: "mdi:home",
    map: "mdi:map",
    energy: "mdi:lightning-bolt",
    logbook: "mdi:format-list-bulleted-type",
    history: "mdi:chart-box",
    "media-browser": "mdi:play-box-multiple",
    todo: "mdi:clipboard-list",
    light: "mdi:lamps",
    security: "mdi:security",
    climate: "mdi:home-thermometer",
    maintenance: "mdi:wrench",
    calendar: "mdi:calendar",
  };
  const client = hass({ hiddenPanels: ["map", "media-browser", "todo"] });
  client.panels = Object.fromEntries(
    Object.keys(standard).map((key) => [key, { title: key }]),
  );
  const { active, other, unavailable } = await discover(client, []);
  assert.deepEqual(unavailable, []);
  assert.deepEqual(
    Object.fromEntries(
      [...active, ...other].map(([key, , icon]) => [key, icon]),
    ),
    standard,
  );
  client.panels.map.icon = "mdi:map-marker";
  client.panels.home.icon = "mdi:home-heart";
  client.panels.code = {
    title: "Studio Code Server",
    icon: "mdi:microsoft-visual-studio-code",
  };
  const custom = await discover(client, []);
  assert.equal(
    custom.other.find(([key]) => key === "map")[2],
    "mdi:map-marker",
  );
  assert.equal(
    custom.active.find(([key]) => key === "home")[2],
    "mdi:home-heart",
  );
  assert.equal(
    custom.active.find(([key]) => key === "code")[2],
    "mdi:microsoft-visual-studio-code",
  );
});

test("profile and rule hiding share the off state but have different actions", () => {
  for (const reason of [
    "Hidden in your profile",
    "Hidden in Home Assistant",
    "Hidden by default",
  ]) {
    for (const hide of [undefined, false, true]) {
      assert.deepEqual(visibility(hide, reason), {
        native: true,
        off: true,
        action: "How to show this panel",
      });
    }
  }
  const missing = "Hidden from this sidebar";
  assert.equal(visibility(undefined, missing).off, true);
  assert.deepEqual(visibility(true, missing), {
    native: false,
    off: true,
    action: "Show",
  });
  assert.equal(visibility(false, missing).off, false);
  assert.equal(visibility(undefined, "Visibility unknown").off, false);
});

import {
  fixedItems,
  fixedMatch,
  withFixed,
  relocate,
  clickAction,
  matchValues,
  widthValue,
  matcherLabel,
} from "./options.mjs";

test("fixed navigation uses exact paths and translated notification text without saving implicit rules", () => {
  const fixed = fixedItems({
    user: { name: "Sam" },
    localize: (key) =>
      key === "ui.notification_drawer.title" ? "Avisos" : undefined,
  });
  const saved = [{ item: "/home", match: "href" }];
  const list = withFixed(saved, fixed);
  assert.deepEqual(
    list.map((x) => x.item),
    ["/home", "/config", "Avisos", "/profile"],
  );
  assert.equal(list[2].match, "text");
  assert.equal(fixedMatch(list[3], fixed).label, "Sam");
  assert.equal(withFixed(list, fixed).length, 4);
  assert.equal(saved.length, 1);
  assert.equal(
    withFixed([{ item: "Settings", bottom: true }], fixed).length,
    3,
  );
});
test("pin and unpin keep source order and materialize only the destination prefix", () => {
  const fixed = fixedItems({});
  const a = { item: "a", custom: 42 },
    b = { item: "b" },
    c = { item: "c" };
  const saved = [a, c];
  const list = withFixed([a, b, c], fixed);
  const moved = relocate(list, saved, 0, true, 0);
  assert.deepEqual(moved, [c, { ...a, bottom: true }]);
  assert.equal(a.bottom, undefined);
  const pinned = withFixed(moved, fixed);
  const below = relocate(pinned, moved, 1, true, 1);
  assert.deepEqual(
    below.map((x) => x.item),
    ["c", "/config", "a"],
  );
  assert.equal(below[1].bottom, true);
  assert.deepEqual(relocate(pinned, moved, 1, false, 0), [
    { ...a, bottom: false },
    c,
  ]);
});
test("behavior and profile fields preserve false and list values", () => {
  assert.equal(widthValue("300"), 300);
  assert.equal(widthValue("90vw"), "90vw");
  assert.throws(() => widthValue("20foo"));
  assert.deepEqual(matchValues("A\n B\n"), ["A", "B"]);
  assert.equal(
    matcherLabel({
      not_user: "Guest",
      is_admin: false,
      matchers_conditions: "AND",
    }),
    "Except user Guest · and Non-admins",
  );
});
test("click actions generate upstream keys and reject conflicting destinations", () => {
  assert.deepEqual(clickAction("navigate", { path: "/map", replace: true }), {
    action: "navigate",
    path: "/map",
    replace: true,
  });
  assert.throws(() =>
    clickAction("navigate", { path: "/map", href: "/other" }),
  );
  assert.throws(() => clickAction("navigate", { path: "//example.org" }));
  assert.deepEqual(clickAction("more-info", { entity: "light.office" }), {
    action: "open-dialog",
    type: "more-info",
    entity_id: "light.office",
  });
  assert.deepEqual(clickAction("restart", {}), {
    action: "open-dialog",
    type: "restart",
  });
  assert.deepEqual(
    clickAction("call-service", {
      service: "light.toggle",
      data: '{"entity_id":"light.office"}',
    }),
    {
      action: "call-service",
      service: "light.toggle",
      data: { entity_id: "light.office" },
    },
  );
  assert.throws(() =>
    clickAction("call-service", { service: "light.toggle", data: "[]" }),
  );
  assert.equal(
    clickAction("javascript", { code: "throw Error()" }).code,
    "throw Error()",
  );
  assert.equal(clickAction("", {}), undefined);
});
