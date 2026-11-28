import math
import os
import struct

# Deterministic renderer: identical inputs always produce identical PNG bytes.
import zlib

W = 1024
H = 1024
M = 26
CW = W - 2 * M

PAPER = (247, 241, 227)
WHITE = (255, 253, 248)
INK = (24, 24, 24)
GRAY = (86, 84, 78)
LIGHT = (231, 224, 205)
RED = (179, 35, 27)
NAVY = (23, 54, 93)
TEAL = (15, 118, 110)
GOLD = (196, 147, 2)
SKY = (214, 232, 245)
SAND = (232, 213, 170)

FONT_RAW = {
    " ": "...../...../...../...../...../...../.....",
    "A": ".###./#...#/#####/#...#/#...#/#...#/#...#",
    "B": "####./#...#/#...#/####./#...#/#...#/####.",
    "C": ".####/#..../#..../#..../#..../#..../.####",
    "D": "####./#...#/#...#/#...#/#...#/#...#/####.",
    "E": "#####/#..../#..../####./#..../#..../#####",
    "F": "#####/#..../#..../####./#..../#..../#....",
    "G": ".####/#..../#..../#.###/#...#/#...#/.###.",
    "H": "#...#/#...#/#...#/#####/#...#/#...#/#...#",
    "I": ".###./..#../..#../..#../..#../..#../.###.",
    "J": "..###/...#./...#./...#./...#./#..#./.##..",
    "K": "#...#/#..#./#.#../##.../#.#../#..#./#...#",
    "L": "#..../#..../#..../#..../#..../#..../#####",
    "M": "#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#",
    "N": "#...#/##..#/#.#.#/#..##/#...#/#...#/#...#",
    "O": ".###./#...#/#...#/#...#/#...#/#...#/.###.",
    "P": "####./#...#/#...#/####./#..../#..../#....",
    "Q": ".###./#...#/#...#/#...#/#.#.#/#..#./.##.#",
    "R": "####./#...#/#...#/####./#.#../#..#./#...#",
    "S": ".####/#..../#..../.###./....#/....#/####.",
    "T": "#####/..#../..#../..#../..#../..#../..#..",
    "U": "#...#/#...#/#...#/#...#/#...#/#...#/.###.",
    "V": "#...#/#...#/#...#/#...#/#...#/.#.#./..#..",
    "W": "#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#",
    "X": "#...#/.#.#./..#../..#../..#../.#.#./#...#",
    "Y": "#...#/#...#/.#.#./..#../..#../..#../..#..",
    "Z": "#####/....#/...#./..#../.#.../#..../#####",
    "a": "...../...../.####/....#/.####/#...#/.####",
    "b": "#..../#..../####./#...#/#...#/#...#/####.",
    "c": "...../...../.####/#..../#..../#..../.####",
    "d": "....#/....#/.####/#...#/#...#/#...#/.####",
    "e": "...../...../.###./#...#/#####/#..../.###.",
    "f": "..##./.#.../#####/.#.../.#.../.#.../.#...",
    "g": "...../...../.####/#...#/.####/....#/.###.",
    "h": "#..../#..../####./#...#/#...#/#...#/#...#",
    "i": "..#../...../.##../..#../..#../..#../.###.",
    "j": "...#./...../..##./...#./...#./#..#./.##..",
    "k": "#..../#..../#..#./#.#../##.../#.#../#..#.",
    "l": ".##../..#../..#../..#../..#../..#../.###.",
    "m": "...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#",
    "n": "...../...../####./#...#/#...#/#...#/#...#",
    "o": "...../...../.###./#...#/#...#/#...#/.###.",
    "p": "...../...../####./#...#/####./#..../#....",
    "q": "...../...../.####/#...#/.####/....#/....#",
    "r": "...../...../#.##./##..#/#..../#..../#....",
    "s": "...../...../.####/#..../.###./....#/####.",
    "t": ".#.../.#.../#####/.#.../.#.../.#.../..##.",
    "u": "...../...../#...#/#...#/#...#/#...#/.####",
    "v": "...../...../#...#/#...#/#...#/.#.#./..#..",
    "w": "...../...../#...#/#.#.#/#.#.#/#.#.#/.#.#.",
    "x": "...../...../#...#/.#.#./..#../.#.#./#...#",
    "y": "...../...../#...#/#...#/.####/....#/.###.",
    "z": "...../...../#####/...#./..#../.#.../#####",
    "0": ".###./#..##/#.#.#/##..#/#...#/#...#/.###.",
    "1": "..#../.##../..#../..#../..#../..#../.###.",
    "2": ".###./#...#/....#/..##./.#.../#..../#####",
    "3": "#####/...#./..#../...#./....#/#...#/.###.",
    "4": "...#./..##./.#.#./#..#./#####/...#./...#.",
    "5": "#####/#..../####./....#/....#/#...#/.###.",
    "6": "..#../.#.../#..../####./#...#/#...#/.###.",
    "7": "#####/....#/..#../..#../.#.../.#.../.#...",
    "8": ".###./#...#/#...#/.###./#...#/#...#/.###.",
    "9": ".###./#...#/#...#/.####/....#/...#./.##..",
    ".": "...../...../...../...../...../.##../.##..",
    ",": "...../...../...../...../.##../.##../.#...",
    ":": "...../.##../.##../...../.##../.##../.....",
    ";": "...../.##../.##../...../.##../.##../.#...",
    "'": "..#../..#../.#.../...../...../...../.....",
    '"': ".#.#./.#.#./.#.#./...../...../...../.....",
    "-": "...../...../...../#####/...../...../.....",
    "/": "....#/....#/...#./..#../.#.../#..../#....",
    "(": "...#./..#../.#.../.#.../.#.../..#../...#.",
    ")": ".#.../..#../...#./...#./...#./..#../.#...",
    "%": "##..#/##.#./...#./..#../.#.../#.##./#..##",
    "$": "..#../.####/#.#../.###./..#.#/####./..#..",
    "+": "...../..#../..#../#####/..#../..#../.....",
    "=": "...../...../#####/...../#####/...../.....",
    "?": ".###./#...#/....#/...#./..#../...../..#..",
    "!": "..#../..#../..#../..#../..#../...../..#..",
    "&": ".#.../#.#../#.#../.#.../#.#.#/#..#./.##.#",
    "*": "...../#.#.#/.###./#####/.###./#.#.#/.....",
    "<": "...#./..#../.#.../#..../.#.../..#../...#.",
    ">": ".#.../..#../...#./....#/..#../.#.../.#...",
}


def _norm(raw):
    rows = (raw.split("/") + ["....."] * 7)[:7]
    return tuple((row + ".....")[:5] for row in rows)


FONT = {ch: _norm(raw) for ch, raw in FONT_RAW.items()}

REGION_COLORS = {
    "NORTH AMERICA": NAVY,
    "SOUTH AMERICA": TEAL,
    "EUROPE": (90, 70, 160),
    "AFRICA": (166, 106, 0),
    "MIDDLE EAST": RED,
    "SOUTH ASIA": (190, 90, 0),
    "EAST ASIA": (0, 110, 150),
    "SOUTHEAST ASIA": (0, 140, 110),
    "OCEANIA": (120, 70, 150),
    "GLOBAL": (70, 70, 70),
}
REGION_ORDER = [
    "NORTH AMERICA",
    "SOUTH AMERICA",
    "EUROPE",
    "AFRICA",
    "MIDDLE EAST",
    "SOUTH ASIA",
    "EAST ASIA",
    "SOUTHEAST ASIA",
    "OCEANIA",
    "GLOBAL",
]
REGION_SHORT = {"SOUTHEAST ASIA": "SE ASIA"}


class Canvas:
    def __init__(self):
        self.px = bytearray(W * H * 3)
        self.clip = None

    def set_px(self, x, y, color):
        if x < 0 or y < 0 or x >= W or y >= H:
            return
        if self.clip is not None:
            cx, cy, cw, ch = self.clip
            if x < cx or y < cy or x >= cx + cw or y >= cy + ch:
                return
        i = (y * W + x) * 3
        self.px[i] = color[0]
        self.px[i + 1] = color[1]
        self.px[i + 2] = color[2]

    def fill_rect(self, x, y, w, h, color):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set_px(xx, yy, color)

    def rect(self, x, y, w, h, color, thick=1):
        self.fill_rect(x, y, w, thick, color)
        self.fill_rect(x, y + h - thick, w, thick, color)
        self.fill_rect(x, y, thick, h, color)
        self.fill_rect(x + w - thick, y, thick, h, color)

    def line(self, x0, y0, x1, y1, color, thick=1):
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        x, y = x0, y0
        while True:
            self.fill_rect(x, y, thick, thick, color)
            if x == x1 and y == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x += sx
            if e2 <= dx:
                err += dx
                y += sy

    def circle(self, cx, cy, r, color, fill=True, thick=1):
        if fill:
            for yy in range(cy - r, cy + r + 1):
                for xx in range(cx - r, cx + r + 1):
                    if (xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= r * r:
                        self.set_px(xx, yy, color)
        else:
            steps = max(24, r * 8)
            for i in range(steps + 1):
                a = 2 * math.pi * i / steps
                xx = int(round(cx + r * math.cos(a)))
                yy = int(round(cy + r * math.sin(a)))
                self.fill_rect(xx, yy, thick, thick, color)

    def ellipse(self, cx, cy, rx, ry, color):
        for yy in range(cy - ry, cy + ry + 1):
            for xx in range(cx - rx, cx + rx + 1):
                if ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1:
                    self.set_px(xx, yy, color)

    def polygon(self, points, color):
        ys = [p[1] for p in points]
        for yy in range(min(ys), max(ys) + 1):
            nodes = []
            n = len(points)
            for i in range(n):
                x0, y0 = points[i]
                x1, y1 = points[(i + 1) % n]
                if (y0 <= yy < y1) or (y1 <= yy < y0):
                    nodes.append(x0 + (yy - y0) * (x1 - x0) / (y1 - y0))
            nodes.sort()
            for i in range(0, len(nodes) - 1, 2):
                x0 = int(math.ceil(nodes[i]))
                x1 = int(math.floor(nodes[i + 1]))
                for xx in range(x0, x1 + 1):
                    self.set_px(xx, yy, color)

    def text_width(self, s, scale, tracking=1):
        if not s:
            return 0
        return len(s) * (5 + tracking) * scale - tracking * scale

    def text(self, x, y, s, scale, color, bold=False, tracking=1):
        adv = (5 + tracking) * scale
        cx = x
        offsets = (0, 1) if bold else (0,)
        for ch in s:
            glyph = FONT.get(ch, FONT["?"])
            for off in offsets:
                for row_i, row in enumerate(glyph):
                    for col_i, bit in enumerate(row):
                        if bit == "#":
                            self.fill_rect(
                                cx + col_i * scale + off,
                                y + row_i * scale,
                                scale,
                                scale,
                                color,
                            )
            cx += adv
        return cx - x

    def text_center(self, x, y, w, s, scale, color, bold=False, tracking=1):
        tw = self.text_width(s, scale, tracking)
        self.text(x + (w - tw) // 2, y, s, scale, color, bold, tracking)

    def text_right(self, x, y, w, s, scale, color, bold=False, tracking=1):
        tw = self.text_width(s, scale, tracking)
        self.text(x + w - tw, y, s, scale, color, bold, tracking)

    def chars_fit(self, maxw, scale, tracking=1):
        return max(1, int((maxw + tracking * scale) // ((5 + tracking) * scale)))

    def wrap(self, s, maxw, scale, tracking=1):
        lines = []
        cur = ""
        for word in s.split():
            cand = word if not cur else cur + " " + word
            if self.text_width(cand, scale, tracking) <= maxw:
                cur = cand
                continue
            if cur:
                lines.append(cur)
                cur = ""
            while self.text_width(word, scale, tracking) > maxw:
                cut = self.chars_fit(maxw, scale, tracking)
                lines.append(word[:cut])
                word = word[cut:]
            cur = word
        if cur:
            lines.append(cur)
        return lines

    def para(self, x, y, s, maxw, scale, color, leading=None, max_lines=None, bold=False):
        if leading is None:
            leading = 7 * scale + 3
        lines = self.wrap(s, maxw, scale)
        if max_lines is not None and len(lines) > max_lines:
            lines = lines[:max_lines]
            last = lines[-1]
            while last and self.text_width(last + "...", scale) > maxw:
                last = last[:-1].rstrip()
            lines[-1] = last + "..." if last else "..."
        for i, line in enumerate(lines):
            self.text(x, y + i * leading, line, scale, color, bold)
        return y + len(lines) * leading


def chunk(tag, data):
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def write_png(canvas, path):
    raw = b"".join(
        b"\x00" + bytes(canvas.px[y * W * 3:(y + 1) * W * 3]) for y in range(H)
    )
    ihdr = struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(png)


HEROES = [
    {
        "place": "KUWAIT CITY",
        "region": "MIDDLE EAST",
        "cat": "WAR / GULF",
        "head": "Drone debris kills two",
        "deck": "Two Italian Rheinmetall men were hit Thursday. Tehran denies blame.",
        "why": "Gulf soil is in the war's blast radius.",
        "source": "WSJ/AP",
        "art": "kuwait",
    },
    {
        "place": "NEW YORK",
        "region": "NORTH AMERICA",
        "cat": "ECONOMY",
        "head": "Black Friday: $12.9bn test",
        "deck": "Adobe sees record online sales, up 9.2%, as shoppers chase deals.",
        "why": "Holiday spending gets its verdict.",
        "source": "Adobe/AP",
        "art": "shop",
    },
    {
        "place": "GAZA CITY",
        "region": "MIDDLE EAST",
        "cat": "WAR / CEASEFIRE",
        "head": "Israeli strikes kill 10 in Gaza",
        "deck": "Five strikes and gunfire killed 10 Palestinians, officials say.",
        "why": "The ceasefire is under strain.",
        "source": "Reuters",
        "art": "gaza",
    },
]

MIDS = [
    ("GULF OF OMAN", "MIDDLE EAST", "U.S. disables Pacific Archer",
     "CENTCOM says aircraft shot the stern Thursday after it left Bandar Abbas. Crew safe; 15th ship disabled.", "CENTCOM/AP"),
    ("KYIV", "EUROPE", "Zelensky warns of mass strike",
     "He calls Trump's 'friend' label for Putin strange as air defences stay on alert.", "AP"),
    ("BRUSSELS", "EUROPE", "EU backs EUR45bn loan path",
     "24 of 27 states support a 2027 loan: EUR25bn defence, EUR20bn budget. Decision deferred.", "EU/Reuters"),
    ("WELLINGTON", "OCEANIA", "NZ coalition one seat short",
     "Final count gives the National-led bloc 65 of 130 seats; 66 needed for a majority.", "Electoral Commission/AP"),
    ("BERLIN", "GLOBAL", "Amazon strike in 20+ countries",
     "Make Amazon Pay action runs Black Friday to Cyber Monday; German sites hit by ver.di.", "UNI/Euronews"),
    ("PARIS", "EUROPE", "Depardieu ordered to stand trial",
     "Appeals court sends a 2018 rape allegation to trial and drops a second charge.", "AP"),
    ("IBIZA", "EUROPE", "Diesel tanker capsizes off Ibiza",
     "Med Emre overturns with up to 7,000 tonnes of diesel. 17 rescued; one dead.", "Maritime officials"),
    ("DHAKA", "SOUTH ASIA", "Garment wage rises 36%",
     "Minimum pay goes to Tk17,000 from Tk12,500. Workers still demand Tk30,000.", "AP"),
    ("GOMA", "AFRICA", "Congo Ebola tops 12,000 cases",
     "More than 5,900 people have died; fighting is hindering the response.", "Govt data/AP"),
    ("SANAM", "AFRICA", "13 Niger guards killed; IS claims",
     "Tillaberi assault on Thursday leaves 20 wounded. Islamic State claims it Friday.", "AP/Reuters"),
    ("NEW YORK", "NORTH AMERICA", "Storm cleanup after blackouts",
     "Nearly a million U.S. customers lost power in the Thanksgiving storm; crews restore Friday.", "AP"),
    ("LONDON", "EUROPE", "UK net migration falls to 77,000",
     "Lowest since 1997 outside the pandemic, down from 204,000, ONS figures show.", "ONS/Reuters"),
]

BRIEFS = [
    ("WASHINGTON", "NORTH AMERICA", "U.S. goods deficit widens to $149.5bn", "Census Bureau/AP"),
    ("MEXICO CITY", "NORTH AMERICA", "Mexico protests DEA tip line", "AP"),
    ("WALLDORF", "EUROPE", "SAP confirms security incident", "SAP/AP"),
    ("NEW YORK", "NORTH AMERICA", "S&P 500 rises 1.6%; best week in a year", "AP"),
    ("BEIRUT", "MIDDLE EAST", "Lebanon PM backs UNIFIL proposal", "AP"),
    ("ISLAMABAD", "SOUTH ASIA", "Pakistan, Turkey pledge Saudi support", "AP"),
    ("JAZAN", "MIDDLE EAST", "Houthis claim refinery attack; 1 dead", "AP"),
    ("WEST BANK", "MIDDLE EAST", "About 50 Samra structures demolished", "AP"),
    ("BUENOS AIRES", "SOUTH AMERICA", "Argentina bars money-printing for spending", "AP"),
    ("DHAKA", "SOUTH ASIA", "Hasina sets 16 Dec return", "AP"),
    ("PARIS", "EUROPE", "AFP platform offline after cyberattack", "AFP/AP"),
    ("BANGKOK", "SOUTHEAST ASIA", "Refinery explosion injures nine", "AP"),
    ("PYONGYANG", "EAST ASIA", "North Korea reportedly halts Russia aid", "AP"),
    ("GLOBAL", "GLOBAL", "UN sees zero maritime-trade growth", "UN/AP"),
    ("LONDON", "EUROPE", "Britain contacts 100,000 veterans", "AP"),
    ("WASHINGTON", "NORTH AMERICA", "Trump says he pressed Putin", "AP"),
    ("BRUSSELS", "EUROPE", "De Cos picked as next ECB president", "EU"),
    ("TIANGONG", "EAST ASIA", "Pakistani astronaut recites Iqbal", "The Europe Today"),
    ("LAMU", "AFRICA", "Raabia Hawa wins Tusk Award", "Tusk Award"),
    ("JERUSALEM", "MIDDLE EAST", "IDF: six operatives killed this week", "Times of Israel"),
    ("NEW YORK", "NORTH AMERICA", "Macy's parade delayed by storm", "AP"),
    ("KUWAIT CITY", "MIDDLE EAST", "Kuwait summons Iranian ambassador", "AP"),
    ("BERLIN", "EUROPE", "ver.di hits 11 Amazon sites", "Euronews"),
    ("WELLINGTON", "OCEANIA", "Opportunity holds balance of power", "AP"),
    ("DHAKA", "SOUTH ASIA", "Workers protest for Tk30,000 wage", "AP"),
    ("BRUSSELS", "EUROPE", "Ukraine loan decision deferred", "Reuters"),
    ("GENEVA", "EUROPE", "Chess match level; Friday rest day", "FIDE/TOI"),
]

TIMELINE = [
    ("00Z", "NZ final count"),
    ("06Z", "EU loan path"),
    ("11Z", "Gaza toll"),
    ("15Z", "Black Friday opens"),
    ("21Z", "Wall St closes up"),
    ("23Z", "Storm cleanup"),
]


def all_stories():
    out = []
    for s in HEROES:
        out.append((s["place"], s["region"], s["head"], s["source"]))
    for place, region, head, _deck, source in MIDS:
        out.append((place, region, head, source))
    out.extend(BRIEFS)
    return out


def source_count(stories):
    seen = set()
    for _place, _region, _head, source in stories:
        for part in source.split("/"):
            seen.add(part.strip())
    return len(seen)


def art_kuwait(c, x, y, w, h):
    c.fill_rect(x, y, w, h, SKY)
    c.circle(x + w - 34, y + 16, 10, GOLD)
    c.fill_rect(x, y + h - 14, w, 14, SAND)
    heights = [26, 38, 30, 46, 34, 24, 40]
    bx = x + 10
    for i, bh in enumerate(heights):
        bw = 22
        c.fill_rect(bx, y + h - 14 - bh, bw, bh, NAVY if i % 2 else (52, 74, 105))
        bx += bw + 7
    # radar dish
    c.line(x + 196, y + h - 14, x + 210, y + 30, INK, 2)
    c.circle(x + 218, y + 26, 13, INK, fill=False, thick=2)
    c.line(x + 218, y + 26, x + 232, y + 16, INK, 2)
    # drone
    dx, dy = x + 92, y + 18
    c.fill_rect(dx - 10, dy, 20, 5, INK)
    c.line(dx - 18, dy - 4, dx + 18, dy - 4, INK, 2)
    c.circle(dx - 18, dy - 6, 4, INK, fill=False, thick=1)
    c.circle(dx + 18, dy - 6, 4, INK, fill=False, thick=1)
    # debris burst
    for ang in (-50, -20, 10, 40, 70):
        a = math.radians(ang)
        c.line(dx + 26, dy + 12, dx + 26 + int(16 * math.cos(a)), dy + 12 + int(16 * math.sin(a)), RED, 2)
    c.circle(dx + 26, dy + 12, 4, RED)


def art_shop(c, x, y, w, h):
    c.fill_rect(x, y, w, h, (250, 238, 210))
    c.fill_rect(x + 28, y + 22, w - 56, h - 22, WHITE)
    c.rect(x + 28, y + 22, w - 56, h - 22, INK, 2)
    for i in range(8):
        col = RED if i % 2 else WHITE
        c.polygon([(x + 28 + i * 30, y + 22), (x + 58 + i * 30, y + 22),
                   (x + 50 + i * 30, y + 36), (x + 36 + i * 30, y + 36)], col)
    c.fill_rect(x + 44, y + 42, 52, 22, TEAL)
    c.fill_rect(x + 108, y + 42, 52, 22, TEAL)
    c.fill_rect(x + 196, y + 42, 44, 22, NAVY)
    # shopping bags
    for bx, col in [(x + 62, RED), (x + 104, GOLD), (x + 146, TEAL)]:
        c.fill_rect(bx, y + 46, 26, 20, col)
        c.circle(bx + 13, y + 46, 7, INK, fill=False, thick=2)
    # price tag
    c.polygon([(x + 216, y + 10), (x + 252, y + 10), (x + 266, y + 24),
               (x + 238, y + 38), (x + 216, y + 30)], GOLD)
    c.text(x + 230, y + 16, "%", 2, INK, bold=True)


def art_gaza(c, x, y, w, h):
    c.fill_rect(x, y, w, h, (246, 226, 198))
    c.circle(x + 36, y + 16, 11, RED)
    c.fill_rect(x, y + h - 12, w, 12, (196, 176, 150))
    buildings = [(14, 34), (52, 46), (96, 28), (140, 52), (188, 36), (232, 44)]
    for bx, bh in buildings:
        c.fill_rect(x + bx, y + h - 12 - bh, 30, bh, (92, 86, 80))
    c.polygon([(x + 140, y + h - 64), (x + 170, y + h - 64), (x + 158, y + h - 52)], (92, 86, 80))
    smoke = (150, 146, 140)
    for i, r in enumerate([7, 10, 13, 16]):
        c.circle(x + 150 + i * 12, y + 30 - i * 5, r, smoke)
    for tx in (30, 118, 210, 258):
        c.polygon([(x + tx, y + h - 12), (x + tx + 16, y + h - 12), (x + tx + 8, y + h - 22)], (120, 110, 96))


ART = {"kuwait": art_kuwait, "shop": art_shop, "gaza": art_gaza}


def draw_header(c, stories):
    c.fill_rect(M, 24, CW, 5, RED)
    c.text(M, 36, "GLOBAL BROADSHEET", 1, RED, bold=True, tracking=2)
    c.text(M, 50, "FRIDAY 27 NOVEMBER 2026", 5, INK, bold=True)
    c.text(M, 92, "What happened, where, and why it matters.", 2, GRAY)
    stats = [
        (str(len(stories)), "STORIES"),
        (str(len({s[1] for s in stories})), "REGIONS"),
        (str(source_count(stories)), "SOURCES"),
    ]
    sx = 742
    for i, (num, label) in enumerate(stats):
        bx = sx + i * 86
        c.rect(bx, 34, 80, 74, INK, 1)
        c.fill_rect(bx, 34, 80, 4, RED if i == 0 else NAVY)
        c.text_center(bx, 46, 80, num, 4, INK, bold=True)
        c.text_center(bx, 80, 80, label, 1, GRAY, bold=True)
    c.fill_rect(M, 116, CW, 2, INK)


def draw_timeline(c):
    y = 124
    c.fill_rect(M, y, CW, 44, NAVY)
    segw = CW // len(TIMELINE)
    for i, (time, label) in enumerate(TIMELINE):
        x = M + i * segw
        if i:
            c.fill_rect(x, y + 6, 1, 32, (90, 120, 160))
        c.text(x + 8, y + 6, time, 2, GOLD, bold=True)
        c.para(x + 8, y + 24, label, segw - 16, 1, WHITE, leading=9, max_lines=2)


def draw_regions(c, stories):
    y = 178
    x = M
    counts = {}
    for s in stories:
        counts[s[1]] = counts.get(s[1], 0) + 1
    for region in REGION_ORDER:
        label = REGION_SHORT.get(region, region) + " " + str(counts.get(region, 0))
        w = c.text_width(label, 1) + 16
        c.fill_rect(x, y, w, 20, WHITE)
        c.rect(x, y, w, 20, REGION_COLORS[region], 1)
        c.fill_rect(x, y, 4, 20, REGION_COLORS[region])
        c.text_center(x + 4, y + 6, w - 4, label, 1, INK, bold=True)
        x += w + 6


def draw_hero(c, story, x, y, w, h):
    c.fill_rect(x, y, w, h, WHITE)
    c.rect(x, y, w, h, INK, 1)
    c.fill_rect(x, y, w, 4, REGION_COLORS[story["region"]])
    pad = 9
    iw = w - 2 * pad
    c.clip = (x + pad, y + 9, iw, 64)
    ART[story["art"]](c, x + pad, y + 9, iw, 64)
    c.clip = None
    c.rect(x + pad, y + 9, iw, 64, INK, 1)
    ky = y + 80
    c.fill_rect(x + pad, ky + 1, 7, 7, RED)
    c.text(x + pad + 12, ky, story["place"] + " - " + story["cat"], 1, NAVY, bold=True)
    c.text_right(x + pad, ky, iw, story["source"], 1, GRAY)
    c.para(x + pad, y + 93, story["head"], iw, 3, INK, leading=23, max_lines=2, bold=True)
    c.para(x + pad, y + 143, story["deck"], iw, 2, GRAY, leading=16, max_lines=3)
    wy = y + 196
    c.text(x + pad, wy, "WHY:", 2, RED, bold=True)
    c.para(x + pad + 52, wy, story["why"], iw - 52, 2, INK, leading=16, max_lines=2)


def draw_heroes(c):
    y = 208
    h = 238
    w = (CW - 24) // 3
    for i, story in enumerate(HEROES):
        draw_hero(c, story, M + i * (w + 12), y, w, h)


def draw_mid(c, item, x, y, w, h):
    place, region, head, deck, source = item
    c.fill_rect(x, y, w, h, WHITE)
    c.rect(x, y, w, h, INK, 1)
    c.fill_rect(x, y, w, 4, REGION_COLORS[region])
    pad = 7
    iw = w - 2 * pad
    c.text(x + pad, y + 8, place, 1, NAVY, bold=True)
    c.text_right(x + pad, y + 8, iw, source, 1, GRAY)
    c.para(x + pad, y + 19, head, iw, 2, INK, leading=16, max_lines=2, bold=True)
    c.para(x + pad, y + 53, deck, iw, 1, GRAY, leading=10, max_lines=3)


def draw_mids(c):
    y = 454
    cols = 4
    w = (CW - (cols - 1) * 12) // cols
    h = 88
    for i, item in enumerate(MIDS):
        row, col = divmod(i, cols)
        draw_mid(c, item, M + col * (w + 12), y + row * (h + 12), w, h)


def draw_briefs(c):
    x, y, w, h = M, 750, 648, 232
    c.fill_rect(x, y, w, h, WHITE)
    c.rect(x, y, w, h, INK, 1)
    c.fill_rect(x, y, w, 4, NAVY)
    c.text(x + 10, y + 9, "ALSO ON FRIDAY'S WIRE", 2, INK, bold=True)
    c.text_right(x + 10, y + 11, w - 20, "STORIES 16-42", 1, GRAY, bold=True)
    cols = 3
    colw = (w - 20 - (cols - 1) * 8) // cols
    row_h = 21
    top = y + 32
    for i, (place, _region, head, _source) in enumerate(BRIEFS):
        col, row = divmod(i, 9)
        bx = x + 10 + col * (colw + 8)
        by = top + row * row_h
        text = "%02d %s - %s" % (16 + i, place, head)
        c.para(bx, by, text, colw, 1, INK, leading=9, max_lines=2)


def draw_map(c, x, y, w, h):
    c.fill_rect(x, y, w, h, (238, 244, 240))
    c.rect(x, y, w, h, INK, 1)
    for gx in range(x + 26, x + w, 26):
        c.fill_rect(gx, y + 1, 1, h - 2, (214, 224, 216))
    for gy in range(y + 22, y + h, 22):
        c.fill_rect(x + 1, gy, w - 2, 1, (214, 224, 216))
    land = (178, 205, 190)
    c.ellipse(x + 48, y + 34, 34, 18, land)
    c.ellipse(x + 72, y + 74, 16, 24, land)
    c.ellipse(x + 150, y + 30, 26, 14, land)
    c.ellipse(x + 158, y + 68, 22, 26, land)
    c.ellipse(x + 214, y + 42, 52, 20, land)
    c.ellipse(x + 252, y + 76, 18, 12, land)
    c.ellipse(x + 282, y + 92, 18, 10, land)
    pins = [
        (48, 34, "NA"), (72, 74, "S.AM"), (150, 30, "EU"), (158, 68, "AF"),
        (190, 44, "ME"), (222, 56, "S.AS"), (250, 42, "E.AS"),
        (246, 76, "SE"), (276, 92, "OC"),
    ]
    for px, py, label in pins:
        c.circle(x + px, y + py, 4, RED)
        c.circle(x + px, y + py, 1, WHITE)
        if px > 235:
            c.text_right(x + px - 30, y + py - 3, 24, label, 1, NAVY, bold=True)
        else:
            c.text(x + px + 6, y + py - 3, label, 1, NAVY, bold=True)


def draw_side(c):
    x, y, w, h = 686, 750, 312, 232
    c.fill_rect(x, y, w, h, WHITE)
    c.rect(x, y, w, h, INK, 1)
    c.fill_rect(x, y, w, 4, TEAL)
    c.text(x + 10, y + 9, "COVERAGE MAP", 2, INK, bold=True)
    c.text_right(x + 10, y + 11, w - 20, "SCHEMATIC", 1, GRAY, bold=True)
    draw_map(c, x + 10, y + 32, w - 20, 104)
    dy = y + 146
    c.text(x + 10, dy, "DATE CHECK", 2, RED, bold=True)
    text = (
        "Counted: events that happened or were first reported on Friday "
        "27 Nov 2026 in at least one timezone. Left out: Cyber Monday "
        "sales (30 Nov), chess Game 4 (28 Nov), Ras Al Khaimah bus crash (24 Nov)."
    )
    c.para(x + 10, dy + 20, text, w - 20, 1, INK, leading=10, max_lines=6)


def draw_footer(c):
    c.fill_rect(M, 990, CW, 1, INK)
    c.text(M, 996, "Compiled from Friday wires and official statements. Times UTC, approximate.", 1, GRAY)
    c.text_right(M, 996, CW, "FRIDAY 27 NOV 2026", 1, INK, bold=True)


def draw_all(c):
    stories = all_stories()
    c.fill_rect(0, 0, W, H, PAPER)
    c.rect(10, 10, W - 20, H - 20, INK, 2)
    draw_header(c, stories)
    draw_timeline(c)
    draw_regions(c, stories)
    draw_heroes(c)
    draw_mids(c)
    draw_briefs(c)
    draw_side(c)
    draw_footer(c)


def main():
    canvas = Canvas()
    draw_all(canvas)
    outdir = os.environ.get("MAKEFUN_OUTPUT_DIR", "/output")
    write_png(canvas, os.path.join(outdir, "entry.png"))


if __name__ == "__main__":
    main()
