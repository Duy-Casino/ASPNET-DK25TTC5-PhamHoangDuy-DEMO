"""Xử lý ghi âm lời trình bày và chèn vào bộ slide.

Đầu vào: thesis/pdf/ghi am/*.m4a (mỗi slide một tệp). Tệp được ghép vào slide theo NỘI DUNG đọc
(so với ghi chú của slide), không theo tên tệp, vì vài tệp bị đặt tên tráo cặp.
Đầu ra:
    thesis/abs/thuyet-minh-slide/slide-NN.m4a   âm thanh đã cắt vấp, lặp từ, khoảng lặng thừa, chuẩn hóa âm lượng
    thesis/abs/ThuyetTrinh_PhamHoangDuy_170125375_CoTieng.pptx   (bước chèn chạy bằng chen_tieng_slide.ps1)

Chạy:  python thesis/abs/ghep_tieng_slide.py
"""
import difflib, json, re, subprocess, sys, wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src/frontend/online-learning-client/demo-video'))
import ghep_tieng as g   # dùng chung: nhận dạng, chuẩn hóa chữ, cắt và nối âm thanh

REC = ROOT / 'thesis/pdf/ghi am'
OUT = ROOT / 'thesis/abs/thuyet-minh-slide'
DECK = ROOT / 'thesis/abs/ThuyetTrinh_PhamHoangDuy_170125375.pptx'
SR = g.SR
HEAD, TAIL = 0.15, 0.35   # giữ lại trước lời đầu và sau lời cuối (giây)

# Chỗ vấp, lặp từ (giây trong tệp ghi âm gốc của slide đó): đoạn [đầu, cuối) bị cắt bỏ.
CUTS = {
    2: [(26.22, 27.16, '"kết quả kiểm tra, | kiểm thử" bỏ "kiểm tra,"')],
    3: [(27.74, 28.98, '"trước khi sản xuất, | trước khi xuất bản" bỏ lần đọc nhầm')],
    9: [(13.62, 15.60, '"giá luôn được tính tại máy chủ, tính ở lại, | lại ở máy chủ" bỏ đoạn vấp')],
    11: [(8.26, 11.28, '"Để có thể đổi thành mã giảm giá hoặc trừ, | Điểm có thể đổi..." bỏ lần đọc đầu'),
         (24.82, 25.26, '"nếu đơn bị đơn hủy" bỏ chữ "đơn" thứ hai')],
    14: [(11.00, 12.98, '"thuyết trình hoặc dịch thống, học, | hệ thống vẫn" bỏ đoạn vấp')],
    15: [(38.14, 38.72, '"và có số, | có sổ thu nhập" bỏ lần đọc nhầm')],
}


def notes_of_slides():
    from pptx import Presentation
    return [s.notes_slide.notes_text_frame.text if s.has_notes_slide else '' for s in Presentation(str(DECK)).slides]


def transcribe(files):
    cache = OUT / 'nhan-dang.json'
    data = json.loads(cache.read_text(encoding='utf-8')) if cache.exists() else {}
    todo = [f for f in files if f.name not in data]
    if todo:
        from faster_whisper import WhisperModel
        m = WhisperModel('mobiuslabsgmbh/faster-whisper-large-v3-turbo', device='cpu', compute_type='int8', local_files_only=True)
        for f in todo:
            segs, _ = m.transcribe(g.decode(f, 16000), language='vi', word_timestamps=True, vad_filter=True)
            data[f.name] = [(w.start, w.end, w.word) for s in segs for w in s.words]
            print('  nhận dạng', f.name, flush=True)
        cache.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    return data


def matched_range(words, script):
    """Thời điểm lời đầu và lời cuối KHỚP với ghi chú slide (bỏ tiếng ồn bị nhận nhầm ở hai đầu)."""
    rec, idx = [], []
    for j, (_, _, w) in enumerate(words):
        for t in g.norm_tokens(w): rec.append(t); idx.append(j)
    sm = difflib.SequenceMatcher(None, g.norm_tokens(script), rec, autojunk=False)
    hit = [idx[b + k] for a, b, n in sm.get_matching_blocks() for k in range(n)]
    return words[hit[0]][0], words[hit[-1]][1], sm.ratio()


def main():
    OUT.mkdir(exist_ok=True)
    notes = notes_of_slides()
    files = sorted(REC.glob('*.m4a'))
    words = transcribe(files)
    # ghép tệp với slide theo nội dung
    score = {f: [difflib.SequenceMatcher(None, g.norm_tokens(n), [t for *_, w in words[f.name] for t in g.norm_tokens(w)],
                                          autojunk=False).ratio() for n in notes] for f in files}
    slide_of = {f: max(range(len(notes)), key=lambda i: score[f][i]) + 1 for f in files}
    assert sorted(slide_of.values()) == list(range(1, len(notes) + 1)), 'Không ghép được mỗi slide đúng một tệp'
    report = []
    for f, k in sorted(slide_of.items(), key=lambda x: x[1]):
        named = int(re.search(r'\d+', f.stem).group())
        audio, w2, removed = g.edit_audio(g.decode(f, SR), words[f.name], CUTS.get(k, []))
        a, z, ratio = matched_range(w2, notes[k - 1])
        a, z = max(0, a - HEAD), min(len(audio) / SR, z + TAIL)
        audio = audio[int(a * SR):int(z * SR)].copy()
        fade = int(0.02 * SR); audio[:fade] *= np.linspace(0, 1, fade); audio[-fade:] *= np.linspace(1, 0, fade)
        tmp = OUT / f'slide-{k:02d}.wav'
        with wave.open(str(tmp), 'wb') as wv:
            wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR)
            wv.writeframes((np.clip(audio, -1, 1) * 32767).astype('<i2').tobytes())
        dst = OUT / f'slide-{k:02d}.m4a'
        subprocess.run([g.FF, '-y', '-v', 'error', '-i', str(tmp), '-af',
                        'highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000',
                        '-c:a', 'aac', '-b:a', '160k', str(dst)], check=True)
        tmp.unlink()
        dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(dst)]))
        report.append({'slide': k, 'tep_goc': f.name, 'ten_tep_khac_slide': named != k, 'giay': round(dur, 2),
                       'cat_vap': [c[2] for c in CUTS.get(k, [])], 'bo_giay': round(removed + (len(g.decode(f, SR)) / SR - removed - (z - a)), 1),
                       'khop': round(ratio, 2)})
        print(f'  slide {k:2}: {dur:5.1f}s  (từ "{f.name}", khớp {ratio:.2f}, cắt {len(CUTS.get(k, []))} chỗ vấp)')
    (OUT / 'danh-sach.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    print('Tổng', round(sum(r['giay'] for r in report)), 'giây')


if __name__ == '__main__':
    main()
