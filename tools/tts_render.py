"""Record the German text with Qwen3-TTS so Read aloud has a natural voice.

Runs in its own Python 3.12 env with CUDA torch, qwen-tts and faster-whisper (see README). Three steps:

    python tools/tts_render.py render     synthesize every missing chunk to data/build/audio/chunks/*.wav
    python tools/tts_render.py check      transcribe the chunks with Whisper; drop any that don't match the text
    python tools/tts_render.py assemble   join each section into data/audio/<book>/<section>.m4a, with timings

render and check can be run again and again: they skip work that is already done.
Set SECTIONS=l1,l2 to work on only those sections.
"""
import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys
import time
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
BOOK_ID = 'rilke-briefe'
WORK = ROOT / 'data' / 'build' / 'audio'
CHUNKS = WORK / 'chunks'
VOICE = WORK / 'voice.wav'  # made once with Qwen3-TTS VoiceDesign (see voice.json)
OUT = ROOT / 'data' / 'audio' / BOOK_ID
SR = 24000
MAX_CHARS = 180
ONLY = set(filter(None, os.environ.get('SECTIONS', '').split(',')))

# How numbers, dates, abbreviations and a few words the voice gets wrong should be read out.
SPOKEN = {
    'intro.001': ('1902', 'neunzehnhundertzwei'),
    'intro.017': ('1908', 'neunzehnhundertacht'),
    'intro.021': ('1929', 'neunzehnhundertneunundzwanzig'),
    'l1.001': ('am 17. Februar 1903', 'am siebzehnten Februar neunzehnhundertdrei'),
    'l2.001': ('am 5. April 1903', 'am fünften April neunzehnhundertdrei'),
    'l2.002': ('vom 24. Februar', 'vom vierundzwanzigsten Februar'),
    'l2.017': ('v. J. P. Jacobsen', 'von Jot Peh Jacobsen'),
    'l3.001': ('am 23. April 1903', 'am dreiundzwanzigsten April neunzehnhundertdrei'),
    'l3.010': ('5 oder 6 Mark', 'fünf oder sechs Mark'),
    'l3.040': ('12 oder 13', 'zwölf oder dreizehn'),
    'l4.001': ('z. Z. Worpswede bei Bremen, am 16. Juli 1903', 'zurzeit Worpswede bei Bremen, am sechzehnten Juli neunzehnhundertdrei'),
    'l5.001': ('am 29. Oktober 1903', 'am neunundzwanzigsten Oktober neunzehnhundertdrei'),
    'l5.003': ('vom 29. August', 'vom neunundzwanzigsten August'),
    'l6.001': ('am 23. Dezember 1903', 'am dreiundzwanzigsten Dezember neunzehnhundertdrei'),
    'l7.001': ('am 14. Mai 1904', 'am vierzehnten Mai neunzehnhundertvier'),
    'l7.028': ('d. h.', 'das heißt'),
    'l7.029': ('d. h.', 'das heißt'),
    # the model drops a phrase said twice in a row, so cut the clip between the two
    'l7.020': ('Welt zu werden, Welt zu werden für sich', 'Welt zu werden; Welt zu werden für sich'),
    'l8.001': ('am 12. August 1904', 'am zwölften August neunzehnhundertvier'),
    'l9.001': ('am 4. November 1904', 'am vierten November neunzehnhundertvier'),
    'l10.001': ('1908', 'neunzehnhundertacht'),
    'l10.013': ('R. M. Rilke', 'Er Em Rilke'),
    'l10.008': ('was not tut', 'was Not tut'),  # lower case, the voice reads it as English "not"
    'l5.011': ('alten Altan', 'alten Altahn'),  # otherwise it says Altar
}


def sentences():
    book = json.loads((ROOT / 'data' / 'books' / f'{BOOK_ID}.json').read_text(encoding='utf-8'))
    for sec in book['sections']:
        for bi, b in enumerate(sec['blocks']):
            for s in b['sentences']:
                yield sec['id'], bi, b['type'], s['id'], spoken(s['id'], s['de'])


def spoken(sid, de):
    if sid in SPOKEN:
        old, new = SPOKEN[sid]
        assert old in de, (sid, old)
        de = de.replace(old, new)
    assert not re.search(r'\d', de), (sid, de)
    return de


def split(text):
    """Cut a long sentence at its clause breaks so each piece stays short enough to read well."""
    if len(text) <= MAX_CHARS:
        return [text]
    for pat in (r'(?<=;) ', r'(?<=:) ', r' (?=[–—])', r'(?<=[–—]) ', r'(?<=,) '):
        # never inside brackets, so "(… bleiben –)," stays in one piece
        cuts = [m.start() for m in re.finditer(pat, text) if text[:m.start()].count('(') == text[:m.start()].count(')')]
        if cuts:
            mid = min(cuts, key=lambda c: abs(c - len(text) / 2))
            left, right = text[:mid].strip(), text[mid:].strip()
            if min(len(left), len(right)) >= 25:
                return split(left) + split(right)
    return [text]


def chunks():
    for sec, bi, btype, sid, text in sentences():
        if ONLY and sec not in ONLY:
            continue
        for k, piece in enumerate(split(text)):
            # the name carries a hash of the text, so editing SPOKEN or the split gives a new file to render
            tag = hashlib.sha1(piece.encode('utf-8')).hexdigest()[:8]
            yield {'sec': sec, 'block': bi, 'type': btype, 'sid': sid, 'k': k, 'text': piece,
                   'file': CHUNKS / f'{sid}-{k}-{tag}.wav'}


def render(batch):
    import numpy as np
    import soundfile as sf
    import torch
    from qwen_tts import Qwen3TTSModel

    CHUNKS.mkdir(parents=True, exist_ok=True)
    todo = [c for c in chunks() if not c['file'].exists()]
    todo.sort(key=lambda c: len(c['text']))  # similar lengths per batch, so no one waits on a long one
    print(f'{len(todo)} chunks to render', flush=True)
    if not todo:
        return
    model = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cuda:0',
                                          dtype=torch.bfloat16, attn_implementation='sdpa')
    voice = json.loads((WORK / 'voice.json').read_text(encoding='utf-8'))
    prompt = model.create_voice_clone_prompt(ref_audio=str(VOICE), ref_text=voice['text'])
    done, audio_s, t_start = 0, 0.0, time.time()
    for i in range(0, len(todo), batch):
        group = todo[i:i + batch]
        longest = max(len(c['text']) for c in group)
        # about 14 characters a second at 12 frames a second, with room to spare
        limit = int(longest / 14 * 12 * 1.8) + 60
        wavs, sr = model.generate_voice_clone(text=[c['text'] for c in group], language=['German'] * len(group),
                                              voice_clone_prompt=prompt, max_new_tokens=limit)
        assert sr == SR
        for c, w in zip(group, wavs):
            sf.write(c['file'], np.asarray(w, dtype=np.float32), sr)
            audio_s += len(w) / sr
        done += len(group)
        el = time.time() - t_start
        print(f'{done}/{len(todo)}  audio {audio_s / 60:.1f} min  elapsed {el / 60:.1f} min  '
              f'rtf {el / max(audio_s, 1):.2f}', flush=True)


def norm(s):
    s = unicodedata.normalize('NFKC', s).lower().replace('ß', 'ss')
    s = re.sub(r'[^\w ]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def cer(ref, hyp):
    a, b = norm(ref), norm(hyp)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1] / max(1, len(a))


def check(limit):
    import soundfile as sf
    import torch
    import torchaudio.functional as AF
    from faster_whisper import WhisperModel

    report_path = WORK / 'check.json'
    report = json.loads(report_path.read_text(encoding='utf-8')) if report_path.exists() else {}
    model = WhisperModel('large-v3', device='cuda', compute_type='int8_float16')
    dropped = []
    for c in chunks():
        name = c['file'].name
        if not c['file'].exists():
            continue
        mtime = c['file'].stat().st_mtime
        if name in report and report[name]['mtime'] == mtime:
            continue
        a, sr = sf.read(c['file'], dtype='float32')
        a16 = AF.resample(torch.from_numpy(a), sr, 16000).numpy()
        segs, _ = model.transcribe(a16, language='de', beam_size=5, condition_on_previous_text=False)
        hyp = ' '.join(s.text.strip() for s in segs)
        refs = [c['text']]
        if c['sid'] in SPOKEN:  # Whisper usually writes dates and numbers as digits
            old, new = SPOKEN[c['sid']]
            refs.append(c['text'].replace(new, old))
        score = min(cer(r, hyp) for r in refs)
        dur = len(trim(a)) / sr  # without the silence around the clip, which swamps short ones
        # Speech runs at roughly 10-20 characters a second; far outside that means a stall or a skip.
        rate = len(c['text']) / max(dur, 0.1)
        bad = score > limit or not 7 <= rate <= 24
        report[name] = {'mtime': mtime, 'cer': round(score, 3), 'rate': round(rate, 1), 'text': c['text'], 'heard': hyp,
                        'tries': report.get(name, {}).get('tries', 0) + (1 if bad else 0)}
        if bad and report[name]['tries'] < 4:
            dropped.append(name)
            c['file'].unlink()
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    worst = sorted(report.values(), key=lambda r: -r['cer'])[:12]
    print(f'checked {len(report)} chunks, dropped {len(dropped)} for re-rendering: {dropped}')
    for r in worst:
        print(f"  {r['cer']:.3f} {r['rate']:5.1f}/s  {r['text'][:70]!r} -> {r['heard'][:70]!r}")


def trim(a, thresh=0.01, pad=0.04):
    import numpy as np
    loud = np.flatnonzero(np.abs(a) > thresh)
    if not len(loud):
        return a
    lo, hi = max(0, loud[0] - int(pad * SR)), min(len(a), loud[-1] + int(pad * SR))
    return a[lo:hi]


def assemble():
    import numpy as np
    import soundfile as sf

    OUT.mkdir(parents=True, exist_ok=True)
    all_chunks = list(chunks())
    missing = [c['file'].name for c in all_chunks if not c['file'].exists()]
    if missing:
        raise SystemExit(f'{len(missing)} chunks missing, run render first: {missing[:5]}')
    timings_path = WORK / f'{BOOK_ID}.timings.json'
    timings = json.loads(timings_path.read_text(encoding='utf-8')) if timings_path.exists() else {}
    for sec in dict.fromkeys(c['sec'] for c in all_chunks):
        parts, t, spans, prev = [], 0.0, {}, None
        for c in (c for c in all_chunks if c['sec'] == sec):
            if prev:
                if c['sid'] == prev['sid']:
                    gap = 0.22
                elif c['block'] != prev['block']:
                    gap = 0.85
                elif c['type'] == 'verse':
                    gap = 0.3
                else:
                    gap = 0.45
                parts.append(np.zeros(int(gap * SR), dtype=np.float32))
                t += gap
            a, _ = sf.read(c['file'], dtype='float32')
            a = trim(a)
            start = t
            parts.append(a)
            t += len(a) / SR
            spans.setdefault(c['sid'], [round(start, 2), 0])[1] = round(t, 2)
            prev = c
        wav = WORK / f'{sec}.wav'
        sf.write(wav, np.concatenate(parts + [np.zeros(int(0.5 * SR), dtype=np.float32)]), SR)
        m4a = OUT / f'{sec}.m4a'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11',
                        '-ar', str(SR), '-ac', '1', '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', str(m4a)],
                       check=True)
        wav.unlink()
        timings[sec] = {'src': f'data/audio/{BOOK_ID}/{sec}.m4a', 'dur': round(t, 2), 'spans': spans}
        print(f'{sec}: {t / 60:.1f} min, {m4a.stat().st_size // 1024} KB')
    timings_path.write_text(json.dumps(timings, indent=1), encoding='utf-8')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'render':
        render(int(sys.argv[2]) if len(sys.argv) > 2 else 4)
    elif cmd == 'check':
        check(float(sys.argv[2]) if len(sys.argv) > 2 else 0.12)
    elif cmd == 'assemble':
        assemble()
    else:
        raise SystemExit(__doc__)
