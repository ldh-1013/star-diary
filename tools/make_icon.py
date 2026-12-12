# 별이 되는 일기 아이콘을 코드로 그립니다 (AI 생성 아님).
# 1024px 캔버스에: 둥근 사각형 밤하늘 → 대각선 은하수(흐린 성운 + 작은 별 먼지) → 먼 별 → 초승달 → 큰 별 하나.
import math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
S = 1024
random.seed(20261212)
def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

# 1) 배경: 위는 깊은 남색, 아래는 보랏빛이 도는 세로 그라데이션
bg = Image.new('RGB', (S, S))
top, mid, bot = (6, 8, 32), (14, 16, 56), (40, 26, 78)
for y in range(S):
    t = y / (S - 1)
    c = lerp(top, mid, t / .6) if t < .6 else lerp(mid, bot, (t - .6) / .4)
    ImageDraw.Draw(bg).line([(0, y), (S, y)], fill=c)
img = bg.convert('RGBA')

# 은하수 띠: 왼쪽 아래 → 오른쪽 위
def band(t):
    return (S * (-.05 + 1.1 * t), S * (.95 - .9 * t) + S * .04 * math.sin(t * 6))
def add_light(layer, blur):
    global img
    img = Image.alpha_composite(img, layer.filter(ImageFilter.GaussianBlur(blur)) if blur else layer)

# 2) 성운: 크고 흐린 색 얼룩을 띠를 따라 겹침
neb = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(neb)
cols = [(120, 140, 255), (176, 120, 255), (255, 150, 205), (110, 200, 255)]
for k in range(26):
    x, y = band((k + random.random()) / 26)
    r = S * (.07 + random.random() * .09)
    c = cols[k % 4]
    d.ellipse([x - r, y - r, x + r, y + r], fill=c + (int(55 + random.random() * 40),))
add_light(neb, 70)

# 3) 별 먼지: 띠 주변에 정규분포로 흩뿌린 작은 점
dust = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(dust)
for i in range(2600):
    t = random.random(); x, y = band(t)
    off = random.gauss(0, S * .06)
    x += off * .7; y += off * .7
    r = .8 + random.random() ** 3 * 2.6
    a = int(60 + random.random() * 170)
    c = random.choice([(255, 230, 210), (210, 220, 255), (245, 246, 255)])
    d.ellipse([x - r, y - r, x + r, y + r], fill=c + (a,))
add_light(dust, 0.6)

# 4) 먼 별: 화면 전체에 드문드문
far = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(far)
for i in range(70):
    x, y = random.random() * S, random.random() * S
    r = 1.2 + random.random() * 2.2
    d.ellipse([x - r, y - r, x + r, y + r], fill=(235, 238, 255, int(90 + random.random() * 150)))
add_light(far, 0.5)

# 5) 초승달: 밝은 원에서 살짝 옆으로 민 원을 빼서 모양을 만듦
mx, my, mr = S * .74, S * .26, S * .085
moon = Image.new('L', (S, S), 0); md = ImageDraw.Draw(moon)
md.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=255)
cut = Image.new('L', (S, S), 0); ImageDraw.Draw(cut).ellipse([mx - mr * .55, my - mr * 1.08, mx + mr * 1.45, my + mr * .92], fill=255)
moon = ImageChops.subtract(moon, cut).filter(ImageFilter.GaussianBlur(1.2))
glow = Image.new('RGBA', (S, S), (255, 226, 170, 0)); glow.putalpha(moon.filter(ImageFilter.GaussianBlur(30)).point(lambda v: v * .55))
img = Image.alpha_composite(img, glow)
mlayer = Image.new('RGBA', (S, S), (255, 244, 222, 0)); mlayer.putalpha(moon)
img = Image.alpha_composite(img, mlayer)

# 6) 큰 별 하나: 부드러운 빛 + 네 갈래 빛줄기 + 하얀 중심 (일기 한 편 = 별 하나)
sx, sy = S * .42, S * .58
halo = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(halo)
for rr, a in [(S * .2, 30), (S * .12, 60), (S * .065, 120)]:
    d.ellipse([sx - rr, sy - rr, sx + rr, sy + rr], fill=(255, 224, 160, a))
add_light(halo, 40)
star = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(star)
def spike(L, w):
    pts = [(sx, sy - L), (sx + w, sy - w), (sx + L, sy), (sx + w, sy + w), (sx, sy + L), (sx - w, sy + w), (sx - L, sy), (sx - w, sy - w)]
    return pts
d.polygon(spike(S * .22, S * .03), fill=(255, 226, 170, 200))
add_light(star, 9)
core = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(core)
d.polygon(spike(S * .17, S * .016), fill=(255, 250, 236, 255))
r = S * .028; d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(255, 255, 255, 255))
add_light(core, 2.2)

# 7) 둥근 사각형으로 오리기 (윈도우 11 아이콘 느낌의 모서리)
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([24, 24, S - 24, S - 24], radius=210, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(1))
out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); out.paste(img, (0, 0), mask)
out.save('./build/icon.png')
out.resize((512, 512), Image.LANCZOS).save('./build/icon-512.png')
out.save('./build/icon.ico', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)])
print('done')
