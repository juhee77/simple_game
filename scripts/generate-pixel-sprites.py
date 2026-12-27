#!/usr/bin/env python3
"""Generate crisp, cohesive pixel-art RGBA PNG sprites using only Python stdlib.

Outputs:
  - assets/sprites/chrono-lock/     (22 sprites, 16x16 scaled 4x -> 64x64)
"""
import os
import struct
import zlib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CHRONO_DIR = os.path.join(ROOT, 'assets', 'sprites', 'chrono-lock')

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



if __name__ == '__main__':
    n1 = generate_chrono_sprites()
    print(f'Generated {n1} chrono-lock sprites in {CHRONO_DIR}')
