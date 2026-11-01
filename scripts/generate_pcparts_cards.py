#!/usr/bin/env python3
"""Generate the PC Parts card catalog from the Wingspan Pocket card spreadsheet.

Uses only Python's standard library. Food icons are themed as:
  invertebrate/rodent -> Chips; seed -> Silicon; fish -> Power; fruit -> Cooling.
"""
from __future__ import annotations

import json
import posixpath
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}
FOODS = {
    "invertebrate": "chips",
    "rodent": "chips",
    "seed": "silicon",
    "fish": "power",
    "fruit": "cooling",
    "any": "any",
}
FOOD_COLUMNS = {8: "invertebrate", 9: "seed", 10: "fish", 11: "fruit", 12: "rodent", 13: "any"}
REVERSE_COLUMNS = {18: "invertebrate", 19: "seed", 20: "fish", 21: "fruit", 22: "rodent"}
GOALS = [
    ("vp_3_or_less", "Budget components (3 VP or less)", 23),
    ("vp_4_or_more", "Premium components (4 VP or more)", 24),
    ("vp_even", "Even-value components", 25),
    ("vp_odd", "Odd-value components", 26),
    ("egg_limit_1", "Components with a 1-screw limit", 27),
    ("egg_capacity_open", "Components with open screw capacity", 28),
    ("can_tuck", "Components that can tuck a card", 29),
    ("cost_chips", "Components requiring Chips", 30),
    ("cost_silicon", "Components requiring Silicon or any food", 31),
    ("cost_power", "Components requiring Power or any food", 32),
    ("cost_cooling", "Components requiring Cooling or any food", 33),
    ("cost_chips_rodent", "Components requiring Chips or any food", 34),
    ("size_large", "Long-footprint components (66+ cm)", 35),
    ("size_compact", "Compact footprint (50 cm or less)", 36),
    ("beak_left", "Left-facing connectors", 37),
    ("beak_right", "Right-facing connectors", 38),
]
# The official solo setup excludes these two double-sided goal cards.
INCOMPATIBLE_GOALS = {"egg_limit_1", "egg_capacity_open", "points_more_than_left", "size_larger_than_left"}
PART_TYPES = [
    "CPU", "Graphics Card", "Memory Kit", "NVMe SSD", "Power Supply",
    "CPU Cooler", "PC Case", "Motherboard", "Case Fan", "Expansion Card",
]
TOKEN_TEXT = {
    "invertebrate": "Chips", "rodent": "Chips", "seed": "Silicon",
    "fish": "Power", "fruit": "Cooling", "any": "any food",
    "draw_any_food": "draw any food card", "gain_any_food": "gain any food card",
    "draw_any_card": "draw any card", "draw_bird": "draw a component",
    "tuck_any_food": "tuck any food card", "discard_any_food": "discard any food card",
    "tuck_any_card": "tuck a card from your Reserve",
    "tuck_bird": "tuck a component from your Reserve", "discard_bird": "discard a component",
    "discard_egg": "discard a screw", "lay_egg": "lay a screw",
    "all_players": "all players", "arrow": "then",
}


def column_number(cell_ref: str) -> int:
    letters = "".join(ch for ch in cell_ref if ch.isalpha())
    value = 0
    for char in letters.upper():
        value = value * 26 + ord(char) - 64
    return value


def load_xlsx(path: Path):
    with zipfile.ZipFile(path) as archive:
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared = ["".join(t.text or "" for t in item.findall(".//m:t", NS)) for item in root.findall("m:si", NS)]
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        targets = {rel.attrib["Id"]: rel.attrib["Target"] for rel in relationships}
        sheets = {}
        for sheet in workbook.findall("m:sheets/m:sheet", NS):
            target = targets[sheet.attrib[f"{{{NS['r']}}}id"]]
            target = posixpath.normpath(posixpath.join("xl", target.lstrip("/"))) if not target.startswith("xl/") else target
            root = ET.fromstring(archive.read(target))
            rows = []
            for row in root.findall("m:sheetData/m:row", NS):
                values = {}
                for cell in row.findall("m:c", NS):
                    node = cell.find("m:v", NS)
                    value = node.text if node is not None else None
                    if cell.attrib.get("t") == "s" and value is not None:
                        value = shared[int(value)]
                    if value is not None:
                        values[column_number(cell.attrib["r"])] = value
                rows.append(values)
            sheets[sheet.attrib["name"]] = rows
        return sheets


def number(value, default=0):
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def themed_power(text: str) -> str:
    def replace_token(match):
        token = match.group(1)
        if token in TOKEN_TEXT:
            return TOKEN_TEXT[token]
        if token.startswith("draw_"):
            food = token[5:]
            return f"draw {FOODS.get(food, 'any')} food"
        if token.startswith("gain_"):
            food = token[5:]
            return f"gain {FOODS.get(food, 'any')} food"
        if token.startswith("tuck_"):
            food = token[5:]
            return f"tuck {FOODS.get(food, 'any')} food"
        if token.startswith("discard_"):
            food = token[8:]
            return f"discard {FOODS.get(food, 'any')} food"
        if token.startswith("hunt_"):
            return f"check component size under {token[5:]} cm"
        return token.replace("_", " ")

    result = re.sub(r"\[([^]]+)\]", replace_token, text)
    result = re.sub(r"\bbirds?\b", lambda m: "components" if m.group(0).endswith("s") else "component", result, flags=re.I)
    result = re.sub(r"\bFlock\b", "Rig", result)
    result = re.sub(r"\bwingspan\b", "component size", result, flags=re.I)
    result = re.sub(r"\beggs?\b", lambda m: "screws" if m.group(0).endswith("s") else "screw", result, flags=re.I)
    result = result.replace("left", "left").replace("right", "right")
    return result


def green_type(color: str, power: str):
    if color != "green":
        return None
    match = re.search(r"use \[(\w+)\] as \[any\] when playing birds", power)
    if match:
        return f"wild_{FOODS[match.group(1)]}"
    match = re.search(r"ignore 1 \[(\w+)\] in bird costs", power)
    if match:
        return f"discount_{FOODS[match.group(1)]}"
    match = re.search(r"\[(\w+)\] in powers are \[any\]", power)
    if match:
        return f"powers_any_{FOODS[match.group(1)]}"
    if "copy a green power" in power:
        return "copy_green"
    return None


def component_type(color: str, power: str, index: int) -> str:
    p = power.lower()
    if "hunt_" in p:
        return "Graphics Card"
    if "copy" in p:
        return "Motherboard"
    if color == "green" and ("ignore 1" in p or "as [any]" in p):
        return "Power Supply"
    if "lay_egg" in p:
        return "Cooling Unit"
    if "tuck_" in p:
        return "NVMe SSD"
    if "draw_" in p or "gain_" in p:
        return "Memory Kit"
    return PART_TYPES[index % len(PART_TYPES)]


def create_cards(rows):
    data = []
    serials = {}
    for values in rows[4:]:
        if not values.get(1):
            continue
        index = len(data)
        color = values.get(5, "brown")
        power = values.get(6, "")
        category = component_type(color, power, index)
        serials[category] = serials.get(category, 0) + 1
        cost = [FOODS[name] for col, name in FOOD_COLUMNS.items() if number(values.get(col), 0) > 0]
        side = list(dict.fromkeys(FOODS[name] for col, name in REVERSE_COLUMNS.items() if number(values.get(col), 0) > 0))
        goal_tags = [goal_id for goal_id, _label, col in GOALS if values.get(col) not in (None, "", "0")]
        power_tokens = re.findall(r"\[([^]]+)\]", power)
        card = {
            "id": f"pc-{index + 1:03d}",
            "name": f"{category} {serials[category]:03d}",
            "componentType": category,
            "foodCost": cost,
            "eggCost": number(values.get(7), 0),
            "eggLimit": number(values.get(4), 0),
            "vp": number(values.get(3), 0),
            "foodSide": side or ["chips"],
            "powerColor": color,
            "powerRaw": power,
            "powerDesc": themed_power(power),
            "greenType": green_type(color, power),
            "canTuck": any(token.startswith("tuck_") for token in power_tokens),
            "sizeCm": number(values.get(15), 0),
            "connectorDirection": "left" if values.get(16, "R").upper() == "L" else "right",
            "goalTags": goal_tags,
        }
        data.append(card)
    return data


def create_goals():
    return [
        {"id": goal_id, "name": label, "sourceColumn": col}
        for goal_id, label, col in GOALS if goal_id not in INCOMPATIBLE_GOALS
    ]


def main():
    repo = Path(__file__).resolve().parents[1]
    source = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else repo / "wingspan-pocket-20260729.xlsx"
    output = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else repo / "pcparts" / "js" / "cards-data.js"
    sheets = load_xlsx(source)
    cards = create_cards(sheets["Bird cards"])
    goals = create_goals()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        "// Generated from wingspan-pocket-20260729.xlsx; run scripts/generate_pcparts_cards.py to regenerate.\n"
        f"export const PC_GENERATED_CARDS = {json.dumps(cards, ensure_ascii=False, separators=(',', ':'))};\n"
        f"export const PC_GENERATED_GOALS = {json.dumps(goals, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(f"Generated {len(cards)} PC component cards and {len(goals)} solo-compatible goals: {output}")


if __name__ == "__main__":
    main()
