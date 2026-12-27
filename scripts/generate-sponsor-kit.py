#!/usr/bin/env python3
"""Regenerate public/Crude-Oracle-Sponsor-Kit.pdf (stdlib only).

Content mirrors /advertise and /media-kit: verified, dated audience proof,
founding packages, independence pledge, and the £100 founding pilot end date.
Update the figures here and on those pages together; never invent reach.
"""
import pathlib, textwrap

OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "Crude-Oracle-Sponsor-Kit.pdf"

LINES = [
    ("THE CRUDE ORACLE - SPONSOR KIT", 16, True),
    ("www.thecrudeoracle.com  |  Updated 27 December 2026", 10, False),
    ("", 10, False),
    ("A free, auditable oil-data reference", 13, True),
    ("EIA spot prices, weekly stocks and the monthly outlook, CFTC and ICE positioning,", 10, False),
    ("JODI-Oil inventories and UK NSTA production - sourced, timestamped, delayed and", 10, False),
    ("dated, with a published corrections process. Designed for commodity traders,", 10, False),
    ("energy analysts, portfolio managers, UKCS advisers and energy journalists.", 10, False),
    ("", 10, False),
    ("Independence pledge", 13, True),
    ("Sponsors never see, preview or influence data or editorial before publication.", 10, False),
    ("Every placement is labelled Sponsored, Partner or Advertisement, with", 10, False),
    ("rel=\"sponsored\" links. That independence is the product.", 10, False),
    ("", 10, False),
    ("Verified audience proof - honest, dated", 13, True),
    ("- Website: 743 unique visitors and 901 pageviews, 22 November-22 December 2026", 10, False),
    ("  (Vercel Analytics, checked 22 December 2026). Caveat: some traffic (notably a", 10, False),
    ("  block of single-pageview visits) may be automated, so treat this as an upper", 10, False),
    ("  bound, not a guarantee.", 10, False),
    ("- Newsletter: pre-launch. 3 active subscribers and no sends yet (Beehiiv, checked", 10, False),
    ("  27 December 2026). We will not sell it as current reach; founding sponsors get", 10, False),
    ("  the upside as the weekday brief starts sending.", 10, False),
    ("- What you are buying at founding stage: category exclusivity and association with", 10, False),
    ("  a sourced, timestamped, corrections-publishing data reference - not bought reach.", 10, False),
    ("", 10, False),
    ("Founding packages - $4,500/month across all founding inventory", 13, True),
    ("- Founding / Category-Exclusive: $2,000/month. Homepage + core modules,", 10, False),
    ("  category exclusivity, newsletter primary once the brief launches, chartbook", 10, False),
    ("  presence, right of first refusal on renewal.", 10, False),
    ("- Module Partner (two available): $1,000/month each. One core module each", 10, False),
    ("  (e.g. EIA Weekly, COT, UKCS), weekly recap mention, monthly readout.", 10, False),
    ("- Newsletter Primary: $500/month from launch. Top slot in the weekday brief once", 10, False),
    ("  sending begins; priced as founding upside, not current reach.", 10, False),
    ("Founding rates, sold directly, one sponsor per category.", 10, False),
    ("", 10, False),
    ("Founding pilot placement - £100/month, ends 31 January 2027", 13, True),
    ("A time-boxed pilot, not the headline rate: name, HTTPS link and short tagline", 10, False),
    ("across the homepage, crude oil prices, EIA weekly stocks, positioning and the", 10, False),
    ("Phone Widget, for a calendar month. The pilot ends 31 January 2027.", 10, False),
    ("", 10, False),
    ("Book or enquire: www.thecrudeoracle.com/advertise", 10, True),
    ("The Crude Oracle is not authorised or regulated by the UK Financial Conduct", 9, False),
    ("Authority (FCA). For information only; not financial advice.", 9, False),
]

def esc(t):
    # \243 is the WinAnsi octal escape for £: keeps the PDF pure ASCII.
    return t.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)").replace("£", "\\243")

content = ["BT"]
y = 800
for text, size, bold in LINES:
    font = "F2" if bold else "F1"
    content.append(f"/{font} {size} Tf 50 {y} Td ({esc(text)}) Tj -50 -{y} Td")
    y -= size + 7
content.append("ET")
stream = "\n".join(content).encode("latin-1", "replace")

objects = [
    b"<< /Type /Catalog /Pages 2 0 R >>",
    b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R "
    b"/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    b"<< /Length %d >>\nstream\n%s\nendstream" % (len(stream), stream),
    b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
]
pdf = bytearray(b"%PDF-1.4\n")
offsets = []
for i, obj in enumerate(objects, 1):
    offsets.append(len(pdf))
    pdf += b"%d 0 obj\n%s\nendobj\n" % (i, obj)
xref = len(pdf)
pdf += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
for off in offsets:
    pdf += b"%010d 00000 n \n" % off
pdf += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, xref)
OUT.write_bytes(bytes(pdf))
print(f"wrote {OUT} ({len(pdf)} bytes)")
