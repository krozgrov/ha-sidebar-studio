"""Read and replace only the local sensor-based Custom Sidebar configuration."""

import json
import os
import re
import tempfile
from datetime import UTC, datetime
from hashlib import sha256
from pathlib import Path

import yaml

LIMIT = 1024 * 1024
BACKUP_NAME = re.compile(r"[0-9]{8}T[0-9]{12}Z\.yaml")


class Invalid(ValueError):
    """Message safe to show to the administrator."""


class Loader(yaml.SafeLoader):
    def compose_node(self, parent, index):
        if self.check_event(yaml.AliasEvent):
            raise Invalid("Aliases require manual editing.")
        return super().compose_node(parent, index)

    def construct_mapping(self, node, deep=False):
        result = super().construct_mapping(node, deep)
        if len(result) != len(node.value) or any(
            not isinstance(k, str) for k in result
        ):
            raise Invalid("Use unique text keys in YAML mappings.")
        return result


def validate(config):
    if (
        not isinstance(config, dict)
        or not config
        or not isinstance(config.get("exceptions", []), list)
    ):
        raise Invalid("Expected a sidebar mapping and an optional list of exceptions.")
    try:
        json.dumps(config, allow_nan=False)
    except (TypeError, ValueError, RecursionError) as err:
        raise Invalid("Unsupported YAML type. Quote dates and special values.") from err
    for profile in [config, *config.get("exceptions", [])]:
        if not isinstance(profile, dict) or not isinstance(
            profile.get("order", []), list
        ):
            raise Invalid("Each profile must have a valid order list if provided.")
        seen = set()
        for rule in profile.get("order", []):
            if (
                not isinstance(rule, dict)
                or not isinstance(key := rule.get("item"), str)
                or not key.strip()
                or key in seen
            ):
                raise Invalid("Every rule needs a unique text item.")
            seen.add(key)
            if "icon" in rule and not isinstance(rule["icon"], str):
                raise Invalid("Icons must be strings.")
            if rule.get("section_header") and not rule.get("new_item"):
                raise Invalid("Section headers must be new items.")
            if (
                rule.get("new_item")
                and not rule.get("section_header")
                and not (
                    rule.get("icon") and (rule.get("href") or rule.get("on_click"))
                )
            ):
                raise Invalid("New items require an icon and a destination or action.")
            href = rule.get("href", "")
            if not isinstance(href, str) or re.match(
                r"^(javascript|data|vbscript):", "".join(href.split()), re.IGNORECASE
            ):
                raise Invalid("Unsupported link destination.")
    return config


def parse(raw):
    if len(raw) > LIMIT:
        raise Invalid("Configuration exceeds 1 MiB.")
    try:
        return validate(yaml.load(raw.decode("utf-8"), Loader=Loader))
    except (yaml.YAMLError, UnicodeError, RecursionError) as err:
        raise Invalid(
            "Cannot read this YAML. Check syntax and remove custom tags."
        ) from err


def read(path):
    if path.is_symlink() or not path.is_file():
        raise Invalid(
            "Expected an existing regular configuration file. Check the sensor setup."
        )
    with path.open("rb") as f:
        return f.read(LIMIT + 1)


def atomic(path, raw):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
            f.close()
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)


def process(folder: Path, msg):
    target = folder / "custom-sidebar-config.yaml"
    backups = folder / ".sidebar_studio"
    if backups.is_symlink():
        raise Invalid("Backup directory cannot be a symbolic link.")

    def names():
        return sorted(
            (p.name for p in backups.glob("*.yaml") if BACKUP_NAME.fullmatch(p.name)),
            reverse=True,
        )

    raw = read(target)
    action = msg["action"]
    if action != "load":
        if msg.get("revision") != sha256(raw).hexdigest():
            raise Invalid(
                "The file changed. Export your draft and reopen the panel before saving."
            )
        if action == "restore" and msg.get("backup") in names():
            new = read(backups / msg["backup"])
        elif action == "save":
            config = validate(msg.get("config"))
            new = yaml.safe_dump(
                config, allow_unicode=True, sort_keys=False, width=4096
            ).encode()
        else:
            raise Invalid("Unknown operation or backup.")
        result = parse(new)
        if action == "save" and result != config:
            raise Invalid("YAML conversion changed the configuration.")
        if raw != new:
            backups.mkdir(mode=0o700, exist_ok=True)
            stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%S%fZ.yaml")
            atomic(backups / stamp, raw)
            if read(target) != raw:
                raise Invalid("File changed during save. Reopen the editor.")
            atomic(target, new)
            raw = new
            for old in names()[20:]:
                try:
                    (backups / old).unlink()
                except OSError:
                    break
    return {
        "config": parse(raw),
        "revision": sha256(raw).hexdigest(),
        "backups": names(),
    }
