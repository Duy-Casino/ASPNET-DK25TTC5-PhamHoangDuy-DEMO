"""Chạy sau: npx playwright test -c playwright.demo.config.ts
Chuyển video demo sang MP4, ghép 3 phần, xuất phụ đề gộp và file lời đọc thu âm (docx + txt)."""
import json, os, shutil, subprocess, sys
import numpy as np
from pathlib import Path
import docx
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

D = str(Path(__file__).resolve().parents[4] / 'thesis' / 'abs' / 'video-demo')
FF = shutil.which('ffmpeg') or 'ffmpeg'
FP = shutil.which('ffprobe') or 'ffprobe'
PARTS = [('1-hoc-vien', 'Phần 1 · Học viên'), ('2-giang-vien', 'Phần 2 · Giảng viên'), ('3-quan-tri', 'Phần 3 · Quản trị viên')]


def run(*a):
    subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def dur(f):
    return float(subprocess.check_output([FP, '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode().strip())


def ts(ms, sep=','):
    ms = int(round(ms))
    return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d}{sep}{ms%1000:03d}'


def mmss(ms):
    s = int(ms // 1000)
    return f'{s//60}:{s%60:02d}'


def _frames(f, ss, t):
    raw = subprocess.run([FF, '-v', 'error', '-ss', f'{max(0, ss):.3f}', '-i', f, '-t', f'{t:.3f}', '-vf', 'fps=20,scale=64:36',
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, 36, 64, 3)


def _is_card(fr):
    """Thẻ tiêu đề: nền xanh đậm phủ kín khung hình."""
    m = fr.reshape(-1, 3).mean(0)
    return m[2] > m[0] + 30 and m.mean() < 90


_WIN = {}


def window(name):
    """Dò trong video thật thẻ tiêu đề đầu và thẻ "HẾT PHẦN" cuối (đồng hồ video lệch vài trăm ms so với mốc phụ đề).
    Trả về (đầu, cuối, hàm đổi mốc phụ đề -> thời gian trong video đã cắt), đơn vị ms."""
    if name in _WIN:
        return _WIN[name]
    cues = json.load(open(f'{D}/{name}.cues.json', encoding='utf-8'))
    f = f'{D}/raw/{name}.webm'
    c0, c1 = cues[0]['start'] / 1000, cues[-1]['start'] / 1000
    a = _frames(f, 0, c0 + 3)
    v0 = next(i for i, x in enumerate(a) if _is_card(x)) / 20
    s1 = c1 - 3
    on = [i for i, x in enumerate(_frames(f, s1, (cues[-1]['end'] - cues[-1]['start']) / 1000 + 6)) if _is_card(x)]
    v1, v1_end = s1 + on[0] / 20, s1 + on[-1] / 20
    k = (v1 - v0) / (c1 - c0)
    start, end = v0 * 1000, (v1_end + 0.05) * 1000
    to_video = lambda t: (v0 + (t / 1000 - c0) * k) * 1000 - start
    _WIN[name] = (start, end, to_video)
    return _WIN[name]


def shifted(name):
    start, end, tv = window(name)
    L = end - start
    cues = json.load(open(f'{D}/{name}.cues.json', encoding='utf-8'))
    out = [{'start': max(0, tv(c['start'])), 'end': min(L, tv(c['end'])), 'text': c['text']} for c in cues]
    out[-1]['end'] = L
    return out


if '--skip-video' not in sys.argv:
    for name, _ in PARTS:
        start, end, _ = window(name)
        run(FF, '-y', '-i', f'{D}/raw/{name}.webm', '-ss', f'{start/1000:.3f}', '-t', f'{(end-start)/1000:.3f}',
            '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
            '-pix_fmt', 'yuv420p', '-r', '30', '-an', '-movflags', '+faststart', f'{D}/{name}.mp4')
    with open(f'{D}/raw/list.txt', 'w', encoding='utf-8') as f:
        for name, _ in PARTS:
            f.write(f"file '{D}/{name}.mp4'\n")
    run(FF, '-y', '-f', 'concat', '-safe', '0', '-i', f'{D}/raw/list.txt', '-c', 'copy', '-movflags', '+faststart',
        f'{D}/VideoDemo_EduViet.mp4')

# Phụ đề gộp (lệch theo độ dài thực của từng phần)
allcues, off = [], 0.0
info = []
for name, title in PARTS:
    cues = shifted(name)
    L = dur(f'{D}/{name}.mp4') * 1000
    with open(f'{D}/{name}.srt', 'w', encoding='utf-8') as f:
        f.write('\n'.join(f"{i}\n{ts(c['start'])} --> {ts(min(c['end'], L))}\n{c['text']}\n" for i, c in enumerate(cues, 1)))
    info.append((name, title, cues, L, off))
    allcues += [{'start': c['start'] + off, 'end': min(c['end'], L) + off, 'text': c['text']} for c in cues]
    off += L
with open(f'{D}/VideoDemo_EduViet.srt', 'w', encoding='utf-8') as f:
    f.write('\n'.join(f"{i}\n{ts(c['start'])} --> {ts(c['end'])}\n{c['text']}\n" for i, c in enumerate(allcues, 1)))

# Lời đọc dạng văn bản
with open(f'{D}/LoiThuyetMinh_VideoDemo.txt', 'w', encoding='utf-8') as f:
    for name, title, cues, L, o in info:
        f.write(f'===== {title} ({name}.mp4, dài {mmss(L)}) =====\n')
        for i, c in enumerate(cues, 1):
            f.write(f"[{i:02d}] {mmss(c['start'])} – {mmss(c['end'])} (tổng video {mmss(c['start']+o)})\n{c['text']}\n\n")

# Lời đọc dạng Word
doc = docx.Document()
st = doc.styles['Normal']; st.font.name = 'Times New Roman'; st.font.size = Pt(13)
for s in doc.sections:
    s.left_margin = s.right_margin = Cm(2); s.top_margin = s.bottom_margin = Cm(2)
doc.add_heading('LỜI THUYẾT MINH VIDEO DEMO EDUVIET', 0)
doc.add_paragraph(
    'Video hướng dẫn sử dụng website EduViet theo ba vai trò: học viên, giảng viên, quản trị viên. '
    f'Tổng thời lượng {mmss(off)}. Mỗi dòng dưới đây tương ứng một đoạn phụ đề trong video; cột Thời điểm cho biết '
    'đoạn đó bắt đầu và kết thúc lúc nào. Cách thu âm gợi ý: thu riêng từng phần (mỗi phần một tệp), đọc lần lượt '
    'các dòng, ngừng khoảng một giây giữa hai dòng. Nếu đọc nhanh hơn mốc thời gian thì cứ để khoảng lặng; khi ghép, '
    'từng câu sẽ được đặt đúng vào mốc của nó.')
for name, title, cues, L, o in info:
    doc.add_heading(f'{title}  ·  tệp {name}.mp4  ·  dài {mmss(L)}', 1)
    t = doc.add_table(rows=1, cols=3)
    t.style = 'Light Grid Accent 1'
    for c, w in zip(t.rows[0].cells, ('STT', 'Thời điểm', 'Lời đọc')):
        c.text = w
    for i, c in enumerate(cues, 1):
        row = t.add_row().cells
        row[0].text = f'{i:02d}'
        row[1].text = f"{mmss(c['start'])} – {mmss(c['end'])}\n({(c['end']-c['start'])/1000:.0f} giây)"
        row[2].text = c['text']
    for r in t.rows:
        for c, w in zip(r.cells, (Cm(1.3), Cm(3.0), Cm(12.7))):
            c.width = w
doc.save(f'{D}/LoiThuyetMinh_VideoDemo.docx')
print('Tổng', mmss(off), '|', ', '.join(f'{n}: {mmss(L)} ({len(c)} câu)' for n, _, c, L, _ in info))
