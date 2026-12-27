#!/usr/bin/env python3
"""Generate crisp, cohesive pixel-art RGBA PNG sprites using only Python stdlib.

Outputs:
  - assets/sprites/chrono-lock/     (22 sprites, 16x16 scaled 4x -> 64x64)
  - assets/sprites/solitary-memory/ (34 sprites, 16x16 / 24x24 / 32x24 scaled 4x)
"""
import os
import struct
import zlib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CHRONO_DIR = os.path.join(ROOT, 'assets', 'sprites', 'chrono-lock')
SOLITARY_DIR = os.path.join(ROOT, 'assets', 'sprites', 'solitary-memory')

SCALE = 4


def hex_rgba(h, a=255):
    h = h.lstrip('#')
    if len(h) == 8:
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(h[6:8], 16))
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def write_png(path, w, h, pixels):
    """pixels: flat list of (r,g,b,a) length w*h, scaled nearest-neighbor by SCALE."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sw, sh = w * SCALE, h * SCALE
    raw = bytearray()
    for y in range(h):
        row_bytes = bytearray()
        row_bytes.append(0)  # filter type 0
        for x in range(w):
            r, g, b, a = pixels[y * w + x]
            row_bytes.extend([r, g, b, a] * SCALE)
        for _ in range(SCALE):
            raw.extend(row_bytes)

    def chunk(ctype, data):
        c = ctype + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xFFFFFFFF)

    ihdr = struct.pack('>IIBBBBB', sw, sh, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), 9)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


class Canvas:
    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.px = [(0, 0, 0, 0)] * (w * h)

    def set(self, x, y, col):
        if col is None:
            return
        ix, iy = int(x), int(y)
        if 0 <= ix < self.w and 0 <= iy < self.h:
            c = hex_rgba(col) if isinstance(col, str) else col
            if c[3] == 255:
                self.px[iy * self.w + ix] = c
            elif c[3] > 0:
                br, bg, bb, ba = self.px[iy * self.w + ix]
                alpha = c[3] / 255.0
                inv = 1.0 - alpha
                out_a = c[3] + ba * inv
                if out_a > 0:
                    r = int((c[0] * c[3] + br * ba * inv) / out_a)
                    g = int((c[1] * c[3] + bg * ba * inv) / out_a)
                    b = int((c[2] * c[3] + bb * ba * inv) / out_a)
                    self.px[iy * self.w + ix] = (r, g, b, int(min(255, out_a)))

    def rect(self, x, y, w, h, col):
        for dy in range(h):
            for dx in range(w):
                self.set(x + dx, y + dy, col)

    def border(self, x, y, w, h, col):
        for dx in range(w):
            self.set(x + dx, y, col)
            self.set(x + dx, y + h - 1, col)
        for dy in range(h):
            self.set(x, y + dy, col)
            self.set(x + w - 1, y + dy, col)

    def line(self, x0, y0, x1, y1, col):
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.set(x0, y0, col)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def hline(self, x, y, w, col):
        self.rect(x, y, w, 1, col)

    def vline(self, x, y, h, col):
        self.rect(x, y, 1, h, col)

    def circle(self, cx, cy, r, col, fill=True):
        r2 = r * r
        for y in range(int(cy - r - 1), int(cy + r + 2)):
            for x in range(int(cx - r - 1), int(cx + r + 2)):
                d2 = (x - cx) ** 2 + (y - cy) ** 2
                if fill:
                    if d2 <= r2:
                        self.set(x, y, col)
                else:
                    if (r - 1) ** 2 < d2 <= r2:
                        self.set(x, y, col)

    def outline(self, col='#121521'):
        """Add 4-neighbor dark pixel outline around non-transparent pixels."""
        c = hex_rgba(col)
        src = list(self.px)
        for y in range(self.h):
            for x in range(self.w):
                if src[y * self.w + x][3] > 0:
                    continue
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < self.w and 0 <= ny < self.h and src[ny * self.w + nx][3] > 0:
                        self.px[y * self.w + x] = c
                        break

    def draw_art(self, rows, pal):
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch != '.' and ch != ' ' and ch in pal:
                    self.set(x, y, pal[ch])

    def save(self, path):
        write_png(path, self.w, self.h, self.px)


def from_grid(rows, pal, out_path, do_outline=False, outline_col='#121521'):
    h = len(rows)
    w = len(rows[0])
    c = Canvas(w, h)
    c.draw_art(rows, pal)
    if do_outline:
        c.outline(outline_col)
    c.save(out_path)


# ==============================================================================
# CHRONO-LOCK SPRITES (22 PNGs, 16x16 -> 64x64)
# ==============================================================================
INK = '#121521'


def generate_chrono_sprites():
    count = 0

    # 1. floor-past.png (warm amber cobblestone)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#4a3525')
    # Alternating stone tiles
    stones = [
        (0, 0, 7, 7), (8, 0, 8, 7),
        (0, 8, 4, 8), (5, 8, 7, 8), (13, 8, 3, 8)
    ]
    for sx, sy, sw, sh in stones:
        c.rect(sx, sy, sw, sh, '#5e432e')
        c.hline(sx, sy, sw, '#705138')
        c.vline(sx, sy, sh, '#6b4c35')
        c.hline(sx, sy + sh - 1, sw, '#3d2b1f')
        c.vline(sx + sw - 1, sy, sh, '#3d2b1f')
    for px, py in [(2, 3), (5, 5), (10, 2), (13, 5), (2, 11), (8, 12), (10, 10)]:
        c.set(px, py, '#4e3726')
    for px, py in [(1, 1), (9, 1), (6, 9), (14, 9)]:
        c.set(px, py, '#846044')
    c.save(os.path.join(CHRONO_DIR, 'floor-past.png')); count += 1

    # 2. floor-present.png (cold slate lab tile)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#141c2f')
    c.rect(1, 1, 14, 14, '#1b253d')
    c.hline(1, 1, 14, '#253252')
    c.vline(1, 1, 14, '#222f4d')
    c.hline(1, 14, 14, '#101727')
    c.vline(14, 1, 14, '#101727')
    # Subtle grid corners / rivets
    for rx, ry in [(2, 2), (13, 2), (2, 13), (13, 13)]:
        c.set(rx, ry, '#324269')
    # faint center seam cross
    c.hline(7, 8, 2, '#161f34')
    c.vline(8, 7, 2, '#161f34')
    c.set(5, 4, '#212d49')
    c.set(11, 11, '#172036')
    c.save(os.path.join(CHRONO_DIR, 'floor-present.png')); count += 1

    # 3. wall-past.png (warm dressed stone wall with bevelled cap)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#2b1e15')
    # Top cap
    c.rect(1, 1, 14, 7, '#a87e51')
    c.hline(1, 1, 14, '#dfb87a')
    c.hline(1, 2, 14, '#c79b64')
    c.hline(1, 7, 14, '#6b4c35')
    c.vline(7, 2, 5, '#7a583d')
    # Front face bricks
    c.rect(1, 8, 14, 7, '#5a3f2b')
    c.hline(1, 8, 14, '#3d2b1f')
    c.hline(1, 11, 14, '#3d2b1f')
    c.vline(5, 8, 3, '#3d2b1f')
    c.vline(11, 8, 3, '#3d2b1f')
    c.vline(8, 11, 4, '#3d2b1f')
    c.vline(2, 11, 4, '#3d2b1f')
    c.hline(2, 9, 3, '#73533a')
    c.hline(6, 9, 5, '#6b4c35')
    c.hline(9, 12, 5, '#6b4c35')
    c.hline(3, 12, 5, '#73533a')
    c.border(0, 0, 16, 16, INK)
    c.save(os.path.join(CHRONO_DIR, 'wall-past.png')); count += 1

    # 4. wall-present.png (cold reinforced steel bulkhead)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#0f1626')
    # Top panel
    c.rect(1, 1, 14, 7, '#3b4b6e')
    c.hline(1, 1, 14, '#64748b')
    c.hline(1, 2, 14, '#4d6089')
    c.hline(1, 7, 14, '#1e2942')
    # Front armored face
    c.rect(1, 8, 14, 7, '#222e47')
    c.hline(1, 8, 14, '#171f33')
    c.hline(1, 9, 14, '#2d3b59')
    # Glowing trim stripe
    c.hline(2, 11, 12, '#1e3a5f')
    c.hline(3, 11, 3, '#38bdf8')
    c.hline(10, 11, 3, '#38bdf8')
    # Rivets
    for rx, ry in [(2, 3), (13, 3), (2, 13), (13, 13)]:
        c.set(rx, ry, '#94a3b8')
    c.border(0, 0, 16, 16, INK)
    c.save(os.path.join(CHRONO_DIR, 'wall-present.png')); count += 1

    # 5. crumble-past.png (heavily cracked brick wall in Past - solid)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#2b1e15')
    c.rect(1, 1, 14, 7, '#997047')
    c.hline(1, 1, 14, '#c79b64')
    c.hline(1, 7, 14, '#5a3f2b')
    c.rect(1, 8, 14, 7, '#543b28')
    c.hline(1, 11, 14, '#332318')
    c.vline(6, 8, 3, '#332318')
    c.vline(10, 11, 4, '#332318')
    # Big dark jagged cracks + amber warning glints
    crack = [(7, 1), (7, 2), (8, 3), (7, 4), (6, 5), (6, 6), (7, 7), (8, 8), (8, 9), (9, 10), (7, 11), (6, 12), (5, 13), (4, 14)]
    for cx, cy in crack:
        c.set(cx, cy, INK)
        c.set(cx + 1, cy, '#dfb87a')
    for cx, cy in [(8, 5), (9, 5), (10, 6), (5, 9), (4, 10)]:
        c.set(cx, cy, '#2b1e15')
    c.border(0, 0, 16, 16, INK)
    c.save(os.path.join(CHRONO_DIR, 'crumble-past.png')); count += 1

    # 6. crumble-present.png (walkable rubble floor in Present)
    c = Canvas(16, 16)
    # base floor
    c.rect(0, 0, 16, 16, '#141c2f')
    c.rect(1, 1, 14, 14, '#1b253d')
    # scattered rubble chunks (warm faded stone remnants)
    chunks = [
        (2, 2, 4, 3, '#64748b', '#94a3b8'),
        (9, 3, 4, 2, '#475569', '#64748b'),
        (1, 9, 5, 4, '#526073', '#7f8ea3'),
        (8, 8, 5, 3, '#64748b', '#94a3b8'),
        (11, 12, 3, 2, '#475569', '#64748b'),
        (6, 5, 3, 2, '#5c5346', '#8a7a66'),
        (3, 6, 2, 2, '#7a6852', '#a89275'),
    ]
    for rx, ry, rw, rh, base, hi in chunks:
        c.rect(rx, ry, rw, rh, base)
        c.hline(rx, ry, rw, hi)
        c.hline(rx, ry + rh - 1, rw, '#111827')
    c.save(os.path.join(CHRONO_DIR, 'crumble-present.png')); count += 1

    # 7. pit-past.png (deep dark chasm in Past)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#100b08')
    c.rect(1, 1, 14, 2, '#2b1e15')
    c.hline(1, 0, 14, '#6b4c35')
    c.rect(1, 3, 14, 1, '#1a120d')
    c.vline(0, 0, 16, '#3d2b1f')
    c.vline(15, 0, 16, '#3d2b1f')
    c.hline(0, 15, 16, '#3d2b1f')
    # faint jagged rocks below
    c.rect(3, 8, 3, 2, '#1f1610')
    c.rect(9, 10, 4, 2, '#1f1610')
    c.set(6, 13, '#281d15')
    c.save(os.path.join(CHRONO_DIR, 'pit-past.png')); count += 1

    # 8. pit-present.png (collapsed floor hole in Present)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#070a12')
    # Jagged broken concrete rim
    c.hline(0, 0, 16, '#3b4b6e')
    c.hline(0, 1, 16, '#26324d')
    c.vline(0, 0, 16, '#2d3b59')
    c.vline(15, 0, 16, '#2d3b59')
    c.hline(0, 15, 16, '#2d3b59')
    # broken slab teeth
    for bx, bw in [(1, 2), (5, 3), (11, 4)]:
        c.rect(bx, 2, bw, 1, '#3b4b6e')
    c.rect(1, 3, 1, 2, '#26324d')
    c.rect(13, 3, 2, 1, '#26324d')
    # subtle danger diagonal hatch / abyss blue glow
    c.set(4, 11, '#10203a')
    c.set(5, 12, '#10203a')
    c.set(10, 9, '#10203a')
    c.set(11, 10, '#10203a')
    # tiny red warning dot on top edge
    c.set(2, 0, '#ef4444')
    c.set(13, 0, '#ef4444')
    c.save(os.path.join(CHRONO_DIR, 'pit-present.png')); count += 1

    # 9. player-past.png (pixel researcher with glowing amber chronometer)
    pal_p_past = {
        'K': INK,
        'H': '#5c3a21', 'h': '#8c5a32',  # hair
        'S': '#f5cba7', 's': '#d4a373',  # skin
        'C': '#f5efe6', 'c': '#d6cbb9',  # warm lab coat
        'A': '#f59e0b', 'g': '#fde047',  # amber chrono scarf/device
        'P': '#4a3525', 'B': '#2b1e15',  # pants & boots
        'E': '#1f160f',
    }
    grid_player = [
        '.....KKKKKK.....',
        '....KHHHHHHK....',
        '...KHHhhhhHHK...',
        '...KHSSSSSSHK...',
        '...KSSESSESSK...',
        '...KSSSSSSSSK...',
        '....KAAgAAK.....',
        '...KCCCAACCK....',
        '..KCCcAAgAcCK...',
        '..KSCcCCCcCSK...',
        '...KCCCCCCCK....',
        '...KcCCCCCCK....',
        '....KPPPPPK.....',
        '....KPP.PPK.....',
        '....KBB.BBK.....',
        '....KKK.KKK.....',
    ]
    from_grid(grid_player, pal_p_past, os.path.join(CHRONO_DIR, 'player-past.png')); count += 1

    # 10. player-present.png (same researcher with cyan neon chronometer)
    pal_p_pres = {
        'K': INK,
        'H': '#334155', 'h': '#64748b',
        'S': '#fde2c8', 's': '#d9b596',
        'C': '#e2e8f0', 'c': '#94a3b8',
        'A': '#38bdf8', 'g': '#bae6fd',
        'P': '#1e293b', 'B': '#0f172a',
        'E': '#0f172a',
    }
    from_grid(grid_player, pal_p_pres, os.path.join(CHRONO_DIR, 'player-present.png')); count += 1

    # 11. crate-past.png (wooden causal crate with brass bands)
    c = Canvas(16, 16)
    c.rect(1, 1, 14, 14, '#8c5e35')
    c.hline(1, 1, 14, '#dfb87a')
    c.vline(1, 1, 14, '#c79b64')
    c.hline(1, 14, 14, '#4a3019')
    c.vline(14, 1, 14, '#4a3019')
    # planks
    c.hline(2, 5, 12, '#6b4423')
    c.hline(2, 10, 12, '#6b4423')
    # diagonal brace
    c.line(2, 2, 13, 13, '#a87544')
    c.line(3, 2, 13, 12, '#dfb87a')
    c.line(2, 3, 12, 13, '#6b4423')
    # brass corner brackets
    for bx, by in [(1, 1), (12, 1), (1, 12), (12, 12)]:
        c.rect(bx, by, 3, 3, '#f59e0b')
        c.set(bx + 1, by + 1, '#fde047')
    # glowing amber core mark
    c.rect(6, 6, 4, 4, '#6b4423')
    c.rect(7, 7, 2, 2, '#fde047')
    c.border(0, 0, 16, 16, INK)
    c.save(os.path.join(CHRONO_DIR, 'crate-past.png')); count += 1

    # 12. crate-present.png (aged mossy steel-bound crate)
    c = Canvas(16, 16)
    c.rect(1, 1, 14, 14, '#4a5568')
    c.hline(1, 1, 14, '#94a3b8')
    c.vline(1, 1, 14, '#718096')
    c.hline(1, 14, 14, '#1e293b')
    c.vline(14, 1, 14, '#1e293b')
    # faded wood inset
    c.rect(3, 3, 10, 10, '#5a5042')
    c.hline(3, 6, 10, '#3e372e')
    c.hline(3, 9, 10, '#3e372e')
    c.line(3, 3, 12, 12, '#6b604f')
    # moss tufts
    for mx, my in [(2, 2), (3, 2), (2, 3), (12, 11), (13, 11), (12, 12)]:
        c.set(mx, my, '#22c55e')
    c.set(3, 3, '#4ade80')
    # cyan chrono seal
    c.rect(6, 6, 4, 4, '#1e293b')
    c.rect(7, 7, 2, 2, '#38bdf8')
    c.border(0, 0, 16, 16, INK)
    c.save(os.path.join(CHRONO_DIR, 'crate-present.png')); count += 1

    # 13. crate-bridge.png (crate sunk into pit forming walkable flat bridge)
    c = Canvas(16, 16)
    # pit border
    c.rect(0, 0, 16, 16, '#0b1020')
    # flat sturdy wooden bridge surface flush with floor
    c.rect(1, 1, 14, 14, '#6b4c35')
    c.hline(1, 1, 14, '#a87e51')
    c.hline(1, 14, 14, '#3d2b1f')
    for py in (4, 8, 12):
        c.hline(1, py, 14, '#3d2b1f')
        c.hline(1, py + 1, 14, '#8c6542')
    # iron straps
    c.vline(3, 1, 14, '#64748b')
    c.vline(12, 1, 14, '#64748b')
    for ry in (2, 6, 10, 13):
        c.set(3, ry, '#cbd5e1')
        c.set(12, ry, '#cbd5e1')
    # faint cyan "walkable" edge marker
    c.set(7, 2, '#38bdf8')
    c.set(8, 2, '#38bdf8')
    c.set(7, 13, '#38bdf8')
    c.set(8, 13, '#38bdf8')
    c.border(0, 0, 16, 16, '#26324d')
    c.save(os.path.join(CHRONO_DIR, 'crate-bridge.png')); count += 1

    # 14. plate-off.png (unpressed pressure plate)
    c = Canvas(16, 16)
    c.rect(2, 2, 12, 12, '#334155')
    c.border(2, 2, 12, 12, INK)
    c.rect(4, 4, 8, 8, '#64748b')
    c.hline(4, 4, 8, '#94a3b8')
    c.hline(4, 11, 8, '#475569')
    c.rect(6, 6, 4, 4, '#ef4444')
    c.set(7, 7, '#fca5a5')
    c.save(os.path.join(CHRONO_DIR, 'plate-off.png')); count += 1

    # 15. plate-on.png (pressed glowing pressure plate)
    c = Canvas(16, 16)
    c.rect(2, 2, 12, 12, '#065f46')
    c.border(2, 2, 12, 12, INK)
    c.rect(4, 4, 8, 8, '#15803d')
    c.rect(6, 6, 4, 4, '#4ade80')
    c.rect(7, 7, 2, 2, '#dcfce7')
    c.save(os.path.join(CHRONO_DIR, 'plate-on.png')); count += 1

    # 16. gate-closed.png (security barrier closed)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 3, '#334155')
    c.rect(0, 13, 16, 3, '#334155')
    c.hline(0, 0, 16, INK)
    c.hline(0, 15, 16, INK)
    # vertical laser/steel bars
    for bx in (2, 6, 10, 13):
        c.vline(bx, 3, 10, '#64748b')
        c.vline(bx + 1, 3, 10, '#ef4444')
    c.hline(0, 7, 16, '#991b1b')
    c.hline(0, 8, 16, '#ef4444')
    for rx in (3, 7, 11):
        c.set(rx, 8, '#fecaca')
    c.border(0, 0, 16, 16, INK)
    c.save(os.path.join(CHRONO_DIR, 'gate-closed.png')); count += 1

    # 17. gate-open.png (retracted open gate)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 3, '#1e293b')
    c.rect(0, 13, 16, 3, '#1e293b')
    c.rect(0, 3, 2, 10, '#334155')
    c.rect(14, 3, 2, 10, '#334155')
    c.hline(1, 1, 14, '#22c55e')
    c.hline(1, 14, 14, '#22c55e')
    c.set(2, 1, '#bbf7d0')
    c.set(13, 1, '#bbf7d0')
    c.save(os.path.join(CHRONO_DIR, 'gate-open.png')); count += 1

    # 18. seed-soil.png (fertile soil patch waiting for seed)
    c = Canvas(16, 16)
    c.rect(2, 3, 12, 10, '#3d2516')
    c.rect(3, 4, 10, 8, '#54331d')
    c.hline(4, 5, 8, '#6b4226')
    c.hline(4, 8, 8, '#6b4226')
    c.hline(4, 11, 8, '#4a2d19')
    # tiny golden sparkle indicator
    c.set(7, 7, '#fde047')
    c.set(8, 7, '#f59e0b')
    c.set(7, 8, '#f59e0b')
    c.outline(INK)
    c.save(os.path.join(CHRONO_DIR, 'seed-soil.png')); count += 1

    # 19. seed-planted.png (sprouting emerald seedling)
    c = Canvas(16, 16)
    c.rect(2, 8, 12, 6, '#3d2516')
    c.rect(3, 9, 10, 4, '#54331d')
    # stem & two bright leaves
    c.vline(7, 4, 7, '#15803d')
    c.vline(8, 4, 7, '#22c55e')
    c.rect(3, 4, 4, 3, '#22c55e')
    c.hline(4, 4, 3, '#86efac')
    c.rect(9, 3, 4, 3, '#22c55e')
    c.hline(9, 3, 3, '#86efac')
    c.set(7, 2, '#bbf7d0')
    c.outline(INK)
    c.save(os.path.join(CHRONO_DIR, 'seed-planted.png')); count += 1

    # 20. vine-bridge.png (thick lush vine bridge grown across chasm)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, '#0b1020')
    # intertwined vines horizontally & vertically
    c.rect(0, 2, 16, 12, '#14532d')
    for y in (3, 6, 9, 12):
        c.hline(0, y, 16, '#15803d')
    for x in (1, 5, 9, 13):
        c.rect(x, 2, 3, 3, '#22c55e')
        c.set(x + 1, 2, '#86efac')
        c.rect((x + 2) % 14, 7, 3, 3, '#22c55e')
        c.set((x + 3) % 14, 7, '#4ade80')
        c.rect(x, 11, 3, 3, '#22c55e')
    # small blossoms
    c.set(4, 5, '#fde047')
    c.set(11, 10, '#fde047')
    c.set(8, 4, '#f472b6')
    c.save(os.path.join(CHRONO_DIR, 'vine-bridge.png')); count += 1

    # 21. exit-locked.png (dimmed dormant portal in Past)
    c = Canvas(16, 16)
    c.rect(2, 1, 12, 14, '#3d2b1f')
    c.rect(3, 2, 10, 12, '#241a12')
    c.hline(2, 1, 12, '#6b4c35')
    # locked clock hands / bars
    c.vline(7, 3, 10, '#5a3f2b')
    c.vline(8, 3, 10, '#5a3f2b')
    c.rect(6, 7, 4, 4, '#a87e51')
    c.rect(7, 8, 2, 2, '#241a12')
    c.set(7, 5, '#fbbf24')
    c.set(8, 5, '#fbbf24')
    c.border(2, 1, 12, 14, INK)
    c.save(os.path.join(CHRONO_DIR, 'exit-locked.png')); count += 1

    # 22. exit-open.png (radiant cyan time portal in Present)
    c = Canvas(16, 16)
    c.rect(1, 1, 14, 14, '#1e293b')
    c.border(1, 1, 14, 14, INK)
    c.rect(2, 2, 12, 12, '#0284c7')
    c.rect(3, 3, 10, 10, '#38bdf8')
    c.rect(5, 4, 6, 8, '#7dd3fc')
    c.rect(6, 5, 4, 6, '#e0f2fe')
    c.rect(7, 6, 2, 4, '#ffffff')
    # portal frame lights
    for px, py in [(2, 1), (13, 1), (1, 7), (14, 7), (2, 14), (13, 14)]:
        c.set(px, py, '#fde047')
    c.save(os.path.join(CHRONO_DIR, 'exit-open.png')); count += 1

    return count


# ==============================================================================
# SOLITARY MEMORY SPRITES (34 PNGs: Room Objects + Inventory Items)
# ==============================================================================
def generate_solitary_sprites():
    count = 0

    # --- Zone 1: The Ward ---
    # 1. obj-bed.png (32x24)
    c = Canvas(32, 24)
    # legs & metal frame
    c.rect(2, 16, 2, 6, '#64748b')
    c.rect(28, 16, 2, 6, '#64748b')
    c.rect(2, 7, 2, 10, '#94a3b8')   # headboard
    c.rect(28, 11, 2, 6, '#94a3b8')  # footboard
    c.rect(3, 15, 26, 3, '#475569')  # rail
    # mattress & sheets
    c.rect(4, 10, 24, 5, '#e2e8f0')
    c.hline(4, 10, 24, '#f8fafc')
    c.hline(4, 14, 24, '#94a3b8')
    # pillow
    c.rect(5, 7, 6, 4, '#f8fafc')
    c.hline(5, 10, 6, '#cbd5e1')
    # teal blanket
    c.rect(12, 9, 16, 6, '#0284c7')
    c.hline(12, 9, 16, '#38bdf8')
    c.hline(12, 12, 16, '#0369a1')
    c.rect(12, 9, 2, 6, '#e2e8f0')  # folded cuff
    # subtle tucked diary corner under bed!
    c.rect(15, 19, 5, 3, '#b45309')
    c.hline(16, 19, 3, '#fbbf24')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-bed.png')); count += 1

    # 2. obj-clock.png (24x24) — digital wall clock frozen at 12:04 with peeking driver
    c = Canvas(24, 24)
    c.rect(2, 6, 20, 11, '#27344d')
    c.rect(3, 7, 18, 9, '#0f172a')
    c.hline(2, 6, 20, '#64748b')
    # red digital LED "12:04" (tiny 3x5 digits)
    # 1
    c.vline(5, 9, 5, '#f43f5e')
    # 2
    c.hline(7, 9, 3, '#f43f5e'); c.set(9, 10, '#f43f5e'); c.hline(7, 11, 3, '#f43f5e'); c.set(7, 12, '#f43f5e'); c.hline(7, 13, 3, '#f43f5e')
    # :
    c.set(11, 10, '#fb7185'); c.set(11, 12, '#fb7185')
    # 0
    c.hline(13, 9, 3, '#f43f5e'); c.vline(13, 9, 5, '#f43f5e'); c.vline(15, 9, 5, '#f43f5e'); c.hline(13, 13, 3, '#f43f5e')
    # 4
    c.vline(17, 9, 3, '#f43f5e'); c.hline(17, 11, 3, '#f43f5e'); c.vline(19, 9, 5, '#f43f5e')
    # peeking screwdriver tip from behind loose bottom-right corner
    c.line(18, 17, 20, 21, '#fbbf24')
    c.set(20, 21, '#e2e8f0')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-clock.png')); count += 1

    # 3. obj-vent-closed.png (24x24)
    c = Canvas(24, 24)
    c.rect(3, 5, 18, 14, '#3d4f70')
    c.rect(5, 7, 14, 10, '#1b2436')
    for sy in (8, 11, 14):
        c.hline(6, sy, 12, '#64748b')
        c.hline(6, sy + 1, 12, '#0f172a')
    # corner screws
    for sx, sy in [(4, 6), (19, 6), (4, 17), (19, 17)]:
        c.set(sx, sy, '#fbbf24')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-vent-closed.png')); count += 1

    # 4. obj-vent-open.png (24x24)
    c = Canvas(24, 24)
    c.rect(3, 5, 18, 14, '#3d4f70')
    c.rect(5, 7, 14, 10, '#070a12')
    # dangling opened louver cover
    c.rect(5, 17, 14, 4, '#64748b')
    c.hline(6, 18, 12, '#94a3b8')
    # faint cyan sparkle inside
    c.set(11, 11, '#38bdf8')
    c.set(12, 12, '#bae6fd')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-vent-open.png')); count += 1

    # 5. obj-iv-stand.png (24x24)
    c = Canvas(24, 24)
    # pole
    c.vline(11, 3, 17, '#94a3b8')
    c.vline(12, 3, 17, '#e2e8f0')
    # top hook
    c.hline(8, 3, 8, '#cbd5e1')
    c.set(8, 4, '#cbd5e1')
    c.set(15, 4, '#cbd5e1')
    # fluid bag
    c.rect(7, 5, 4, 6, '#7dd3fc')
    c.rect(7, 8, 4, 3, '#38bdf8')
    c.set(8, 6, '#e0f2fe')
    # tube
    c.line(9, 11, 14, 15, '#94a3b8')
    # base legs & wheels
    c.hline(6, 20, 12, '#64748b')
    c.set(6, 21, '#334155'); c.set(17, 21, '#334155'); c.set(11, 21, '#334155')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-iv-stand.png')); count += 1

    # 6. obj-whiteboard.png (32x24)
    c = Canvas(32, 24)
    c.rect(2, 3, 28, 16, '#475569')
    c.rect(4, 5, 24, 12, '#e2e8f0')
    c.hline(4, 5, 24, '#f8fafc')
    # scribbled notes & red mark
    c.hline(6, 7, 10, '#64748b')
    c.hline(6, 9, 14, '#94a3b8')
    c.hline(6, 12, 7, '#64748b')
    c.rect(20, 7, 5, 4, '#cbd5e1')
    c.set(22, 8, '#f43f5e')
    # tray & markers
    c.rect(3, 19, 26, 2, '#64748b')
    c.hline(7, 18, 4, '#38bdf8')
    c.hline(13, 18, 4, '#f43f5e')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-whiteboard.png')); count += 1

    # 7. obj-whiteboard-uv.png (32x24) — glowing purple UV formula revealed!
    c = Canvas(32, 24)
    c.rect(2, 2, 28, 17, '#3b2e5a')
    c.rect(4, 4, 24, 13, '#1e1633')
    c.hline(4, 4, 24, '#4c1d95')
    # bright UV glow writing "H+5" (row 5..9)
    # H (x=6..8)
    c.vline(6, 5, 5, '#e879f9'); c.hline(6, 7, 3, '#e879f9'); c.vline(8, 5, 5, '#e879f9')
    # + (x=10..12)
    c.hline(10, 7, 3, '#a855f7'); c.vline(11, 6, 3, '#a855f7')
    # 5 (x=14..16)
    c.hline(14, 5, 3, '#fde047'); c.set(14, 6, '#fde047'); c.hline(14, 7, 3, '#fde047'); c.set(16, 8, '#fde047'); c.hline(14, 9, 3, '#fde047')
    # bottom line "M×8" (row 11..15)
    # M (x=6..10)
    c.vline(6, 11, 5, '#e879f9'); c.set(7, 12, '#e879f9'); c.set(8, 13, '#e879f9'); c.set(9, 12, '#e879f9'); c.vline(10, 11, 5, '#e879f9')
    # x (x=12..14)
    c.set(12, 12, '#a855f7'); c.set(14, 12, '#a855f7'); c.set(13, 13, '#a855f7'); c.set(12, 14, '#a855f7'); c.set(14, 14, '#a855f7')
    # 8 (x=16..18)
    c.hline(16, 11, 3, '#fde047'); c.set(16, 12, '#fde047'); c.set(18, 12, '#fde047')
    c.hline(16, 13, 3, '#fde047'); c.set(16, 14, '#fde047'); c.set(18, 14, '#fde047')
    c.hline(16, 15, 3, '#fde047')
    # glowing UV sparkle accents
    c.set(22, 7, '#c084fc'); c.set(23, 8, '#e879f9'); c.set(24, 10, '#a855f7'); c.set(21, 13, '#e879f9')
    c.rect(3, 19, 26, 2, '#64748b')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-whiteboard-uv.png')); count += 1

    # 8. obj-door-locked.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 2, 16, 20, '#3d4f70')
    c.rect(6, 4, 12, 18, '#27344d')
    # reinforced glass window
    c.rect(8, 6, 8, 5, '#0f172a')
    c.line(9, 7, 11, 9, '#38bdf8')
    # keypad with red LED
    c.rect(14, 13, 3, 4, '#1b2436')
    c.set(15, 13, '#f43f5e')
    c.set(15, 15, '#94a3b8')
    # hazard stripe at bottom
    for hx in range(6, 18, 4):
        c.rect(hx, 19, 2, 2, '#fbbf24')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-door-locked.png')); count += 1

    # 9. obj-door-open.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 2, 16, 20, '#3d4f70')
    c.rect(6, 4, 12, 18, '#0c1b29')
    # bright corridor glow inside
    c.rect(8, 6, 8, 16, '#153e59')
    c.rect(10, 8, 4, 14, '#38bdf8')
    # green unlocked LED
    c.rect(15, 12, 2, 2, '#4ade80')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-door-open.png')); count += 1

    # --- Zone 2: Data Center ---
    # 10. obj-server-off.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 2, 16, 20, '#27344d')
    c.hline(4, 2, 16, '#3d4f70')
    for sy in (4, 8, 12, 16):
        c.rect(6, sy, 12, 3, '#1b2436')
        c.hline(7, sy + 1, 7, '#334155')
        c.set(16, sy + 1, '#f43f5e')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-server-off.png')); count += 1

    # 11. obj-server-on.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 2, 16, 20, '#27344d')
    c.hline(4, 2, 16, '#64748b')
    for idx, sy in enumerate((4, 8, 12, 16)):
        c.rect(6, sy, 12, 3, '#1b2436')
        c.hline(7, sy + 1, 7, '#38bdf8' if idx % 2 == 0 else '#4ade80')
        c.set(16, sy + 1, '#4ade80')
    # peeking keycard slot
    c.rect(8, 19, 6, 2, '#fbbf24')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-server-on.png')); count += 1

    # 12. obj-terminal-off.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 4, 16, 11, '#3d4f70')
    c.rect(6, 6, 12, 7, '#0f172a')
    c.set(7, 7, '#334155')
    # stand & keyboard
    c.rect(10, 15, 4, 3, '#27344d')
    c.rect(3, 18, 18, 3, '#475569')
    c.hline(5, 19, 14, '#64748b')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-terminal-off.png')); count += 1

    # 13. obj-terminal-on.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 4, 16, 11, '#3d4f70')
    c.rect(6, 6, 12, 7, '#0b2538')
    # 4 signal color blocks on screen
    c.rect(7, 7, 4, 2, '#38bdf8')
    c.rect(12, 7, 5, 2, '#4ade80')
    c.rect(7, 10, 4, 2, '#fbbf24')
    c.rect(12, 10, 5, 2, '#f43f5e')
    c.rect(10, 15, 4, 3, '#27344d')
    c.rect(3, 18, 18, 3, '#64748b')
    c.hline(5, 19, 14, '#38bdf8')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-terminal-on.png')); count += 1

    # 14. obj-toolbox-closed.png (24x24)
    c = Canvas(24, 24)
    c.hline(9, 7, 6, '#94a3b8')
    c.vline(9, 7, 3, '#94a3b8'); c.vline(14, 7, 3, '#94a3b8')
    c.rect(3, 10, 18, 10, '#be123c')
    c.hline(3, 10, 18, '#fb7185')
    c.hline(3, 14, 18, '#881337')
    c.rect(10, 13, 4, 3, '#fbbf24')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-toolbox-closed.png')); count += 1

    # 15. obj-toolbox-open.png (24x24)
    c = Canvas(24, 24)
    c.rect(3, 5, 18, 6, '#881337')
    c.rect(4, 6, 16, 4, '#4c0519')
    c.rect(3, 11, 18, 9, '#be123c')
    c.hline(3, 11, 18, '#fb7185')
    # tools peeking inside
    c.vline(7, 8, 4, '#94a3b8')
    c.rect(12, 8, 4, 4, '#fbbf24')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-toolbox-open.png')); count += 1

    # 16. obj-cable-box.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 3, 16, 18, '#475569')
    c.rect(6, 5, 12, 14, '#1e293b')
    # warning lightning bolt
    c.line(13, 7, 10, 11, '#fbbf24')
    c.hline(10, 11, 4, '#fbbf24')
    c.line(13, 11, 10, 16, '#fbbf24')
    # red spark/broken wire
    c.set(8, 16, '#f43f5e'); c.set(16, 8, '#f43f5e')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-cable-box.png')); count += 1

    # 17. obj-cable-box-fixed.png (24x24)
    c = Canvas(24, 24)
    c.rect(4, 3, 16, 18, '#475569')
    c.rect(6, 5, 12, 14, '#0f291e')
    c.line(13, 7, 10, 11, '#4ade80')
    c.hline(10, 11, 4, '#4ade80')
    c.line(13, 11, 10, 16, '#4ade80')
    c.rect(15, 6, 2, 2, '#4ade80')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-cable-box-fixed.png')); count += 1

    # 18. obj-core-door-locked.png (24x24)
    c = Canvas(24, 24)
    c.rect(3, 2, 18, 20, '#334155')
    c.rect(5, 4, 14, 18, '#1e293b')
    # heavy center split seam + vault wheel
    c.vline(12, 4, 18, INK)
    c.circle(12, 12, 4, '#64748b', fill=False)
    c.set(12, 12, '#f43f5e')
    # card reader
    c.rect(16, 13, 2, 4, '#0f172a')
    c.set(17, 13, '#f43f5e')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-core-door-locked.png')); count += 1

    # 19. obj-core-door-open.png (24x24)
    c = Canvas(24, 24)
    c.rect(3, 2, 18, 20, '#334155')
    c.rect(5, 4, 14, 18, '#1a102b')
    c.rect(7, 5, 10, 17, '#4c1d95')
    c.rect(9, 7, 6, 15, '#a855f7')
    c.rect(16, 13, 2, 2, '#4ade80')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-core-door-open.png')); count += 1

    # --- Zone 3: Core Chamber ---
    # 20. obj-core-idle.png (32x24)
    c = Canvas(32, 24)
    # pedestal
    c.rect(6, 17, 20, 5, '#3d4f70')
    c.hline(6, 17, 20, '#64748b')
    # glass housing
    c.rect(10, 4, 12, 13, '#1e293b')
    c.circle(16, 10, 4, '#a855f7')
    c.circle(16, 10, 2, '#e879f9')
    # 3 dim memory sockets on pedestal
    for sx in (10, 15, 20):
        c.rect(sx, 19, 2, 2, '#1b2436')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-core-idle.png')); count += 1

    # 21. obj-core-synced.png (32x24)
    c = Canvas(32, 24)
    c.rect(6, 17, 20, 5, '#3d4f70')
    c.hline(6, 17, 20, '#bae6fd')
    c.rect(10, 4, 12, 13, '#0f2f47')
    c.circle(16, 10, 5, '#38bdf8')
    c.circle(16, 10, 3, '#bae6fd')
    c.circle(16, 10, 1, '#ffffff')
    # rays
    for rx, ry in [(8, 6), (23, 6), (8, 14), (23, 14)]:
        c.set(rx, ry, '#fde047')
    # 3 glowing sockets
    for sx, sc in [(10, '#fbbf24'), (15, '#38bdf8'), (20, '#4ade80')]:
        c.rect(sx, 19, 2, 2, sc)
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-core-synced.png')); count += 1

    # 22. obj-oscilloscope.png (24x24)
    c = Canvas(24, 24)
    c.rect(2, 5, 20, 14, '#3d4f70')
    c.rect(4, 7, 11, 10, '#052e16')
    # sine wave pixels
    wave = [(4, 12), (5, 10), (6, 9), (7, 10), (8, 12), (9, 14), (10, 15), (11, 14), (12, 12), (13, 10), (14, 9)]
    for wx, wy in wave:
        c.set(wx, wy, '#4ade80')
    # knobs
    c.rect(17, 8, 3, 3, '#94a3b8'); c.set(18, 9, '#fbbf24')
    c.rect(17, 13, 3, 3, '#94a3b8'); c.set(18, 14, '#38bdf8')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-oscilloscope.png')); count += 1

    # 23. obj-capsule.png (24x24) — cryo stasis pod #077
    c = Canvas(24, 24)
    c.rect(6, 2, 12, 3, '#475569')
    c.rect(6, 19, 12, 3, '#475569')
    c.rect(7, 5, 10, 14, '#0c4a6e')
    c.vline(8, 6, 12, '#7dd3fc')  # glass reflection
    # silhouette inside
    c.circle(12, 9, 2, '#38bdf8')
    c.rect(10, 11, 4, 6, '#0284c7')
    # bubbles
    c.set(14, 7, '#bae6fd'); c.set(15, 13, '#bae6fd')
    c.set(12, 20, '#fbbf24')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-capsule.png')); count += 1

    # 24. obj-escape-hatch.png (24x24)
    c = Canvas(24, 24)
    c.rect(3, 3, 18, 18, '#3d4f70')
    c.rect(5, 5, 14, 14, '#15803d')
    c.rect(7, 7, 10, 10, '#4ade80')
    c.rect(9, 9, 6, 6, '#dcfce7')
    # upward arrow
    c.line(12, 8, 9, 11, '#14532d'); c.line(12, 8, 15, 11, '#14532d'); c.vline(12, 9, 6, '#14532d')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'obj-escape-hatch.png')); count += 1

    # --- Inventory Items (16x16 -> 64x64) ---
    # 25. item-diary.png
    from_grid([
        '................',
        '..KKKKKKKKKKK...',
        '..KBBBBBBBBBBK..',
        '..KBPppppppPBK..',
        '..KBPxxxxxxPBK..',
        '..KBPppppppPBK..',
        '..KBPxxRxxxPBK..',
        '..KBPppppppPBK..',
        '..KBPxxxxxxPBK..',
        '..KBPppppppPBK..',
        '..KBPxxxxxxPBK..',
        '..KBBpPPPPPpBK..',
        '...KKKKKKKKKK...',
        '................',
        '................',
        '................',
    ], {'K': INK, 'B': '#b45309', 'P': '#f5e6c8', 'p': '#e2cfa8', 'x': '#785a3c', 'R': '#f43f5e'},
        os.path.join(SOLITARY_DIR, 'item-diary.png')); count += 1

    # 26. item-uv.png (UV flashlight)
    c = Canvas(16, 16)
    c.rect(2, 6, 8, 4, '#475569')
    c.hline(2, 6, 8, '#94a3b8')
    c.rect(10, 5, 3, 6, '#64748b')
    c.rect(13, 6, 2, 4, '#e879f9')
    c.set(14, 5, '#a855f7'); c.set(14, 10, '#a855f7')
    c.set(5, 7, '#a855f7')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'item-uv.png')); count += 1

    # 27. item-pole.png (IV steel pole)
    c = Canvas(16, 16)
    c.line(3, 13, 12, 3, '#94a3b8')
    c.line(4, 13, 13, 3, '#e2e8f0')
    c.hline(10, 2, 4, '#cbd5e1')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'item-pole.png')); count += 1

    # 28. item-driver.png (flathead screwdriver)
    c = Canvas(16, 16)
    c.rect(3, 9, 4, 4, '#f59e0b')
    c.set(4, 10, '#fde047')
    c.line(7, 9, 12, 4, '#e2e8f0')
    c.set(13, 3, '#94a3b8')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'item-driver.png')); count += 1

    # 29. item-long-driver.png (combined long reach driver)
    c = Canvas(16, 16)
    c.line(2, 13, 10, 5, '#94a3b8')
    c.line(3, 13, 11, 5, '#e2e8f0')
    # glowing yellow tape binding & tip
    c.rect(7, 7, 3, 3, '#f59e0b')
    c.set(8, 8, '#fde047')
    c.line(11, 4, 13, 2, '#38bdf8')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'item-long-driver.png')); count += 1

    # 30. item-card.png (security keycard)
    c = Canvas(16, 16)
    c.rect(2, 4, 12, 8, '#e2e8f0')
    c.hline(2, 4, 12, '#38bdf8')
    c.hline(2, 5, 12, '#0284c7')
    c.rect(4, 8, 3, 2, '#fbbf24')
    c.hline(9, 8, 3, '#64748b')
    c.hline(9, 10, 2, '#94a3b8')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'item-card.png')); count += 1

    # 31. item-fuse.png (glowing glass fuse)
    c = Canvas(16, 16)
    c.rect(2, 6, 3, 4, '#cbd5e1')
    c.rect(11, 6, 3, 4, '#cbd5e1')
    c.rect(5, 6, 6, 4, '#1e293b')
    c.hline(5, 8, 6, '#fbbf24')
    c.set(7, 7, '#fde047'); c.set(8, 7, '#fde047')
    c.outline(INK)
    c.save(os.path.join(SOLITARY_DIR, 'item-fuse.png')); count += 1

    # 32-34. item-chip1..3.png (glowing memory chips in amber / cyan / green)
    for idx, (body, hi) in enumerate([('#d97706', '#fde047'), ('#0284c7', '#7dd3fc'), ('#15803d', '#86efac')], 1):
        c = Canvas(16, 16)
        # pins
        for px in (5, 7, 9, 11):
            c.set(px, 2, '#cbd5e1'); c.set(px, 13, '#cbd5e1')
        for py in (5, 7, 9, 11):
            c.set(2, py, '#cbd5e1'); c.set(13, py, '#cbd5e1')
        c.rect(4, 4, 8, 8, '#1e293b')
        c.rect(5, 5, 6, 6, body)
        c.rect(6, 6, 4, 4, hi)
        c.outline(INK)
        c.save(os.path.join(SOLITARY_DIR, f'item-chip{idx}.png')); count += 1

    return count


if __name__ == '__main__':
    n1 = generate_chrono_sprites()
    n2 = generate_solitary_sprites()
    print(f'Generated {n1} chrono-lock sprites in {CHRONO_DIR}')
    print(f'Generated {n2} solitary-memory sprites in {SOLITARY_DIR}')
    print(f'Total: {n1 + n2} PNG sprites')
