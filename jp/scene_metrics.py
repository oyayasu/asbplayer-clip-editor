"""Measure actual WebM packets and aligned speech from the disposable capture fixture."""
from array import array
import json
import math
from pathlib import Path
import subprocess


def probe(path):
    fields = 'stream=index,codec_name,width,height,channels,sample_rate:packet=stream_index,pts_time,duration_time,size'
    return json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', fields, '-of', 'json', str(path)]))


def measure(path):
    result = {}
    media = probe(path)
    for stream in media['streams']:
        packets = [p for p in media['packets'] if p['stream_index'] == stream['index']]
        times = [float(p['pts_time']) for p in packets]
        span = max(times) - min(times)
        period = span / (len(times) - 1)
        duration = span + float(packets[-1].get('duration_time', period))
        result[stream['codec_name']] = {
            **stream, 'first': min(times), 'last': max(times), 'duration': round(duration, 3),
            'kbps': round(sum(int(p['size']) for p in packets) * 8 / duration / 1000, 1),
        }
        if stream['codec_name'] == 'vp8':
            result['vp8']['fps'] = round(1 / period, 1)
    result['bytes'] = path.stat().st_size
    return result


def speech_correlation(source, recorded, start):
    # Voice energy and waveform are compared on a common timebase. Account for encoder delay.
    def pcm(path):
        data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-vn',
            '-ac', '1', '-ar', '8000', '-f', 's16le', '-'])
        return array('h', data)
    original, output = pcm(source), pcm(recorded)
    sample = output[1600:6400:4]
    power = sum(x*x for x in sample)
    if not power:
        raise AssertionError('No speech energy in the recording')
    def score(lag):
        pos = round(start * 8000) + 1600 + lag
        ref = original[pos:pos + 4 * len(sample):4]
        norm = math.sqrt(power * sum(x*x for x in ref))
        return sum(x*y for x,y in zip(sample,ref)) / norm if norm else 0
    return round(max(score(lag) for lag in range(-1600,1601)), 3)


def previous_recorder():
    # Compile the actual previous implementation. The workflow fetches this exact parent.
    source = subprocess.check_output(['git','show','616efc79cc1f86a43b18a26beb98a67ee88e2ed4:jp/SceneRecorder.ts'])
    return subprocess.check_output(['node','--disable-warning=ExperimentalWarning','--input-type=module','-e',
        "import {stripTypeScriptTypes} from 'node:module';import {readFileSync} from 'node:fs';"
        "process.stdout.write(stripTypeScriptTypes(readFileSync(0,'utf8')).replace(/^export /gm,''))"],
        input=source).decode()
