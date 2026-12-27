"""Makes docs/assets/story-model-data.js, the small language model behind "Some like it hot".

The model is SimpleStories-V2-1.25M: 1.24 million numbers that learned from about 2 million simple stories.
Here every number is rounded to one of 91 steps and written as one character, so all of it fits in 1.3 MB of
text. docs/assets/story-model.js reads that text back and runs the model in the page.

    python3 -m venv .venv && .venv/bin/pip install numpy
    .venv/bin/python tools/some_like_it_hot.py        (downloads 5 MB, then takes a second)

The model: https://huggingface.co/SimpleStories/SimpleStories-V2-1.25M, MIT licence, by L. Finke, C. Sreedhara,
T. Dooms, M. Allen, E. Zhang, J. D. Rodriguez, N. Nabeshima, T. Marshall and D. Braun, "Parameterized Synthetic
Text Generation with SimpleStories", https://arxiv.org/abs/2504.09184.
"""
import json
import pathlib
import struct
import sys
import urllib.request

import numpy as np

HOME = 'https://huggingface.co/SimpleStories/SimpleStories-V2-1.25M/resolve/main/'
OUT = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'assets' / 'story-model-data.js'
SIGNS = np.array([c for c in range(35, 127) if c != 92], np.uint8)   # 91 characters that need no escaping, # to ~
MOST = len(SIGNS) // 2                                               # so a number becomes -45 to 45
ROOM = 512                                                           # its context window, as its makers trained it
MIT = '''MIT License. Copyright (c) the SimpleStories authors
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to the following conditions:
The above copyright notice and this permission notice shall be included in all copies or substantial portions of
the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.'''


def fetch(name):
    """One file of the model: from the folder given on the command line, or else from the web."""
    if len(sys.argv) > 1:
        return (pathlib.Path(sys.argv[1]) / name).read_bytes()
    return urllib.request.urlopen(HOME + name).read()


def tensors(raw):
    """A safetensors file: the length of its header, the header, and then nothing but numbers."""
    start = 8 + struct.unpack('<Q', raw[:8])[0]
    for name, t in json.loads(raw[8:start]).items():
        if name != '__metadata__':
            assert t['dtype'] == 'F32', name
            a, b = t['data_offsets']
            yield name, np.frombuffer(raw[start + a:start + b], np.float32).reshape(t['shape']).astype(float)


def signs(steps):
    return SIGNS[steps].tobytes().decode('ascii')


def fine(values):
    """A few numbers that have to be exact: two characters each, as a share of the biggest one."""
    top = float(f'{values.max() * 1.0001:.5g}')
    a, b = np.divmod(np.rint(values / top * (len(SIGNS) ** 2 - 1)).astype(int), len(SIGNS))
    return top, signs(np.stack([a, b], -1).ravel())


def main():
    config, t = json.loads(fetch('config.json')), dict(tensors(fetch('model.safetensors')))
    words = json.loads(fetch('tokenizer.json'))['model']['vocab']
    words = sorted(words, key=words.get)
    parts = ['input_layernorm', 'self_attn.q_proj', 'self_attn.k_proj', 'self_attn.v_proj', 'self_attn.o_proj',
             'post_attention_layernorm', 'mlp.gate_proj', 'mlp.up_proj', 'mlp.down_proj']
    order = ['model.embed_tokens'] + [f'model.layers.{i}.{p}' for i in range(config['num_hidden_layers']) for p in parts] + ['model.norm']
    assert sorted(f'{name}.weight' for name in order) == sorted(t) and len(words) == config['vocab_size'] and not any(' ' in w for w in words)
    tops, exact, numbers = [], [], []
    for name in order:
        w = t[f'{name}.weight']
        if w.ndim == 2:                    # every row of a grid is measured against the biggest number in it
            size = np.abs(w).max(1)
            numbers.append(signs(np.rint(w / size[:, None] * MOST).astype(int) + MOST))
            w = size / MOST
        top, text = fine(w)
        tops.append(top)
        exact.append(text)
    data = {'layers': config['num_hidden_layers'], 'width': config['hidden_size'], 'heads': config['num_attention_heads'], 'pairs': config['num_key_value_heads'],
            'inner': config['intermediate_size'], 'turn': config['rope_theta'], 'tiny': config['rms_norm_eps'], 'room': ROOM,
            'words': ' '.join(words), 'tops': tops, 'exact': ''.join(exact), 'numbers': ''.join(numbers)}
    head = '// Made by tools/some_like_it_hot.py from SimpleStories-V2-1.25M, huggingface.co/SimpleStories/SimpleStories-V2-1.25M\n' + ''.join(f'// {line}\n' for line in MIT.split('\n'))
    OUT.write_text(head + 'window.ZETA_STORY = ' + json.dumps(data, separators=(',', ':')).replace(',"', ',\n"') + ';\n', encoding='ascii')
    print(f'{OUT.stat().st_size / 1e6:.2f} MB: {len(words)} words, {sum(w.size for w in t.values()):,} numbers')


if __name__ == '__main__':
    main()
