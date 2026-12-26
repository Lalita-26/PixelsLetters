"""Build the project's original 5×7 Latin display font using fontTools."""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROWS = {
    'A': '0E11111F111111', 'B': '1E11111E11111E', 'C': '0E11101010110E',
    'D': '1E11111111111E', 'E': '1F10101E10101F', 'F': '1F10101E101010',
    'G': '0E11101711110F', 'H': '1111111F111111', 'I': '0E04040404040E',
    'J': '0702020212120C', 'K': '11121418141211', 'L': '1010101010101F',
    'M': '111B1515111111', 'N': '11191513111111', 'O': '0E11111111110E',
    'P': '1E11111E101010', 'Q': '0E11111115120D', 'R': '1E11111E141211',
    'S': '0F10100E01011E', 'T': '1F040404040404', 'U': '1111111111110E',
    'V': '11111111110A04', 'W': '1111111515150A', 'X': '11110A040A1111',
    'Y': '11110A04040404', 'Z': '1F01020408101F',
    '0': '0E11131519110E', '1': '040C040404040E', '2': '0E11010204081F',
    '3': '1E01010E01011E', '4': '02060A121F0202', '5': '1F101E0101110E',
    '6': '0608101E11110E', '7': '1F010204080808', '8': '0E11110E11110E',
    '9': '0E11110F01020C', ':': '00040400040400', ' ': '00000000000000',
    '-': '0000001F000000', '.': '00000000000404',
}

glyphs = {'.notdef': TTGlyphPen(None).glyph()}
metrics = {'.notdef': (600, 0)}
cmap = {}
for char, rows in ROWS.items():
    name = f'g{ord(char)}'
    cmap[ord(char)] = name
    if char.isalpha():
        cmap[ord(char.lower())] = name
    pen = TTGlyphPen(None)
    for row in range(7):
        bits = int(rows[2 * row:2 * row + 2], 16)
        for column in range(5):
            if not bits & (16 >> column):
                continue
            x, y = column * 100, (6 - row) * 100
            pen.moveTo((x, y))
            pen.lineTo((x, y + 100))
            pen.lineTo((x + 100, y + 100))
            pen.lineTo((x + 100, y))
            pen.closePath()
    glyph = pen.glyph()
    glyph.recalcBounds(glyphs)
    glyphs[name] = glyph
    metrics[name] = (600, getattr(glyph, 'xMin', 0))

font = FontBuilder(1000, isTTF=True)
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap(cmap)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics)
font.setupHorizontalHeader(ascent=850, descent=-150)
font.setupNameTable({'familyName': 'Sky Pixels', 'styleName': 'Regular', 'uniqueFontIdentifier': 'Sky Pixels Regular 1', 'fullName': 'Sky Pixels Regular', 'psName': 'SkyPixels-Regular'})
font.setupOS2(sTypoAscender=850, sTypoDescender=-150, usWinAscent=850, usWinDescent=150)
font.setupPost()
font.save(Path(__file__).resolve().parents[1] / 'public' / 'SkyPixels.ttf')
