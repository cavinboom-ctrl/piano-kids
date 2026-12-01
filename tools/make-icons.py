# 앱 아이콘 만들기. 외부 라이브러리 없이 PNG를 직접 쓴다.
# 사용: python tools/make-icons.py  (앱 폴더에서 실행)
import struct
import zlib


def png(size, path):
    bg, white, black, edge = (255, 138, 61), (255, 255, 255), (45, 38, 32), (200, 190, 175)
    m = size * 0.16
    kw = (size - 2 * m) / 4
    top, bot = size * 0.24, size * 0.80
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            c = bg
            if m <= x < size - m and top <= y < bot:
                c = white
                k = (x - m) / kw
                if abs(k - round(k)) * kw < size * 0.012 and 0 < round(k) < 4:
                    c = edge
                for b in (1, 2, 3):
                    if abs(x - (m + b * kw)) < kw * 0.28 and y < top + (bot - top) * 0.58:
                        c = black
            row += bytes(c)
        rows.append(bytes(row))

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)

    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)))
        f.write(chunk(b'IDAT', zlib.compress(b''.join(rows), 9)))
        f.write(chunk(b'IEND', b''))


png(192, 'icons/icon-192.png')
png(512, 'icons/icon-512.png')
