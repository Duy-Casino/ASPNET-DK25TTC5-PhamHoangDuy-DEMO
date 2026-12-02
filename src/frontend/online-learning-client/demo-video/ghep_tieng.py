"""Ghép lời thuyết minh thu âm vào video demo, đồng bộ từng câu với phụ đề.

Chạy sau xuat_video.py, khi đã có ghi âm trong thesis/abs/video-demo/ghi am/ (mỗi phần một tệp, tên bắt đầu bằng "Phần 1", "Phần 2", "Phần 3").
    python demo-video/ghep_tieng.py

Cách làm:
1. Nhận dạng giọng nói (faster-whisper, mô hình large-v3-turbo có sẵn trong bộ nhớ đệm) lấy mốc thời gian từng từ.
2. Khớp lời đọc với từng dòng phụ đề (so khớp chuỗi từ đã bỏ dấu), cắt ra đoạn âm thanh của từng câu.
3. Mỗi dòng phụ đề là một "khung" video. Câu đọc bắt đầu ngay khi phụ đề hiện; câu dài hơn khung thì giữ khung hình cuối
   (phụ đề vẫn hiện) cho tới khi đọc xong, nên hình, tiếng và chữ luôn cùng thời điểm.
4. Xuất ban-co-tieng/<phần>.mp4, bản ghép đủ 3 phần và phụ đề .srt theo mốc mới.
"""
import difflib, glob, json, os, re, shutil, subprocess, sys, unicodedata
from pathlib import Path
import numpy as np

D = Path(__file__).resolve().parents[4] / 'thesis' / 'abs' / 'video-demo'
OUT = D / 'ban-co-tieng'
REC = D / 'ghi am'
FF = shutil.which('ffmpeg') or 'ffmpeg'
FPS, SR = 30, 48000
LEAD, TAIL = 0.25, 0.45          # khoảng lặng trước và sau mỗi câu trong khung
PARTS = ['1-hoc-vien', '2-giang-vien', '3-quan-tri']
PAUSE_MAX, PAUSE_KEEP = 0.7, 0.45   # khoảng ngắt dài hơn 0,7 s trong lúc đọc rút còn 0,45 s

# Chỗ vấp, lặp từ trong ghi âm (giây trong tệp gốc): đoạn [đầu, cuối) bị cắt bỏ.
# Tìm bằng cách so lời đọc nhận dạng được với phụ đề; thu âm lại thì phải rà lại danh sách này.
CUTS = {
    '1-hoc-vien': [
        (163.17, 164.37, 'câu 22: "Đếm giờ, | đến giờ" bỏ "Đếm giờ,"'),
        (178.29, 178.51, 'câu 24: "chuyển lớp sang lớp" bỏ chữ "lớp" thứ nhất'),
    ],
    '2-giang-vien': [
        (112.59, 112.75, 'câu 15: "và học số học viên" bỏ "học"'),
        (137.01, 138.99, 'câu 17: "giảng viên đánh dấu tay cho, hoặc là | giảng viên đánh dấu tay cho người học" bỏ lần đọc hỏng'),
    ],
    '3-quan-tri': [
        (41.71, 42.31, 'câu 6: "kèm theo lý do cần, | khi cần" bỏ "cần,"'),
        (54.67, 54.81, 'câu 8: "Nhập câu hỏi trả lời" bỏ "hỏi"'),
        (73.59, 74.83, 'câu 11: "Báo cáo thống kê, | bước 5, báo cáo thống kê" bỏ lần đọc trước'),
        (86.84, 87.26, 'câu 12: "xử... | xử lý" bỏ lần đọc hỏng'),
    ],
}


def norm_tokens(text):
    t = unicodedata.normalize('NFD', text.lower().replace('đ', 'd'))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.findall(r'[a-z0-9]+', t)


def read_srt(p):
    blocks = Path(p).read_text(encoding='utf-8').strip().split('\n\n')
    def sec(s):
        h, m, rest = s.split(':'); s2, ms = rest.split(',')
        return int(h) * 3600 + int(m) * 60 + int(s2) + int(ms) / 1000
    cues = []
    for b in blocks:
        lines = b.strip().split('\n')
        a, z = lines[1].split(' --> ')
        cues.append({'start': sec(a), 'end': sec(z), 'text': ' '.join(lines[2:])})
    return cues


def ts(t):
    ms = int(round(t * 1000))
    return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}'


def decode(path, sr):
    raw = subprocess.run([FF, '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def transcribe(files):
    cache = OUT / 'nhan-dang.json'
    if cache.exists():
        data = json.loads(cache.read_text(encoding='utf-8'))
        if all(f.name in data for f in files):
            return data
    from faster_whisper import WhisperModel
    m = WhisperModel('mobiuslabsgmbh/faster-whisper-large-v3-turbo', device='cpu', compute_type='int8', local_files_only=True)
    data = {}
    for f in files:
        segs, _ = m.transcribe(decode(f, 16000), language='vi', word_timestamps=True, vad_filter=True)
        data[f.name] = [(w.start, w.end, w.word) for s in segs for w in s.words]
        print('  nhận dạng', f.name, len(data[f.name]), 'từ', flush=True)
    cache.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    return data


def align(cues, words):
    """Trả về [(đầu, cuối)] giây trong tệp ghi âm cho từng dòng phụ đề."""
    script, owner = [], []
    for i, c in enumerate(cues):
        for t in norm_tokens(c['text']):
            script.append(t); owner.append(i)
    rec, rec_idx = [], []
    for j, (_, _, w) in enumerate(words):
        for t in norm_tokens(w):
            rec.append(t); rec_idx.append(j)
    sm = difflib.SequenceMatcher(None, script, rec, autojunk=False)
    cue_of_word = [None] * len(words)
    for a, b, n in sm.get_matching_blocks():
        for k in range(n):
            cue_of_word[rec_idx[b + k]] = owner[a + k]
    # khớp lệch thứ tự (hiếm) coi như không khớp
    last = 0
    for j in range(len(words)):
        if cue_of_word[j] is not None:
            if cue_of_word[j] < last: cue_of_word[j] = None
            else: last = cue_of_word[j]
    hit = [j for j in range(len(words)) if cue_of_word[j] is not None]
    # từ không khớp (nhận dạng sai) nằm giữa hai câu: chia tại khoảng nghỉ dài nhất
    for x, y in zip(hit, hit[1:]):
        if y - x < 2: continue
        a, b = cue_of_word[x], cue_of_word[y]
        if a == b:
            for j in range(x + 1, y): cue_of_word[j] = a
            continue
        gaps = [words[j + 1][0] - words[j][1] for j in range(x, y)]
        cut = x + 1 + int(np.argmax(gaps))      # từ đầu tiên thuộc câu sau
        for j in range(x + 1, y): cue_of_word[j] = a if j < cut else b
    # trước từ khớp đầu tiên: thuộc câu đầu; sau từ khớp cuối cùng: thường là tiếng ồn bị nhận nhầm, bỏ qua
    for j in range(hit[0]): cue_of_word[j] = cue_of_word[hit[0]]
    spans = [None] * len(cues)
    for j, (s, e, _) in enumerate(words):
        i = cue_of_word[j]
        if i is None: continue
        spans[i] = (s, e) if spans[i] is None else (spans[i][0], e)
    for i, sp in enumerate(spans):
        if sp is None:
            print(f'    ! câu {i+1} không tìm thấy trong ghi âm: {cues[i]["text"][:60]}')
    return spans


def edit_audio(audio, words, cuts):
    """Cắt chỗ vấp, lặp từ (theo CUTS) và rút ngắn khoảng ngắt dài; dời mốc thời gian của từ cho khớp."""
    win = int(0.01 * SR)
    env = np.sqrt(np.convolve(audio ** 2, np.ones(win) / win, 'same'))
    def snap(t):   # dời ranh giới về điểm im nhất trong ±60 ms để không cắt giữa âm tiết
        a, z = int((t - 0.06) * SR), int((t + 0.06) * SR)
        return (a + int(np.argmin(env[a:z]))) / SR
    spans = [(snap(a), snap(z)) for a, z, _ in cuts]
    # khoảng lặng dài hơn PAUSE_MAX rút còn PAUSE_KEEP
    quiet = env < 0.08 * np.percentile(env, 95)
    k, n = 0, len(quiet)
    while k < n:
        if quiet[k]:
            j = k
            while j < n and quiet[j]: j += 1
            if (j - k) / SR > PAUSE_MAX and k > 0 and j < n:
                spans.append((k / SR + PAUSE_KEEP / 2, j / SR - PAUSE_KEEP / 2))
            k = j
        else:
            k += 1
    spans = sorted(s for s in spans if s[1] > s[0])
    fade = int(0.015 * SR)
    out, pos = [], 0
    for a, z in spans:
        out.append(audio[pos:int(a * SR)]); pos = int(z * SR)
    out.append(audio[pos:])
    res = out[0]
    for seg in out[1:]:   # nối có trộn 15 ms để không nghe tiếng "tách"
        if len(res) > fade and len(seg) > fade:
            r = np.linspace(0, 1, fade, dtype=np.float32)
            res = np.concatenate([res[:-fade], res[-fade:] * (1 - r) + seg[:fade] * r, seg[fade:]])
        else:
            res = np.concatenate([res, seg])
    def remap(t):
        sh = 0.0
        for a, z in spans:
            if t >= z: sh += z - a
            elif t > a: return None
        return t - sh
    new_words = []
    for s, e, w in words:   # giữ từ nếu điểm giữa của từ không nằm trong đoạn cắt
        m = remap((s + e) / 2)
        if m is not None:
            new_words.append((m - (e - s) / 2, m + (e - s) / 2, w))
    removed = sum(z - a for a, z in spans)
    return res, new_words, removed


def build(part, rec_file, words):
    cues = read_srt(D / f'{part}.srt')
    audio, words, removed = edit_audio(decode(rec_file, SR), words, CUTS.get(part, []))
    print(f'  {part}: bỏ {len(CUTS.get(part, []))} chỗ vấp/lặp, tổng cắt {removed:.1f}s (gồm rút ngắn khoảng ngắt dài)')
    spans = align(cues, words)
    vlen = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                                          str(D / f'{part}.mp4')]).decode())
    # cắt từng câu, ranh giới là điểm giữa khoảng lặng giữa hai câu
    clips = []
    for i, sp in enumerate(spans):
        if sp is None:
            clips.append(np.zeros(0, np.float32)); continue
        prev_end = next((spans[k][1] for k in range(i - 1, -1, -1) if spans[k]), 0)
        next_start = next((spans[k][0] for k in range(i + 1, len(spans)) if spans[k]), len(audio) / SR)
        a = max(sp[0] - 0.12, (prev_end + sp[0]) / 2)
        z = min(sp[1] + 0.25, (sp[1] + next_start) / 2)
        c = audio[int(a * SR):int(z * SR)].copy()
        f = min(len(c) // 4, int(0.012 * SR))
        if f:
            c[:f] *= np.linspace(0, 1, f); c[-f:] *= np.linspace(1, 0, f)
        clips.append(c)
    # khung video và độ dài mới (làm tròn theo khung hình)
    starts = [c['start'] for c in cues] + [vlen]
    segs, new_t, out_cues, pieces = [], 0.0, [], []
    for i, c in enumerate(cues):
        f0, f1 = round(starts[i] * FPS), round(starts[i + 1] * FPS)
        slot = (f1 - f0) / FPS
        need = LEAD + len(clips[i]) / SR + TAIL
        extra = max(0, round((need - slot) * FPS)) / FPS
        segs.append((f0 / FPS, f1 / FPS, extra))
        pieces.append((new_t, clips[i]))
        out_cues.append((new_t, new_t + slot + extra, c['text']))
        new_t += slot + extra
    total = new_t
    track = np.zeros(int(total * SR) + SR, np.float32)
    for t0, c in pieces:
        k = int((t0 + LEAD) * SR); track[k:k + len(c)] += c
    wav = OUT / f'{part}.wav'
    with open(wav, 'wb') as fh:
        import wave
        w = wave.open(fh, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(track[:int(total * SR)], -1, 1) * 32767).astype('<i2').tobytes()); w.close()
    # video: cắt từng khung, kéo dài bằng khung hình cuối khi câu đọc dài hơn
    n = len(segs)
    fc = [f'[0:v]split={n}' + ''.join(f'[s{i}]' for i in range(n))]
    for i, (a, z, ex) in enumerate(segs):
        pad = f',tpad=stop_mode=clone:stop_duration={ex:.4f}' if ex > 0 else ''
        fc.append(f'[s{i}]trim=start={a:.4f}:end={z:.4f},setpts=PTS-STARTPTS{pad}[v{i}]')
    fc.append(''.join(f'[v{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0[v]')
    fc.append('[1:a]highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,pan=stereo|c0=c0|c1=c0[a]')
    graph = OUT / f'{part}.filter.txt'
    graph.write_text(';\n'.join(fc), encoding='utf-8')
    subprocess.run([FF, '-y', '-v', 'error', '-i', str(D / f'{part}.mp4'), '-i', str(wav), '-/filter_complex', str(graph),
                    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p',
                    '-r', str(FPS), '-c:a', 'aac', '-b:a', '192k', '-t', f'{total:.3f}', '-movflags', '+faststart',
                    str(OUT / f'{part}.mp4')], check=True)
    graph.unlink(); wav.unlink()
    (OUT / f'{part}.srt').write_text('\n'.join(f'{i}\n{ts(a)} --> {ts(z)}\n{t}\n' for i, (a, z, t) in enumerate(out_cues, 1)),
                                     encoding='utf-8')
    stretched = sum(1 for s in segs if s[2] > 0)
    print(f'  {part}: {vlen:.1f}s -> {total:.1f}s, {stretched} khung kéo dài cho đủ câu đọc')
    return out_cues, total


def main():
    OUT.mkdir(exist_ok=True)
    files = sorted(REC.glob('*.m4a')) + sorted(REC.glob('*.mp3')) + sorted(REC.glob('*.wav'))
    byp = {p: next(f for f in files if unicodedata.normalize('NFC', f.stem).startswith(f'Phần {k}')) for k, p in enumerate(PARTS, 1)}
    words = transcribe(list(byp.values()))
    allc, off = [], 0.0
    for p in PARTS:
        cues, total = build(p, byp[p], words[byp[p].name])
        allc += [(a + off, z + off, t) for a, z, t in cues]
        off += total
    lst = OUT / 'list.txt'
    lst.write_text(''.join(f"file '{(OUT / f'{p}.mp4').as_posix()}'\n" for p in PARTS), encoding='utf-8')
    subprocess.run([FF, '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', '-movflags', '+faststart',
                    str(OUT / 'VideoDemo_EduViet_ThuyetMinh.mp4')], check=True)
    lst.unlink()
    (OUT / 'VideoDemo_EduViet_ThuyetMinh.srt').write_text(
        '\n'.join(f'{i}\n{ts(a)} --> {ts(z)}\n{t}\n' for i, (a, z, t) in enumerate(allc, 1)), encoding='utf-8')
    print(f'Tổng {int(off//60)}:{int(off%60):02d}')


if __name__ == '__main__':
    main()
