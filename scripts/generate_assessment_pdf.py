from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

source = Path("docs/CRAPI-ASSESSMENT.md")
output = Path("reports/AuthZ-Hunter-crAPI-Assessment.pdf")

styles = getSampleStyleSheet()

styles["Title"].textColor = colors.HexColor("#102A43")
styles["Heading1"].textColor = colors.HexColor("#087E8B")
styles["Heading2"].textColor = colors.HexColor("#243B53")
styles["BodyText"].leading = 15
styles["BodyText"].spaceAfter = 6

story = []
rows = []


def flush_table():
    if not rows:
        return

    width = 174 * mm / len(rows[0])

    table = Table(
        rows[:],
        colWidths=[width] * len(rows[0]),
        repeatRows=1,
    )

    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0),
         colors.HexColor("#D9EAF2")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1),
         [colors.white, colors.HexColor("#F3F7FA")]),
        ("GRID", (0, 0), (-1, -1),
         0.4, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))

    story.append(table)
    story.append(Spacer(1, 10))
    rows.clear()


for raw in source.read_text().splitlines():
    line = raw.strip()

    if line.startswith("|"):
        cells = [
            cell.strip()
            for cell in line.strip("|").split("|")
        ]

        if all(
            set(cell) <= set("-: ")
            for cell in cells
        ):
            continue

        rows.append([
            Paragraph(escape(cell), styles["BodyText"])
            for cell in cells
        ])
        continue

    flush_table()

    if not line:
        story.append(Spacer(1, 5))
    elif line.startswith("### "):
        story.append(
            Paragraph(escape(line[4:]), styles["Heading2"])
        )
    elif line.startswith("## "):
        story.append(
            Paragraph(escape(line[3:]), styles["Heading1"])
        )
    elif line.startswith("# "):
        story.append(
            Paragraph(escape(line[2:]), styles["Title"])
        )
    elif line.startswith("- "):
        story.append(
            Paragraph(
                "&#8226; " + escape(line[2:]),
                styles["BodyText"]
            )
        )
    else:
        story.append(
            Paragraph(escape(line), styles["BodyText"])
        )

flush_table()


def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#CBD5E1"))
    canvas.line(18 * mm, 17 * mm, 192 * mm, 17 * mm)

    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#52667A"))

    canvas.drawString(
        18 * mm, 11 * mm,
        "AuthZ Hunter | Development Preview"
    )

    canvas.drawRightString(
        192 * mm, 11 * mm,
        f"Page {doc.page}"
    )

    canvas.restoreState()


output.parent.mkdir(parents=True, exist_ok=True)

doc = SimpleDocTemplate(
    str(output),
    pagesize=A4,
    rightMargin=18 * mm,
    leftMargin=18 * mm,
    topMargin=18 * mm,
    bottomMargin=23 * mm,
    title="AuthZ Hunter - OWASP crAPI Assessment",
    author="Sachin",
)

doc.build(
    story,
    onFirstPage=footer,
    onLaterPages=footer,
)

print(f"PDF generated: {output}")
print(f"File size: {output.stat().st_size:,} bytes")
