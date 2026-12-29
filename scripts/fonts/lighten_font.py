"""Make a font lighter for jersey lettering: inset every glyph's outline so its strokes are `pct` percent thinner, and
keep only what a jersey needs (digits, capitals, a little punctuation). The copy gets a new family name (most of these
fonts reserve their own under the SIL Open Font License) and keeps the original's copyright notice.

Usage: python3 lighten_font.py in.woff2 out.woff2 pct "Family Name"   (needs fonttools, brotli and pyclipper)
Prints the digits' average height as a share of the em, so the caller can size every font to the same height."""
import sys
import pyclipper
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.fontBuilder import FontBuilder

CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ .,:;'\"-&!?/+#%()$"
SCALE = 8  # clipper works in integers


def flatten(rec, steps=10):
    """A glyph's contours as point lists, curves split into straight steps."""
    polys, cur, start = [], [], None
    for op, args in rec.value:
        if op == "moveTo":
            cur = [args[0]]
        elif op == "lineTo":
            cur.append(args[0])
        elif op == "qCurveTo":
            pts = list(args)
            if not cur:  # a closed contour of only off-curve points starts between its last and first
                o = [q for q in pts if q is not None]
                cur = [((o[-1][0] + o[0][0]) / 2, (o[-1][1] + o[0][1]) / 2)]
            p0 = cur[-1]
            # implied on-curve points between consecutive off-curve points
            offs, end = pts[:-1], pts[-1]
            if end is None:  # closed contour of only off-curve points
                end = ((offs[-1][0] + offs[0][0]) / 2, (offs[-1][1] + offs[0][1]) / 2)
            segs = []
            for i, c in enumerate(offs):
                e = end if i == len(offs) - 1 else ((c[0] + offs[i + 1][0]) / 2, (c[1] + offs[i + 1][1]) / 2)
                segs.append((c, e))
            for c, e in segs:
                for t in range(1, steps + 1):
                    t /= steps
                    x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t**2 * e[0]
                    y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t**2 * e[1]
                    cur.append((x, y))
                p0 = e
        elif op == "curveTo":
            p0 = cur[-1]
            c1, c2, e = args
            for t in range(1, steps + 1):
                t /= steps
                mt = 1 - t
                x = mt**3 * p0[0] + 3 * mt**2 * t * c1[0] + 3 * mt * t**2 * c2[0] + t**3 * e[0]
                y = mt**3 * p0[1] + 3 * mt**2 * t * c1[1] + 3 * mt * t**2 * c2[1] + t**3 * e[1]
                cur.append((x, y))
        elif op in ("closePath", "endPath"):
            if len(cur) > 2:
                polys.append(cur)
            cur = []
    return polys


def area_perimeter(polys):
    a = sum(pyclipper.Area([(int(x), int(y)) for x, y in p]) for p in polys)
    per = 0.0
    for p in polys:
        for i in range(len(p)):
            x1, y1 = p[i]
            x2, y2 = p[(i + 1) % len(p)]
            per += ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5
    return abs(a), per


def main(src, dst, pct, family):
    f = TTFont(src)
    gs = f.getGlyphSet()
    cmap = f.getBestCmap()
    upm = f["head"].unitsPerEm
    glyphs = {}
    for ch in CHARS:
        g = cmap.get(ord(ch))
        if g is None:
            continue
        rec = DecomposingRecordingPen(gs)
        gs[g].draw(rec)
        glyphs[ch] = (g, flatten(rec), gs[g].width)

    # The strokes' average thickness, from the digits: about twice the area over the perimeter.
    tot_a = tot_p = 0
    for ch in "0123456789":
        a, p = area_perimeter(glyphs[ch][1])
        tot_a += a
        tot_p += p
    thick = 2 * tot_a / tot_p
    inset = thick * pct / 100 / 2  # per side
    print(f"{src}: stroke ~{thick:.0f}/{upm} units, inset {inset:.1f} per side", file=sys.stderr)

    order = [".notdef"]
    cmap_out, glyf, metrics = {}, {}, {}
    pen = TTGlyphPen(None)
    glyf[".notdef"] = pen.glyph()
    metrics[".notdef"] = (upm // 2, 0)
    for ch, (name, polys, adv) in glyphs.items():
        name = f"g{ord(ch)}"
        order.append(name)
        cmap_out[ord(ch)] = name
        pen = TTGlyphPen(None)
        if polys:
            c = pyclipper.Pyclipper()
            for p in polys:
                c.AddPath([(round(x * SCALE), round(y * SCALE)) for x, y in p], pyclipper.PT_SUBJECT, True)
            union = c.Execute(pyclipper.CT_UNION, pyclipper.PFT_NONZERO, pyclipper.PFT_NONZERO)
            o = pyclipper.PyclipperOffset(miter_limit=3, arc_tolerance=0.25 * SCALE)
            o.AddPaths(union, pyclipper.JT_MITER, pyclipper.ET_CLOSEDPOLYGON)
            out = o.Execute(-inset * SCALE)
            out = pyclipper.CleanPolygons(out, 0.6 * SCALE)
            for p in out:
                if len(p) < 3:
                    continue
                pts = [(round(x / SCALE), round(y / SCALE)) for x, y in p]
                # TrueType: outer contours run clockwise.
                pts.reverse()
                pen.moveTo(pts[0])
                for q in pts[1:]:
                    pen.lineTo(q)
                pen.closePath()
        glyf[name] = pen.glyph()
        lsb = 0
        metrics[name] = (adv, lsb)

    fb = FontBuilder(upm, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap_out)
    fb.setupGlyf(glyf)
    for n, g in glyf.items():
        g.recalcBounds(fb.font["glyf"])
        metrics[n] = (metrics[n][0], getattr(g, "xMin", 0) or 0)
    fb.setupHorizontalMetrics(metrics)
    hh = f["hhea"]
    fb.setupHorizontalHeader(ascent=hh.ascent, descent=hh.descent)
    fb.setupNameTable(
        {
            "copyright": f["name"].getDebugName(0) or "",
            "familyName": family,
            "styleName": "Regular",
            "uniqueFontIdentifier": family.replace(" ", ""),
            "fullName": family,
            "psName": family.replace(" ", ""),
            "version": "Version 1.000",
            "licenseDescription": "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
            "licenseInfoURL": "https://openfontlicense.org",
        }
    )
    os2 = f["OS/2"]
    fb.setupOS2(
        sTypoAscender=os2.sTypoAscender,
        sTypoDescender=os2.sTypoDescender,
        sTypoLineGap=os2.sTypoLineGap,
        usWinAscent=os2.usWinAscent,
        usWinDescent=os2.usWinDescent,
        sxHeight=getattr(os2, "sxHeight", 0),
        sCapHeight=getattr(os2, "sCapHeight", 0),
    )
    fb.setupPost()
    fb.font.flavor = "woff2"
    fb.save(dst)
    # The digits' height after the inset, for sizing every font alike.
    out = TTFont(dst)
    ogs, ocmap = out.getGlyphSet(), out.getBestCmap()
    from fontTools.pens.boundsPen import BoundsPen
    hs = []
    for ch in "0123456789":
        bp = BoundsPen(ogs)
        ogs[ocmap[ord(ch)]].draw(bp)
        hs.append((bp.bounds[3] - bp.bounds[1]) / upm)
    print(f"height {sum(hs) / len(hs):.4f}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4])
