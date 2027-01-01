#!/usr/bin/env python3
"""Losslessly keep a prefix of a single-stream Ogg Vorbis recording, at a
complete page boundary. Intended for first-round auditions only: listen for
unwanted speech and hard loop seams before using pack.py for final preparation."""
import argparse, pathlib, struct

def crc(data):
    acc=0
    for b in data:
        acc ^= b<<24
        for _ in range(8):
            acc=((acc<<1)^(0x04c11db7 if acc&0x80000000 else 0))&0xffffffff
    return acc

def pages(data):
    i=0
    while i<len(data):
        if data[i:i+4]!=b'OggS' or i+27>len(data):raise ValueError('Invalid Ogg page')
        count=data[i+26]
        segments=data[i+27:i+27+count]
        end=i+27+count+sum(segments)
        if end>len(data):raise ValueError('Incomplete Ogg page')
        page=data[i:end]
        yield i,end,struct.unpack_from('<q',page,6)[0],struct.unpack_from('<I',page,14)[0],segments
        i=end

def trim(src,dest,seconds):
    data=src.read_bytes()
    all_pages=list(pages(data))
    if not all_pages:raise ValueError('Empty Ogg')
    if len({p[3] for p in all_pages})!=1:raise ValueError('Only a single logical Vorbis stream is supported')
    i=data.find(b'\x01vorbis')
    if i<0 or i>512:raise ValueError('No Vorbis identification header')
    channels=data[i+11];rate=struct.unpack_from('<I',data,i+12)[0]
    if rate not in (44100,48000):raise ValueError('Source must be 44.1 or 48 kHz')
    candidates=[p for p in all_pages if p[2]>=seconds*rate and p[4] and p[4][-1]<255]
    if not candidates:raise ValueError('Source is not long enough')
    a,b,granule,serial,lacing=candidates[0]
    tail=bytearray(data[a:b]);tail[5]|=4;tail[22:26]=b'\0'*4
    struct.pack_into('<I',tail,22,crc(tail))
    dest.write_bytes(data[:a]+tail)
    print(f'{dest}: {granule/rate:.3f}s, {rate} Hz, {channels} channels, {b:,} bytes (lossless Ogg prefix, no seam edit)')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=pathlib.Path);p.add_argument('dest',type=pathlib.Path);p.add_argument('seconds',type=float)
    a=p.parse_args();trim(a.source,a.dest,a.seconds)
