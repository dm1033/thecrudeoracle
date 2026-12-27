#!/usr/bin/env python3
"""Regenerate branded public/Crude-Oracle-Sponsor-Kit.pdf (stdlib only).
Branding mirrors src/styles/tokens.css: canvas #090b0e, surface #101318/#151921,
brass #c89b3c, ink #eceef2/#8a94a6; CO monogram mirrors public/icon.svg.
Content mirrors /advertise: honest dated proof, never invent reach.
"""
import pathlib, textwrap
OUT=pathlib.Path(__file__).resolve().parent.parent/"public"/"Crude-Oracle-Sponsor-Kit.pdf"
W,H=595,842
def rgb(h): return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
C={k:rgb(v) for k,v in dict(canvas="090b0e",ocean="07090c",s1="101318",s2="151921",s3="1a202b",hair="1e2430",strong="2b3445",ink="eceef2",sec="8a94a6",mut="7d8799",brass="c89b3c",brass2="d7b15a",brent="d97724",wti="1f9d8b").items()}
ops=[]
def fill(c): ops.append(f"{c[0]:.3f} {c[1]:.3f} {c[2]:.3f} rg")
def stroke(c): ops.append(f"{c[0]:.3f} {c[1]:.3f} {c[2]:.3f} RG")
def rect(x,y,w,h,c,line=None,lw=1):
    fill(c); ops.append(f"{x} {y} {w} {h} re f")
    if line: stroke(line); ops.append(f"{lw} w {x} {y} {w} {h} re S")
def line(x1,y1,x2,y2,c,lw=1): stroke(c); ops.append(f"{lw} w {x1} {y1} m {x2} {y2} l S")
def esc(t): return t.replace("\\","\\\\").replace("(","\\(").replace(")","\\)").replace("£","\\243").replace("—","-").replace("–","-")
def text(x,y,t,size=10,font="F1",c=None,spacing=0):
    fill(c or C["ink"]); ops.append(f"BT /{font} {size} Tf {spacing} Tc {x} {y} Td ({esc(t)}) Tj ET")
def wrap(x,y,t,width=92,size=9.5,leading=13.5,font="F1",c=None):
    for ln in textwrap.wrap(t,width):
        text(x,y,ln,size,font,c or C["sec"]); y-=leading
    return y
def heading(x,y,t):
    text(x,y,t.upper(),8.5,"F2",C["brass"],1.2); line(x,y-6,x+28,y-6,C["brass"],2); return y-22

# Page / header
rect(0,0,W,H,C["canvas"])
rect(0,H-118,W,118,C["ocean"]); line(0,H-118,W,H-118,C["brass"],2)
# CO monogram (icon.svg)
rect(42,H-92,54,54,C["ocean"],C["brass"],1.5); text(54,H-72,"CO",20,"F3",C["brass"])
text(112,H-58,"THE CRUDE ORACLE",24,"F4",C["ink"])
text(113,H-76,"SPONSOR KIT  -  FOUNDING INVENTORY",9,"F2",C["brass"],1.6)
text(113,H-94,"www.thecrudeoracle.com   |   Updated 27 December 2026",9,"F1",C["sec"])
text(42,H-138,"A free, auditable oil-data reference",17,"F4",C["ink"])
y=wrap(42,H-160,"EIA spot prices, weekly stocks and the monthly outlook, CFTC and ICE positioning, JODI-Oil inventories and UK NSTA production - sourced, timestamped, delayed and dated, with a published corrections process. For commodity traders, energy analysts, portfolio managers, UKCS advisers and energy journalists.",96,9.5,13)
# Independence band
y-=8; rect(42,y-44,511,54,C["s2"],C["hair"]); rect(42,y-44,4,54,C["brass"])
text(58,y-2,"INDEPENDENCE PLEDGE",8.5,"F2",C["brass"],1.2)
wrap(58,y-16,"Sponsors never see, preview or influence data or editorial before publication. Every placement is labelled Sponsored, Partner or Advertisement, with rel=\"sponsored\" links. That independence is the product.",88,9,12.5)
y-=70
y=heading(42,y,"Verified audience proof - honest, dated")
# stat cards
cards=[("743","unique visitors"),("901","pageviews"),("3","newsletter subs"),("$4,500/mo","founding inventory")]
for i,(v,l) in enumerate(cards):
    x=42+i*131; rect(x,y-52,119,62,C["s1"],C["hair"]); text(x+12,y-8,v,17,"F2",C["ink"]); text(x+12,y-28,l.upper(),7,"F2",C["sec"],0.6)
y-=74
y=wrap(42,y,"Website: 743 unique visitors and 901 pageviews, 22 November-22 December 2026 (Vercel Analytics, checked 22 December 2026). Caveat: some traffic (notably a block of single-pageview visits) may be automated, so treat this as an upper bound, not a guarantee.",98,9,12.5)
y-=4
y=wrap(42,y,"Newsletter: pre-launch. 3 active subscribers and no sends yet (Beehiiv, checked 27 December 2026). We will not sell it as current reach; founding sponsors get the upside as the weekday brief starts sending. What you are buying at founding stage is category exclusivity and association with a sourced, timestamped, corrections-publishing data reference - not bought reach.",98,9,12.5)
y-=12; y=heading(42,y,"Founding packages")
pkgs=[("Founding / Category-Exclusive","$2,000/month","Homepage + core modules, category exclusivity, newsletter primary once the brief launches, chartbook presence, right of first refusal on renewal."),
("Module Partner (two available)","$1,000/month each","One core module each (e.g. EIA Weekly, COT, UKCS), weekly recap mention, monthly readout."),
("Newsletter Primary","$500/month from launch","Top slot in the weekday brief once sending begins; priced as founding upside, not current reach.")]
for name,price,desc in pkgs:
    rect(42,y-42,511,52,C["s1"],C["hair"]); text(58,y-2,name,11,"F2",C["ink"]); text(395,y-2,price,11,"F2",C["brass2"])
    wrap(58,y-18,desc,92,8.8,11.5); y-=58
text(42,y,"$2,000 + $1,000 x 2 + $500 = $4,500/month across all founding inventory. One sponsor per category, sold directly.",9,"F2",C["ink"]); y-=28
# Pilot
rect(42,y-58,511,68,C["s2"],C["brass"],1.2)
text(58,y-4,"FOUNDING PILOT PLACEMENT",8.5,"F2",C["brass"],1.2); text(410,y-4,"£100/month",13,"F2",C["brass2"])
wrap(58,y-22,"A time-boxed pilot, not the headline rate: name, HTTPS link and short tagline across the homepage, crude oil prices, EIA weekly stocks, positioning and the Phone Widget, for a calendar month. The pilot ends 31 January 2027.",90,9,12.5)
y-=70
line(42,y,553,y,C["hair"]); y-=20
text(42,y,"Book or enquire:  www.thecrudeoracle.com/advertise",11,"F2",C["brass2"]); y-=18
wrap(42,y,"The Crude Oracle is not authorised or regulated by the UK Financial Conduct Authority (FCA). For information only; not financial advice. Delayed, dated data - never live exchange prices.",104,7.8,10.5)
stream="\n".join(ops).encode("latin-1","replace")
objects=[b"<< /Type /Catalog /Pages 2 0 R >>",b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R >> >> >>",
b"<< /Length %d >>\nstream\n%s\nendstream"%(len(stream),stream),
b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>",
b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>"]
pdf=bytearray(b"%PDF-1.4\n"); offsets=[]
for i,obj in enumerate(objects,1):
    offsets.append(len(pdf)); pdf+=b"%d 0 obj\n%s\nendobj\n"%(i,obj)
xref=len(pdf); pdf+=b"xref\n0 %d\n0000000000 65535 f \n"%(len(objects)+1)
for off in offsets: pdf+=b"%010d 00000 n \n"%off
pdf+=b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n"%(len(objects)+1,xref)
OUT.write_bytes(bytes(pdf)); print(f"wrote {OUT} ({len(pdf)} bytes)")
