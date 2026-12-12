"""Render all audio clips with Kokoro TTS (Apache-2.0, runs locally, no API key).
usage: python tts.py <model_dir> <shard> <shards>"""
import json, os, re, sys, time
import numpy as np, lameenc
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.join(HERE, '..', 'www')
model_dir, shard, shards = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
all_jobs = json.load(open(os.path.join(HERE, 'tts_jobs.json'), encoding='utf-8'))
# one job per output file, so two shards never write the same file
seen = set(); uniq = []
for j in all_jobs:
    key = (j['level'], j['file'])
    if key not in seen: seen.add(key); uniq.append(j)
jobs = uniq[shard::shards]
k = Kokoro(os.path.join(model_dir, 'kokoro-v1.0.onnx'), os.path.join(model_dir, 'voices-v1.0.bin'))

# blended voices (a distinct, clear voice for a second girl character)
MIX = {'mix_lily_isabella': 0.6 * k.get_voice_style('bf_lily') + 0.4 * k.get_voice_style('bf_isabella')}

def trim(a, sr, thr=0.008):
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx) == 0: return a
    s = max(0, idx[0] - int(0.04 * sr)); e = min(len(a), idx[-1] + int(0.12 * sr))
    return a[s:e]

def mp3(a, sr):
    enc = lameenc.Encoder(); enc.set_bit_rate(48); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
    pcm = (np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()
    return enc.encode(pcm) + enc.flush()

t0 = time.time(); done = 0
for j in jobs:
    out = os.path.join(WWW, 'audio', j['level'], j['file'])
    if os.path.exists(out): continue
    os.makedirs(os.path.dirname(out), exist_ok=True)
    words = len(j['say'].split())
    speed = 0.85 if words <= 2 else 0.92
    say = j['say'].strip(); lang = j['lang']
    if lang == 'en-gb' and re.search(r'\b(CD|DVD|PE)\b', say):
        # the British letter rules misread these abbreviations ("CD" -> "say day"); the US rules spell them correctly
        lang = 'en-us'
        say = {'DVD player': 'D V D player', 'PE kit': 'P E kit'}.get(say, say)
    elif say.endswith('.') and not say.endswith('...'):
        # a final '...' instead of '.' stops some voices adding a short vowel after the last consonant ("fish" -> "fishy")
        say = say[:-1] + '...'
    voice = MIX.get(j['voice'], j['voice'])
    try:
        a, sr = k.create(say, voice=voice, speed=speed, lang=lang)
        a = trim(a, sr)
        pad = np.zeros(int(0.05 * sr), dtype=a.dtype)
        with open(out + '.tmp', 'wb') as fh: fh.write(mp3(np.concatenate([pad, a, pad]), sr))
        os.replace(out + '.tmp', out)
    except Exception as e:
        print('FAIL', ascii(j['say']), ascii(str(e))[:300], flush=True)
    done += 1
    if done % 200 == 0: print(shard, done, len(jobs), round(time.time() - t0), flush=True)
print('shard', shard, 'finished', done, round(time.time() - t0), flush=True)
