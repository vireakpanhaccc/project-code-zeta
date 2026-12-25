"""Makes docs/learn/math-attention-data.js, the numbers behind "Look who's talking".

The looks are real: they come out of BERT base (Google, 2018), a transformer with 12 layers of
12 heads that learned to fill in blanks. The whole model is below, written out in numpy, so you
can see that there is nothing more to it: look around, think, repeat 12 times.

    python3 -m venv .venv && .venv/bin/pip install numpy huggingface_hub
    .venv/bin/python tools/look_whos_talking.py        (downloads 440 MB the first time)
"""
import json
import math
import pathlib
import re
import struct

import numpy as np
from huggingface_hub import hf_hub_download

MODEL = 'bert-base-uncased'
OUT = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'learn' / 'math-attention-data.js'
LAYERS = HEADS = 12

SENTENCE = 'The cat ate the fish because it was {}.'
IT = 9, 11    # the layer and head that work out what "it" is
BLANK = 'The keys to the cabinet [MASK] on the table.'

# Endings the learner can type. The ones BERT cuts into pieces are left out.
ENDINGS = """
hungry fresh
starving thirsty greedy angry mad furious clever smart wise stupid silly crazy bored lonely sad happy glad proud jealous shy
nervous anxious worried scared afraid terrified frightened brave bold curious lazy tired exhausted sleepy asleep awake busy
young old new sick ill healthy pregnant blind deaf wounded injured hurt dying dead alive trapped lost free homeless desperate
impatient patient polite rude kind mean cruel evil wicked innocent guilty ashamed embarrassed confused surprised shocked upset
excited calm quiet silent loud noisy playful friendly gentle aggressive violent dangerous harmless safe wild tame domestic
fast quick slow strong weak powerful heavy light big large huge enormous giant small little tiny short long tall thin thick
fat round flat soft hard tough tender crisp dry wet warm hot cold cool frozen raw cooked burnt fried baked grilled roasted
smoked salted salty sweet sour bitter spicy rich juicy ripe rotten spoiled bad good great excellent perfect delicious edible
poisonous poisoned toxic cheap expensive free rare common special strange weird unusual normal red blue green yellow black
white brown grey golden silver shiny bright dark colorful beautiful pretty ugly cute lovely handsome clean dirty clear empty
full open closed broken whole ready available nearby close there here gone hidden stolen mine his hers theirs ours caught
killed eaten served prepared bought sold given left dropped forgotten wanted needed allowed forbidden supposed
bigger smaller faster slower older younger better worse best first last next easy difficult possible impossible necessary
important famous popular useful useless boring interesting funny fun nice bored male female human magic holy sacred
christmas dinner lunch breakfast food meat prey bait
hunting hiding sleeping starving moving swimming running looking smelling waiting begging crying dying bleeding rotting
""".split()


# ---------- BERT ----------
def soft(scores):
    """Turn scores into shares that add up to 1 (softmax)."""
    p = np.exp(scores - scores.max(-1, keepdims=True))
    return p / p.sum(-1, keepdims=True)


def norm(x, w):
    return (x - x.mean(-1, keepdims=True)) / np.sqrt(x.var(-1, keepdims=True) + 1e-12) * w[0] + w[1]


def linear(x, w):
    return x @ w[0].T + w[1]


_x = np.linspace(-9, 9, 36001)
_bend = _x * 0.5 * (1 + np.array([math.erf(v / math.sqrt(2)) for v in _x]))


def bend(x):
    """GELU: lets positive numbers through and stops most negative ones."""
    return np.where(x > 9, x, np.interp(x, _x, _bend)).astype(np.float32)


class Bert:
    def __init__(self):
        with open(hf_hub_download(MODEL, 'model.safetensors'), 'rb') as f:
            head = json.loads(f.read(struct.unpack('<Q', f.read(8))[0]))
            data = f.read()

        def get(name):
            name = name if name in head else name.replace('.gamma', '.weight').replace('.beta', '.bias')
            start, end = head[name]['data_offsets']
            return np.frombuffer(data[start:end], np.float32).reshape(head[name]['shape'])

        pair = lambda name: (get(name + '.weight'), get(name + '.bias'))
        scale = lambda name: (get(name + '.LayerNorm.gamma'), get(name + '.LayerNorm.beta'))
        e = 'bert.embeddings'
        self.word, self.place = get(e + '.word_embeddings.weight'), get(e + '.position_embeddings.weight')
        self.first, self.scale = get(e + '.token_type_embeddings.weight')[0], scale(e)
        self.layers = []
        for k in range(LAYERS):
            p = f'bert.encoder.layer.{k}.'
            self.layers.append({
                'query': pair(p + 'attention.self.query'), 'key': pair(p + 'attention.self.key'),
                'value': pair(p + 'attention.self.value'), 'join': pair(p + 'attention.output.dense'),
                'scale1': scale(p + 'attention.output'), 'wide': pair(p + 'intermediate.dense'),
                'back': pair(p + 'output.dense'), 'scale2': scale(p + 'output')})
        t = 'cls.predictions.'
        self.say, self.say_scale, self.say_bias = pair(t + 'transform.dense'), scale(t + 'transform'), get(t + 'bias')
        with open(hf_hub_download(MODEL, 'vocab.txt'), encoding='utf-8') as f:
            self.vocab = [line.rstrip('\n') for line in f]
        self.index = {w: i for i, w in enumerate(self.vocab)}

    def split(self, text):
        """Lower case, punctuation apart, then the longest pieces the model knows."""
        out = ['[CLS]']
        for w in re.findall(r'\[MASK\]|\w+|[^\w\s]', text):
            w = w if w == '[MASK]' else w.lower()
            while w:
                n = next(n for n in range(len(w), 0, -1) if w[:n] in self.index)
                out.append(w[:n])
                w = '##' + w[n:] if w[n:] else ''
        return out + ['[SEP]']

    def read(self, words, hide=None, only=None):
        """Returns every head's looks [layer, head, who looks, at whom] and the words' numbers after every layer.
        hide: a word that no other word may look at, or just the word `only`, if given."""
        n = len(words)
        x = norm(self.word[[self.index[w] for w in words]] + self.place[:n] + self.first, self.scale)
        looks, after = [], []
        for w in self.layers:
            # look: how well does my question (query) match your label (key)? Take that share of what you have (value).
            q, k, v = (linear(x, w[m]).reshape(n, HEADS, -1).swapaxes(0, 1) for m in ('query', 'key', 'value'))
            match = q @ k.swapaxes(1, 2) / math.sqrt(q.shape[-1])
            if hide is not None:
                match[:, np.arange(n) != hide if only is None else only, hide] = -1e9
            share = soft(match)
            x = norm(x + linear((share @ v).swapaxes(0, 1).reshape(n, -1), w['join']), w['scale1'])
            # think: every word on its own
            x = norm(x + linear(bend(linear(x, w['wide'])), w['back']), w['scale2'])
            looks.append(share)
            after.append(x)
        return np.array(looks), after

    def guess(self, x):
        """The chance of every word in the vocabulary, for one word's numbers."""
        return soft(norm(bend(linear(x, self.say)), self.say_scale) @ self.word.T + self.say_bias)


# ---------- the lesson's data ----------
def shares(row):
    """A row of looks as text: two hex digits for each word, 00 is 0% and 64 is 100%."""
    return ''.join(f'{int(round(float(v) * 100)):02x}' for v in row)


NAMES = {'[CLS]': 'start', '[SEP]': 'end', '[MASK]': '___'}


def main():
    bert = Bert()
    top = bert.guess(bert.read(bert.split('The capital of France is [MASK].'))[1][-1][6]).argmax()
    assert bert.vocab[top] == 'paris', bert.vocab[top]

    words = bert.split(SENTENCE.format('hungry'))
    it, (layer, head) = words.index('it'), IT
    looks = bert.read(words)[0]
    ends = {}
    for e in dict.fromkeys(ENDINGS):
        w = bert.split(SENTENCE.format(e))
        if len(w) == len(words):
            ends[e] = shares(bert.read(w)[0][layer - 1, head - 1, it])

    blank = bert.split(BLANK)
    gap = blank.index('[MASK]')

    def floors(hide=None, only=None):
        """For every layer: the best guess if the model stopped there, how sure it is,
        and the longest look any of the 12 heads gives each word."""
        looks, after = bert.read(blank, hide, only)
        out = []
        for a, x in zip(looks, after):
            p = bert.guess(x[gap])
            out.append([bert.vocab[p.argmax()], int(round(float(p.max()) * 100)), shares(a[:, gap].max(0))])
        return out

    name = lambda list_: [NAMES.get(w, w) for w in list_]
    data = {
        'model': MODEL,
        'cat': {'words': name(words), 'looks': [''.join(shares(row) for h in lay for row in h) for lay in looks]},
        'it': {'layer': layer, 'head': head, 'ends': ends},
        'keys': {'words': name(blank), 'floors': floors(), 'hidden': floors(blank.index('keys')),
                 'alone': floors(blank.index('keys'), gap)},
    }
    text = json.dumps(data, indent=1, ensure_ascii=True)
    text = re.sub(r'\[\s+("[^\]]*?)\s+\]', lambda m: '[' + re.sub(r'\s*\n\s*', ' ', m[1]) + ']', text)  # short lists on one line
    OUT.write_text('// Made by tools/look_whos_talking.py. Do not edit by hand.\n'
                   '// A share of a look is two hex digits: 00 is 0%, 64 is 100%.\n'
                   '// cat.looks: for every layer, 12 heads x 12 words that look x 12 words they look at.\n'
                   '// it.ends: where "it" looks for every ending. keys: for every layer, the best guess, how sure (%),\n'
                   '// and the longest look any head gives each word. hidden: the same, but no word may look at "keys";\n'
                   '// alone: only the blank may not.\n'
                   'window.ZETA_LOOKS = ' + text + ';\n', encoding='utf-8')
    print(f'{len(ends)} endings, {OUT.stat().st_size // 1024} KB in {OUT}')


if __name__ == '__main__':
    main()
