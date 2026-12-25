"""Makes docs/learn/math-networks-data.js, the numbers behind "Lights, layers, action".

A small neural network learns to read handwritten digits. All of it is below, written out in numpy:
64 tiles, 16 neurons and 10 answers, joined by 1,210 numbers, nearly all of them random at the start.

    python3 -m venv .venv && .venv/bin/pip install numpy
    .venv/bin/python tools/lights_layers_action.py        (downloads 0.6 MB, then takes a few seconds)

The digits: "Optical Recognition of Handwritten Digits" by E. Alpaydin and C. Kaynak, UCI Machine
Learning Repository, https://doi.org/10.24432/C50P49, CC BY 4.0. 30 people wrote the 3,823 digits it
learns from, and 13 other people the 1,797 that test it.
"""
import io
import json
import pathlib
import re
import subprocess
import sys
import urllib.request
import zipfile

import numpy as np

DIGITS = 'https://archive.ics.uci.edu/static/public/80/optical+recognition+of+handwritten+digits.zip'
OUT = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'learn' / 'math-networks-data.js'
NEURONS, SEED, ROUNDS, BATCH = 16, 10, 12, 64
RENT = .005    # what a lit neuron costs, so it learns to read with only a few of them lit
MOMENTS = 0, 5, 10, 15, 20, 30, 45, 70, 100, 200, 500, 1500   # after how many steps to take a picture, and at the end


# ---------- the digits ----------
def bitmaps(folder, *parts):
    """The original drawings, 32 by 32 dots each, and which digit each one is."""
    drawings, digits = [], []
    for part in parts:
        text = subprocess.run(['gzip', '-dc'], input=folder.read(f'optdigits-orig.{part}.Z'), capture_output=True, check=True).stdout.decode('ascii')
        for rows, digit in re.findall(r'((?:[01]{32}\n){32}) (\d)', text):
            drawings.append([[dot == '1' for dot in row] for row in rows.split()])
            digits.append(int(digit))
    return np.array(drawings), np.array(digits)


def tiles(drawings):
    """Count the dots in every 4 by 4 square: 64 tiles with 0 to 16 ink each."""
    return drawings.reshape(-1, 8, 4, 8, 4).sum((2, 4)).reshape(-1, 64)


def thicker(b):
    p = np.pad(b, ((0, 0), (1, 1), (1, 1)))
    return p[:, 1:-1, 1:-1] | p[:, :-2, 1:-1] | p[:, 2:, 1:-1] | p[:, 1:-1, :-2] | p[:, 1:-1, 2:]


def bent(b, chance):
    """A copy of every drawing: turned, slanted, squeezed, moved, thinner or thicker, and as tall as before."""
    n = len(b)
    turn, slant, wide = chance.uniform(-.3, .3, n), chance.uniform(-.35, .35, n), chance.uniform(.62, 1.1, n)
    pick = chance.random((2, n, 1, 1))
    b = np.where(pick[0] < .33, ~thicker(~b), np.where(pick[1] < .5, thicker(b), b))
    c, s = np.cos(turn), np.sin(turn)
    back = np.stack([np.stack([c / wide, s + slant], 1), np.stack([-s / wide, c], 1)], 1)   # from a new place to the old one
    y, x = (np.argwhere(np.ones((32, 32), bool)) - 15.5).T
    ahead, ink, far = np.linalg.inv(back), b.reshape(n, -1), 1e9
    nx = ahead[:, 0, :1] * x + ahead[:, 0, 1:] * y
    ny = ahead[:, 1, :1] * x + ahead[:, 1, 1:] * y
    left, right = np.where(ink, nx, far).min(1), np.where(ink, nx, -far).max(1)
    top, foot = np.where(ink, ny, far).min(1), np.where(ink, ny, -far).max(1)
    tx = x + ((left + right) / 2 + chance.uniform(-1.5, 1.5, n))[:, None]
    ty = y * (np.maximum(foot - top + 1, 4) / 32)[:, None] + ((top + foot) / 2)[:, None]
    ox = np.rint(back[:, 0, :1] * tx + back[:, 0, 1:] * ty + 15.5).astype(int)
    oy = np.rint(back[:, 1, :1] * tx + back[:, 1, 1:] * ty + 15.5).astype(int)
    inside = (ox >= 0) & (ox < 32) & (oy >= 0) & (oy < 32)
    return (ink[np.arange(n)[:, None], np.clip(oy, 0, 31) * 32 + np.clip(ox, 0, 31)] & inside).reshape(-1, 32, 32)


# ---------- the network ----------
def fresh(chance):
    """Random weights: from every tile to every neuron, and from every neuron to every answer."""
    return [chance.normal(0, 1, (NEURONS, 64)) * np.sqrt(2 / 64), np.zeros(NEURONS),
            chance.normal(0, 1, (10, NEURONS)) * np.sqrt(1 / NEURONS), np.zeros(10)]


def read(net, ink):
    """What the network sees in these tiles: how bright each neuron is, and each answer's share."""
    w1, b1, w2, b2 = net
    lights = np.maximum(ink / 16 @ w1.T + b1, 0)      # a sum, then the bend
    votes = lights @ w2.T + b2                        # the same sum again, one layer up
    shares = np.exp(votes - votes.max(1, keepdims=True))
    return lights, shares / shares.sum(1, keepdims=True)


def blame(net, ink, digit):
    """Backpropagation: how much every weight added to the mistake, from the answers back down to the tiles."""
    lights, shares = read(net, ink)
    wrong = shares.copy()
    wrong[np.arange(len(ink)), digit] -= 1
    wrong /= len(ink)
    below = (wrong @ net[2] + RENT / len(ink)) * (lights > 0)
    return [below.T @ (ink / 16) + .001 * net[0], below.sum(0), wrong.T @ lights + .001 * net[2], wrong.sum(0)]


def right(net, ink, digit):
    return (read(net, ink)[1].argmax(1) == digit).mean() * 100


def train(net, ink, digit, watch):
    """Look at 64 digits, nudge every weight a little downhill, and again (with Adam, a careful way to nudge)."""
    speed, size = [np.zeros_like(p) for p in net], [np.zeros_like(p) for p in net]
    order, step = np.random.default_rng(0), 0
    for lap in range(ROUNDS):
        rate, deck = .004 * (.5 * (1 + np.cos(np.pi * lap / ROUNDS)) * .97 + .03), order.permutation(len(ink))
        for k in range(0, len(ink), BATCH):
            watch(step, net)
            step += 1
            some = deck[k:k + BATCH]
            for p, g, v, s in zip(net, blame(net, ink[some], digit[some]), speed, size):
                v += .1 * (g - v)
                s += .001 * (g * g - s)
                p -= rate * (v / (1 - .9 ** step)) / (np.sqrt(s / (1 - .999 ** step)) + 1e-8)
    return step


# ---------- the file ----------
def pack(net):
    """Every number as two hex digits, 01 to ff, with 80 for zero; first the biggest of each part."""
    tops = [float(f'{np.abs(p).max() or 1:.4g}') for p in net]
    rows = [np.rint(p / top * 127).astype(int).ravel() + 128 for p, top in zip(net, tops)]
    return tops, ''.join(f'{v:02x}' for r in rows for v in r)


def unpack(tops, text):
    v, out, at = (np.array([int(h, 16) for h in re.findall('..', text)]) - 128) / 127, [], 0
    for top, shape in zip(tops, [(NEURONS, 64), (NEURONS,), (10, NEURONS), (10,)]):
        out.append(v[at:at + np.prod(shape)].reshape(shape) * top)
        at += np.prod(shape)
    return out


def main():
    source = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(DIGITS).read()
    folder, chance = zipfile.ZipFile(io.BytesIO(source)), np.random.default_rng(5)
    drawings, digit = bitmaps(folder, 'tra', 'cv', 'wdep')
    new, truth = bitmaps(folder, 'windep')
    new = tiles(new)
    ink = np.concatenate([tiles(drawings)] + [tiles(bent(drawings, chance)) for _ in range(12)])
    net, story = fresh(np.random.default_rng(SEED)), []

    def watch(step, now):
        if step in MOMENTS or now is None:
            tops, text = pack(net)
            story.append({'step': step, 'right': round(right(unpack(tops, text), new, truth), 1), 'tops': tops, 'net': text})
    steps = train(net, ink, np.tile(digit, 13), watch)
    watch(steps, None)
    data = {'learned': len(drawings), 'tested': len(new), 'story': story,
            'digits': [f'{d}{"".join("0123456789abcdefg"[v] for v in row)}' for row, d in zip(new[:100], truth[:100])]}
    head = ('// Made by tools/lights_layers_action.py: a small neural network, from random weights to a trained one, and 100 digits it never saw.\n'
            '// The digits: E. Alpaydin and C. Kaynak, "Optical Recognition of Handwritten Digits", UCI, doi.org/10.24432/C50P49, CC BY 4.0.\n')
    OUT.write_text(head + 'window.ZETA_NET = ' + json.dumps(data, separators=(',', ':')).replace('},{', '},\n{').replace('],"digits"', '],\n"digits"') + ';\n', encoding='utf-8')
    print(f'{OUT.stat().st_size / 1024:.0f} KB,', ', '.join(f'{s["right"]}% after {s["step"]}' for s in story))


if __name__ == '__main__':
    main()
