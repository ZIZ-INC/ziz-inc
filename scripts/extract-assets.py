"""Export original PDF artwork; no generated replacement graphics."""
from pathlib import Path
import io
import pymupdf as pdf
from PIL import Image

root = Path(__file__).resolve().parents[1]
out = root / 'public' / 'assets'
out.mkdir(parents=True, exist_ok=True)
doc = pdf.open(root / 'Desktop _ mobile.pdf')
assets = {204: 'hero', 214: 'web', 152: 'mobile', 226: 'ai', 142: 'saas', 118: 'fura', 102: 'cars', 108: 'halal', 96: 'erten', 12: 'technology', 18: 'astana', 24: 'halyk', 30: 'terricon', 48: 'nazarbayev'}
images = {i[0]: i for i in doc[0].get_images()}
for xref, name in assets.items():
    pix = pdf.Pixmap(doc, xref)
    if images[xref][1]:
        pix = pdf.Pixmap(pix, pdf.Pixmap(doc, images[xref][1]))
    image = Image.open(io.BytesIO(pix.tobytes('png')))
    image.thumbnail((1800, 1800))
    image.save(out / f'{name}.webp', 'WEBP', quality=90)
# The logo is vector artwork in the PDF, exported at 3x.
doc[0].get_pixmap(matrix=pdf.Matrix(3, 3), clip=pdf.Rect(79, 83, 112, 119), alpha=True).save(out / 'logo-mark.png')
print('Exported', len(assets) + 1, 'original assets')
