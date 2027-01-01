#!/usr/bin/env python3
"""Package only user-downloaded, reviewed recordings. Requires ffmpeg/ffprobe.
Recipe: JSON array of {group, input, start, seconds, author, source, license}.
See docs/sound-credits.md; no network, generated sounds, or license inference.
"""
import argparse, json, pathlib, shutil, subprocess, tempfile, math
ROOT=pathlib.Path(__file__).resolve().parents[3]
DEST=ROOT/'web/room/sound'
CREDITS=ROOT/'docs/sound-credits.md'
LIMIT=40_000_000

def probe(path):
    result=subprocess.run(['ffprobe','-v','error','-select_streams','a:0','-show_entries',
        'stream=sample_rate,channels,duration:format=duration','-of','json',str(path)],check=True,capture_output=True,text=True)
    metadata=json.loads(result.stdout)
    stream=metadata['streams'][0]
    return int(stream['sample_rate']),float(metadata['format']['duration'])

def validate(rows, groups, partial=False):
    counts={k:0 for k in groups}; clips=set()
    for row in rows:
        key=row['group']
        if key not in counts: raise ValueError('Unknown group: '+key)
        if row['license'] not in ('CC0-1.0','Public domain dedication'): raise ValueError('Only confirmed public-domain releases: '+str(row))
        if not all(str(row[k]).strip() for k in ('author','source','input')) or not row['source'].startswith('https://'):
            raise ValueError('Missing author, source or input')
        start,seconds=float(row['start']),float(row['seconds'])
        if not math.isfinite(start) or not math.isfinite(seconds) or start<0 or seconds<=0:raise ValueError('Invalid time range')
        is_music=key.startswith('music_'); is_crowd=key.startswith('crowd_'); bed=key in ('roomtone','sizzle') or is_crowd
        if is_crowd and seconds<61:raise ValueError('Crowd needs at least 61 seconds for seam overlap')
        if is_music and not 30<=seconds<=180:raise ValueError('Music needs 30–180 seconds')
        if not is_music and not bed and seconds>5:raise ValueError('Trim short cues to individual takes, maximum five seconds')
        if bed and seconds<2:raise ValueError('A loop requires at least two seconds')
        clip=(key,str(pathlib.Path(row['input']).resolve()),start,seconds)
        if clip in clips:raise ValueError('Duplicate take '+str(clip))
        clips.add(clip);counts[key]+=1
    for key,n in counts.items():
        minimum,maximum=(3,8) if key.startswith('music_') else (1,2) if key.startswith('crowd_') or key in ('roomtone','sizzle') else (4,6)
        if n>maximum or (not partial and n<minimum):raise ValueError(f'{key}: {n}, expected {minimum}–{maximum}')
    return counts

def encode(row, target):
    source=pathlib.Path(row['input']);sr,duration=probe(source)
    start,seconds=float(row['start']),float(row['seconds'])
    if sr not in (44100,48000):raise ValueError(f'{source}: native rate {sr} unsupported; no upsampling to fake quality')
    if start+seconds>duration+.01:raise ValueError(f'{source}: clip extends beyond source')
    key=row['group'];music=key.startswith('music_');crowd=key.startswith('crowd_')
    bed=crowd or key in ('roomtone','sizzle')
    # Preserve natural dynamics. Only apply fixed attenuation (chosen after audition).
    gain=float(row.get('gain_db',0))
    if not -24<=gain<=0:raise ValueError('gain_db must be between -24 and 0')
    # Overlap end and start of recorded beds; output length is seconds minus overlap.
    if bed:
        x=min(1,seconds/4);mid=seconds-2*x
        filt=(f'[0:a]asplit=3[a][b][c];[a]atrim=start={x}:duration={mid},asetpts=PTS-STARTPTS[m];'
              f'[b]atrim=start={seconds-x}:duration={x},asetpts=PTS-STARTPTS[t];'
              f'[c]atrim=duration={x},asetpts=PTS-STARTPTS[h];[t][h]acrossfade=d={x}:c1=tri:c2=tri[j];'
              f'[m][j]concat=n=2:v=0:a=1,volume={gain}dB[out]')
        filters=['-filter_complex',filt,'-map','[out]']
    else:
        fade=min(.025,seconds/4)
        filters=['-af',f'volume={gain}dB,afade=t=in:d={fade},afade=t=out:st={seconds-fade}:d={fade}']
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-ss',str(start),'-t',str(seconds),
        '-i',str(source),*filters,'-map_metadata','-1','-ar','48000','-ac','2' if music or crowd or key=='roomtone' else '1',
        '-c:a','libvorbis','-b:a','112k' if music else '96k' if bed else '64k',str(target)],check=True)
    rate,actual=probe(target)
    if rate!=48000 or (crowd and actual<60):raise ValueError('Encoded file does not meet output specification')
    return actual

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('recipe',type=pathlib.Path);parser.add_argument('--partial',action='store_true',help='Audition only; permit missing groups')
    parser.add_argument('--check-only',action='store_true',help='Validate recipe shape without encoding')
    args=parser.parse_args()
    groups=json.loads((DEST/'manifest.json').read_text())['groups']
    rows=json.loads(args.recipe.read_text())
    counts=validate(rows,groups,args.partial)
    if args.check_only:print('Recipe shape valid:',counts);return
    if not shutil.which('ffmpeg') or not shutil.which('ffprobe'):raise SystemExit('Install ffmpeg and ffprobe in the build environment first.')
    # Full pack is staged before replacing the old manifest/files. No partial writes after encode failure.
    with tempfile.TemporaryDirectory(dir=DEST.parent) as temp:
        stage=pathlib.Path(temp);out={k:[] for k in groups};credits=[]
        for row in rows:
            k=row['group'];file=f'{k}_{len(out[k])+1:02}.ogg'
            actual=encode(row,stage/file);out[k].append(file)
            credits.append(f"| `{file}` | {row['author']} | [{row['source']}]({row['source']}) | {row['license']} | {row['start']}s + {row['seconds']}s; {actual:.2f}s output |")
        size=sum(x.stat().st_size for x in stage.glob('*.ogg'))
        if size>LIMIT:raise ValueError(f'Pack {size:,} bytes exceeds {LIMIT:,}')
        if not args.partial and not all(out.values()):raise ValueError('Missing groups')
        for f in stage.glob('*.ogg'):shutil.copy2(f,DEST/f.name)
        # Remove only files listed in old manifest and no longer in new manifest.
        wanted={f for entries in out.values() for f in entries}
        for f in {x for entries in groups.values() for x in entries}-wanted:
            if pathlib.Path(f).name==f:(DEST/f).unlink(missing_ok=True)
        (DEST/'manifest.json').write_text(json.dumps({'version':1,'groups':out},indent=2)+'\n')
        header=CREDITS.read_text().split('## Packaged files')[0]
        CREDITS.write_text(header+'## Packaged files\n\n'+f'Pack size: {size:,} bytes. '+('Partial audition pack; not release-ready.' if args.partial else 'All groups present.')+'\n\n| File | Author | Source | License | Edit |\n|---|---|---|---|---|\n'+'\n'.join(credits)+'\n')
        print(f'Packaged {len(credits)} recordings, {size:,} bytes.')

if __name__=='__main__':main()
