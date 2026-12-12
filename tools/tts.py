"""Render all audio clips with Kokoro TTS (Apache-2.0, runs locally, no API key).
usage: python tts.py <model_dir> <shard> <shards>"""
import json, os, sys, time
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
    try:
        a, sr = k.create(j['say'], voice=j['voice'], speed=speed, lang=j['lang'])
        a = trim(a, sr)
        pad = np.zeros(int(0.05 * sr), dtype=a.dtype)
        with open(out + '.tmp', 'wb') as fh: fh.write(mp3(np.concatenate([pad, a, pad]), sr))
        os.replace(out + '.tmp', out)
    except Exception as e:
        print('FAIL', ascii(j['say']), ascii(str(e))[:300], flush=True)
    done += 1
    if done % 200 == 0: print(shard, done, len(jobs), round(time.time() - t0), flush=True)
print('shard', shard, 'finished', done, round(time.time() - t0), flush=True)
