from pathlib import Path
import pymupdf as pdf

root = Path(__file__).resolve().parents[1]
out = root / '.design'
out.mkdir(exist_ok=True)
doc = pdf.open(root / 'Desktop _ mobile.pdf')
page = doc[0]
for i, (top, bottom) in enumerate([(0, 1100), (1050, 2250), (2200, 3650), (3600, 4900), (4800, 6451)]):
    page.get_pixmap(matrix=pdf.Matrix(.8, .8), clip=pdf.Rect(0, top, 1440, bottom)).save(out / f'desktop-{i}.png')
doc[2].get_pixmap(matrix=pdf.Matrix(.7, .7)).save(out / 'mobile.png')
doc[2].get_pixmap(clip=pdf.Rect(0, 0, 414, 950)).save(out / 'mobile-hero.png')
kit = pdf.open(root / 'UI kit _ wirerames.pdf')
kit[0].get_pixmap().save(out / 'tokens.png')
print('Fonts:', page.get_fonts())
print('Images:', [(i[0], i[2], i[3], [list(r) for r in page.get_image_rects(i[0])]) for i in page.get_images()])
