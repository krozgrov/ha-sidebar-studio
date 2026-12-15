// Only materialize fixed items when they are explicitly configured.
export function fixedItems(hass) {
  const notifications =
    hass.localize?.("ui.notification_drawer.title") || "Notifications";
  return [
    {
      item: "/config",
      match: "href",
      label: hass.localize?.("panel.config") || "Settings",
      icon: "mdi:cog",
    },
    {
      item: notifications,
      match: "text",
      label: notifications,
      icon: "mdi:bell",
    },
    {
      item: "/profile",
      match: "href",
      label: hass.user?.name || "Profile",
      icon: "mdi:account-circle",
    },
  ];
}

export function fixedMatch(rule, fixed) {
  if (rule.new_item) return;
  return fixed.find((f) =>
    rule.match === "href"
      ? f.match === "href" && rule.item === f.item
      : rule.exact
        ? rule.item === f.label
        : rule.item.toLowerCase() === f.label.toLowerCase(),
  );
}

export function withFixed(rows, fixed) {
  const missing = fixed
    .filter((f) => !rows.some((x) => fixedMatch(x, [f])))
    .map(({ item, match }) => ({ item, match, exact: true, bottom: true }));
  return [
    ...rows.filter((x) => !x.bottom),
    ...rows.filter((x) => x.bottom),
    ...missing,
  ];
}

// Order is independent within each group. Keep unedited trailing automatic
// entries implicit so moving a pin never serializes the entire main menu.
export function relocate(rows, saved, from, bottom, index) {
  const moved = rows[from];
  const rest = rows.filter((x) => x !== moved);
  const destination = rest.filter((x) => !!x.bottom === bottom);
  const unchanged = rest.filter(
    (x) => !!x.bottom !== bottom && saved.includes(x),
  );
  const pos = Math.min(index, destination.length);
  destination.splice(pos, 0, { ...moved, bottom });
  const ordered = destination.filter((x, i) => i <= pos || saved.includes(x));
  return bottom ? [...unchanged, ...ordered] : [...ordered, ...unchanged];
}

export function widthValue(raw) {
  if (!raw) return undefined;
  if (/^\d+$/.test(raw) && Number.isSafeInteger(+raw) && +raw > 0) return +raw;
  if (
    /^(?:[1-9]\d*(?:%|em|ex|px|rem|vh|vmax|vmin|vw)|calc\([^;{}]+\))$/.test(raw)
  )
    return raw;
  throw Error("Use a positive width such as 280, 18rem or 85vw.");
}

export function matchValues(input) {
  const values = input
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  return values.length > 1 ? values : values[0];
}

export function matcherLabel(c) {
  return (
    [
      c.user,
      c.not_user && "Except user " + c.not_user,
      c.device,
      c.not_device && "Except device " + c.not_device,
      c.is_admin == null ? "" : c.is_admin ? "Admins" : "Non-admins",
      c.is_owner == null ? "" : c.is_owner ? "Owner" : "Non-owners",
    ]
      .filter(Boolean)
      .join(c.matchers_conditions === "AND" ? " · and " : " · or ") ||
    "Custom match"
  );
}

export function clickAction(kind, values, previous) {
  if (!kind) return undefined;
  const action =
    kind === "more-info" || kind === "restart" ? "open-dialog" : kind;
  const result =
    previous?.action === action &&
    (action !== "open-dialog" || previous.type === kind)
      ? { ...previous }
      : { action };
  switch (action) {
    case "navigate":
      if (!/^\/(?!\/)/.test(values.path) && !values.path.startsWith("[[["))
        throw Error("Use a local navigation path starting with /.");
      if (values.href && values.href !== "#")
        throw Error("Clear the destination before adding a navigation action.");
      result.path = values.path;
      if (values.replace || "replace" in result)
        result.replace = values.replace;
      break;
    case "call-service": {
      if (!/^\w+\.\w+$/.test(values.service))
        throw Error("Use a service such as light.toggle.");
      result.service = values.service;
      if (values.data) {
        let obj;
        try {
          obj = JSON.parse(values.data);
        } catch {
          throw Error("Service data must be valid JSON.");
        }
        if (!obj || typeof obj !== "object" || Array.isArray(obj))
          throw Error("Use a JSON object for service data.");
        result.data = obj;
      } else delete result.data;
      break;
    }
    case "open-dialog":
      result.type = kind;
      if (kind === "more-info") {
        if (!/^\w+\.\w+$/.test(values.entity))
          throw Error("Enter an entity ID such as light.kitchen.");
        result.entity_id = values.entity;
      }
      break;
    case "javascript":
      if (!values.code.trim()) throw Error("Enter code or choose no action.");
      result.code = values.code;
      break;
    default:
      return previous;
  }
  return result;
}
