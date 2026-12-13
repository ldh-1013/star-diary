"""build/icon-source.png (검은 바탕 위의 둥근 사각형 그림)을 앱 아이콘 파일들로 바꿉니다.

하는 일
1. 검은 바탕이 아닌 부분(둥근 사각형)의 경계를 찾아 그만큼 잘라냅니다.
2. 1024x1024 로 맞춘 뒤, 모서리가 둥근 투명 마스크를 씌워 검은 바탕을 지웁니다.
   마스크는 4배 크기로 그렸다가 줄여서 가장자리가 계단 없이 부드럽게 보이게 합니다.
3. icon.png(1024), icon-512.png, 여러 크기가 들어간 icon.ico 를 만듭니다.

실행: python3 tools/prepare_icon.py   (저장소 맨 위 폴더에서)
"""
from PIL import Image, ImageDraw

SRC = 'build/icon-source.png'
SIZE = 1024
RADIUS_RATIO = 0.226   # 원본 그림의 모서리 반지름 / 한 변 길이 (2026-12-13 새 그림에서 잰 값: 반지름 약 246px / 한 변 약 1090px)
INSET = 6              # 가장자리의 어두운 테두리가 남지 않게 마스크를 조금 안쪽으로

im = Image.open(SRC).convert('RGB')
px = im.load()
W, H = im.size


def bright(p):
    return sum(p) > 45  # 검은 바탕(거의 0,0,0)과 그림을 구분하는 기준


# 가운데 가로줄과 세로줄을 훑어 그림이 시작하고 끝나는 위치를 찾습니다.
xs = [x for x in range(W) if bright(px[x, H // 2])]
ys = [y for y in range(H) if bright(px[W // 2, y])]
box = (xs[0], ys[0], xs[-1] + 1, ys[-1] + 1)

art = im.crop(box).resize((SIZE, SIZE), Image.LANCZOS).convert('RGBA')

# 둥근 사각형 마스크(4배로 그려서 줄임 = 안티앨리어싱)
S = 4
mask = Image.new('L', (SIZE * S, SIZE * S), 0)
r = int(SIZE * RADIUS_RATIO) * S
ImageDraw.Draw(mask).rounded_rectangle(
    (INSET * S, INSET * S, (SIZE - INSET) * S - 1, (SIZE - INSET) * S - 1), radius=r, fill=255)
art.putalpha(mask.resize((SIZE, SIZE), Image.LANCZOS))

art.save('build/icon.png')
art.resize((512, 512), Image.LANCZOS).save('build/icon-512.png')
art.save('build/icon.ico', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)])
print('crop', box, '-> build/icon.png, icon-512.png, icon.ico')
