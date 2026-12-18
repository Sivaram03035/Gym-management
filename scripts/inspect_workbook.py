"""Inspect the existing Excel workbook: sheets, headers, dimensions, sample rows,
formulas, validations, defined names, and hidden state.

Read-only. Never modifies the workbook.
"""
import json
import sys
from pathlib import Path

import openpyxl
from openpyxl.utils import get_column_letter

path = Path(sys.argv[1] if len(sys.argv) > 1 else "New_Warriors_Gym_Database.xlsx")
wb = openpyxl.load_workbook(path, data_only=False)
wb_values = openpyxl.load_workbook(path, data_only=True)

out = {
    "file": str(path),
    "sheetnames": wb.sheetnames,
    "defined_names": [],
    "sheets": {},
}

try:
    for name in wb.defined_names:
        dn = wb.defined_names[name]
        out["defined_names"].append({"name": name, "attr_text": dn.attr_text})
except Exception as exc:  # noqa: BLE001
    out["defined_names_error"] = str(exc)

for ws in wb.worksheets:
    wsv = wb_values[ws.title]
    max_row = ws.max_row
    max_col = ws.max_column
    headers = []
    if max_row >= 1:
        for c in range(1, max_col + 1):
            v = ws.cell(row=1, column=c).value
            headers.append("" if v is None else str(v).strip())

    rows = []
    for r in range(2, min(max_row if max_row else 1, 60) + 1):
        vals = []
        for c in range(1, max_col + 1):
            cell = ws.cell(row=r, column=c)
            raw = cell.value
            if raw is None:
                vals.append(None)
                continue
            cached = wsv.cell(row=r, column=c).value
            if isinstance(raw, str) and raw.startswith("="):
                vals.append({"formula": raw, "cached": cached})
            else:
                vals.append(raw)
        if any(v not in (None, "") for v in vals):
            rows.append(vals)

    validations = []
    for dv in ws.data_validations.dataValidation:
        validations.append({
            "type": dv.type,
            "operator": dv.operator,
            "formula1": dv.formula1,
            "formula2": dv.formula2,
            "sqref": str(dv.sqref),
            "prompt": dv.prompt,
            "error": dv.error,
        })

    formulas = []
    for row in ws.iter_rows():
        for cell in row:
            if isinstance(cell.value, str) and cell.value.startswith("="):
                formulas.append({"cell": cell.coordinate, "formula": cell.value,
                                 "cached": wsv[cell.coordinate].value})

    out["sheets"][ws.title] = {
        "state": ws.sheet_state,
        "max_row": max_row,
        "max_col": max_col,
        "headers": headers,
        "column_widths": {get_column_letter(c): ws.column_dimensions[get_column_letter(c)].width
                          for c in range(1, max_col + 1)
                          if get_column_letter(c) in ws.column_dimensions},
        "non_empty_data_rows": len(rows),
        "sample_rows": rows,
        "data_validations": validations,
        "formulas": formulas[:200],
        "merged_cells": [str(m) for m in ws.merged_cells.ranges],
        "freeze_panes": ws.freeze_panes,
    }

Path("scripts/workbook_report.json").write_text(json.dumps(out, indent=2, default=str), encoding="utf-8")
print(json.dumps({k: (v if k != "sheets" else {
    s: {"rows": d["max_row"], "cols": d["max_col"], "headers": d["headers"], "data_rows": d["non_empty_data_rows"]}
    for s, d in v.items()}) for k, v in out.items()}, indent=2, default=str))
