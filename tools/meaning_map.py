"""Makes docs/learn/04-embeddings-data.js, the numbers behind "The meaning map".

The scores are real: every text goes through the embedding model all-MiniLM-L6-v2,
which gives it 384 numbers, and a score is how well two lists of numbers line up
(cosine similarity: 1 is the same, words with nothing in common get about 0.2).

Nobody can draw 384 directions, so the map squeezes them into 3. That loses detail:
near and far on the map are close to the truth, but only the scores are exact.

    python3 -m venv .venv && .venv/bin/pip install fastembed
    .venv/bin/python tools/meaning_map.py
"""
import json
import os
import pathlib

import numpy as np
from fastembed import TextEmbedding

MODEL = 'sentence-transformers/all-MiniLM-L6-v2'
OUT = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'learn' / '04-embeddings-data.js'

# The words that are always on the map.
GROUPS = {
    'animals': 'dog cat horse lion rabbit elephant',
    'food': 'pizza soup bread noodles rice cake',
    'travel': 'car bus train bicycle airplane boat',
    'feelings': 'sad angry scared excited lonely proud',
    'weather': 'rain snow storm sunshine wind fog',
    'music': 'guitar piano drums song violin concert',
}

# The texts that drop in during the lesson: a name, the text, and an earlier text it is compared with.
DROPS = [
    ('automobile', 'automobile', None),
    ('jaguar', 'jaguar', None),
    ('jaguar-tree', 'The jaguar climbed a tree', None),
    ('jaguar-park', 'I parked my jaguar outside', None),
    ('love', 'I love rain', None),
    ('hate', 'I hate rain', 'love'),
    ('sea', 'How can I cross the sea?', None),
    ('cold', 'What can I eat when it is cold outside?', None),
]

# Words the learner can type at the end.
TYPED = """
puppy kitten wolf fox bear tiger leopard cheetah jaguar monkey gorilla panda koala kangaroo giraffe zebra camel cow bull pig
sheep goat lamb chicken duck goose turkey rooster mouse rat hamster squirrel hedgehog deer bat snake lizard turtle frog
crocodile dinosaur dragon unicorn fish shark whale dolphin octopus squid crab lobster jellyfish seal penguin owl eagle parrot
crow pigeon swan peacock flamingo butterfly bee ant spider mosquito worm snail beetle bird animal pet zoo farm tail fur
burger hamburger sandwich sushi pasta spaghetti salad cheese butter milk yogurt egg omelette steak beef pork bacon ham sausage
curry stew taco burrito dumpling pancake waffle toast cereal honey jam sugar salt pepper garlic onion tomato potato carrot corn
mushroom spinach broccoli cabbage cucumber pumpkin bean tofu apple banana orange lemon mango pineapple strawberry grape
watermelon peach pear cherry coconut avocado chocolate candy cookie biscuit pie donut cupcake dessert popcorn chips coffee tea
juice water lemonade soda food fruit vegetable meat breakfast lunch dinner snack meal restaurant kitchen chef recipe hungry
thirsty delicious spicy sweet sour bitter
automobile truck van taxi motorcycle motorbike scooter tram subway metro ship yacht ferry submarine helicopter rocket spaceship
jet plane tractor ambulance skateboard vehicle road street highway bridge tunnel airport station harbor traffic ticket passport
luggage suitcase hotel map journey trip vacation holiday travel tourist driver pilot wheel engine fuel gasoline garage parking
bike sail fly drive ride
happy joyful cheerful glad upset depressed miserable furious mad annoyed frustrated jealous nervous anxious worried afraid
terrified brave confident shy embarrassed ashamed guilty bored tired exhausted sleepy calm relaxed peaceful surprised shocked
confused curious hopeful grateful love hate hope fear joy anger sadness happiness loneliness laugh cry smile emotion feeling
cloud thunder lightning hurricane tornado flood drought hail ice frost cold hot warm cool freezing heat temperature umbrella
raincoat rainbow sun moon star sky spring summer autumn winter season forecast sea ocean river lake beach island mountain hill
valley forest jungle desert tree flower grass leaf rose garden volcano earthquake fire smoke dust sand rock stone mud planet
earth space universe weather wet dry
orchestra band choir singer musician melody rhythm beat lyrics opera jazz pop rap flute trumpet saxophone cello harp keyboard
microphone headphones speaker radio album music instrument sing dance dancer ballet theater movie film actor cinema painting
drawing artist picture photo camera poem poet story novel book
house home apartment room bedroom bathroom door window wall roof floor stairs table chair sofa couch bed pillow blanket lamp
light mirror clock carpet curtain oven fridge refrigerator microwave stove plate bowl cup glass bottle fork knife spoon soap
towel toothbrush broom key lock
school university college classroom teacher student professor homework exam test lesson lecture library pen pencil paper
notebook eraser desk backpack science math mathematics physics chemistry biology history geography art language english grammar
word sentence question answer job work office boss manager meeting salary career business company money bank coin cash price
market shop store customer
computer laptop phone smartphone tablet screen internet website browser email password code coding programming programmer
software hardware robot algorithm data database server network app game printer battery charger cable television python java
mother father mom dad parent son daughter brother sister baby child kid boy girl man woman friend neighbor grandmother
grandfather family husband wife wedding king queen prince princess soldier doctor nurse dentist farmer firefighter lawyer
judge engineer scientist writer waiter
head face eye ear nose mouth tooth teeth tongue hair neck shoulder arm hand finger leg knee foot heart brain blood bone skin
stomach hospital medicine vitamin sick ill fever cough headache pain healthy exercise sleep dream
football soccer basketball baseball tennis golf volleyball hockey swimming running cycling boxing wrestling skiing surfing ball
goal team player coach race winner champion medal trophy stadium gym yoga chess sport
shirt jacket coat sweater trousers pants jeans skirt dress shoes boots socks hat cap scarf gloves belt tie watch ring necklace
sunglasses pocket red blue green yellow black white purple pink brown gray gold silver
morning afternoon evening night day week month year today tomorrow yesterday hour minute birthday christmas party
eat drink cook swim run walk jump climb play read write speak listen learn teach think buy sell build break fix open close
start stop win lose help give take big small large huge tiny tall short long fast slow quick loud quiet old young new good bad
beautiful ugly easy difficult hard soft strong weak rich poor clean dirty full empty dark bright dangerous safe
"""

GAP = 0.17           # how close a dropped-in ball may get to another one; the whole map is about 2 wide
STARTS = 160         # random layouts to try


def far(score):
    """How far apart two texts should sit: the higher the score, the nearer."""
    return (1.02 - score) ** 1.4


def distances(a, b):
    return np.sqrt(np.maximum(((a[..., :, None, :] - b[..., None, :, :]) ** 2).sum(-1), 1e-12))


def layouts(score):
    """Shuffle the words, then nudge every pair towards the distance its score asks for.
    Returns every layout that fits about as well as the best one, scaled to a ball of radius 1."""
    n = len(score)
    want = far(score)
    weight = 1 / want
    np.fill_diagonal(weight, 0)
    p = np.random.default_rng(4).normal(scale=0.5, size=(STARTS, n, 3))
    for _ in range(500):
        d = distances(p, p)
        pull = weight * (d - want) / d
        p -= 0.9 * (p * pull.sum(-1)[..., None] - pull @ p) / weight.sum(1)[None, :, None]
    misfit = (weight * (distances(p, p) - want) ** 2).sum((1, 2))
    for q in p[misfit < misfit.min() * 1.12]:
        q = q - q.mean(0)
        turn = np.linalg.svd(q, full_matrices=False)[2][[0, 2, 1]]  # flattest direction up, so it fits a wide screen
        q = q @ turn.T * [1, 1, np.sign(np.linalg.det(turn))]
        size = np.sqrt((q ** 2).sum(1)).max()
        yield q / size, size


# 500 directions spread evenly over a ball
_k = np.arange(500) + 0.5
_down, _round = np.arccos(1 - _k / 250), np.pi * (1 + 5 ** 0.5) * _k
DIRECTIONS = np.stack([np.cos(_round) * np.sin(_down), np.cos(_down), np.sin(_round) * np.sin(_down)], 1)


def place(score, points, size):
    """Drop one more text in: beside its best match, on the side that suits its other scores.
    Returns how badly it fits, and where it goes."""
    want = far(score) / size
    top = score.argmax()
    weight = np.exp(9 * (score - score[top]))
    spots = np.concatenate([points[top] + r * DIRECTIONS
                            for r in np.linspace(GAP, max(GAP + 0.02, min(want[top], 0.5)), 7)])
    d = distances(spots, points)
    others = np.delete(d, top, 1).min(1)
    misfit = ((weight * (d - want) ** 2).sum(1) / weight.sum()
              + 3 * np.maximum(0, d[:, top] + 0.05 - others)            # the best match must be the nearest ball
              + 0.3 * np.maximum(0, np.sqrt((spots ** 2).sum(1)) - 1.12))  # stay on the map
    return misfit.min(), spots[misfit.argmin()]


def main():
    model = TextEmbedding(MODEL, cache_dir=os.environ.get('FASTEMBED_CACHE'))
    embed = lambda texts: np.array(list(model.embed(texts)))

    words = [w for ws in GROUPS.values() for w in ws.split()]
    group = [g for g, ws in GROUPS.items() for _ in ws.split()]
    vectors = embed(words)
    score = vectors @ vectors.T
    real = np.argsort(-(score - 9 * np.eye(len(words))))[:, :3]
    texts = dict(zip([k for k, _, _ in DROPS], embed([t for _, t, _ in DROPS])))

    def quality(layout):
        """Words sitting beside one of their three real best matches, minus how badly the lesson's texts fit."""
        points, size = layout
        nearest = (distances(points, points) + 9 * np.eye(len(words))).argmin(1)
        return (sum(k in best for k, best in zip(nearest, real))
                - 12 * sum(place(vectors @ v, points, size)[0] for v in texts.values()))

    points, size = max(layouts(score), key=quality)

    ints = lambda v: [int(round(x * 100)) for x in v]

    def closest(v, n=3):
        s = vectors @ v
        return [[words[k], round(float(s[k]), 2)] for k in np.argsort(-s)[:n]]

    drops, where = {}, {}
    for key, text, beside in DROPS:
        v = texts[key]
        on_map, s = points, vectors @ v
        drops[key] = {'text': text, 'near': closest(v)}
        if beside:
            pair = float(texts[beside] @ v)
            on_map, s = np.vstack([points, where[beside]]), np.append(s, pair)
            drops[key]['beside'] = [beside, round(pair, 2)]
        p = place(s, on_map, size)[1]
        where[key] = p
        drops[key]['at'] = ints(p)
        # the 384 numbers as 384 letters, a (most negative) to y (most positive), m is zero
        drops[key]['print'] = ''.join(chr(97 + int(np.clip(round(x / 0.15 * 12), -12, 12)) + 12) for x in v)
        drops[key]['first'] = [round(float(x), 2) for x in v[:3]]

    typed, right = {}, 0
    extra = [w for w in dict.fromkeys(TYPED.split()) if w not in words]
    for w, v in zip(extra, embed(extra)):
        s = vectors @ v
        p = place(s, points, size)[1]
        right += int(np.sqrt(((p - points) ** 2).sum(1)).argmin() == s.argmax())
        typed[w] = ints(p) + [x for k in np.argsort(-s)[:3] for x in (int(k), int(round(float(s[k]) * 100)))]

    same = np.array([[a == b for b in group] for a in group])
    off = ~np.eye(len(words), dtype=bool)
    data = {
        'model': 'all-MiniLM-L6-v2',
        'numbers': int(vectors.shape[1]),
        'words': [[w, g] + ints(p) for w, g, p in zip(words, group, points)],
        'scores': [''.join(f'{int(round(float(x) * 100)):02d}' for x in row[:i]) for i, row in enumerate(np.clip(score, 0, 0.99))],
        'sameGroup': round(float(score[same & off].mean()), 2),
        'otherGroup': round(float(score[~same].mean()), 2),
        'drops': drops,
        'typed': typed,
    }

    rows = ',\n'.join('    ' + json.dumps(w, separators=(',', ':')) for w in data['words'])
    line = lambda k: f"  {json.dumps(k)}: {json.dumps(data[k], separators=(',', ':'))}"
    drop_rows = ',\n'.join(f"    {json.dumps(k)}: {json.dumps(v, separators=(',', ':'))}" for k, v in drops.items())
    items = [f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in typed.items()]
    typed_rows = ',\n'.join('    ' + ','.join(items[i:i + 6]) for i in range(0, len(items), 6))
    OUT.write_text(
        '// Made by tools/meaning_map.py. Do not edit by hand.\n'
        '// words: [word, group, x, y, z]. scores: row i holds the score with every word before it, two digits each.\n'
        '// typed: word: [x, y, z, then three times: a word\'s place in "words", its score x 100].\n'
        'window.ZETA_MEANING = {\n'
        + ',\n'.join([line('model'), line('numbers'), line('sameGroup'), line('otherGroup'),
                      f'  "words": [\n{rows}\n  ]', line('scores'),
                      f'  "drops": {{\n{drop_rows}\n  }}', f'  "typed": {{\n{typed_rows}\n  }}'])
        + '\n};\n', encoding='utf-8')

    d = distances(points, points) + 9 * np.eye(len(words))
    print(f'{len(words)} words, {len(typed)} typed words, {OUT.stat().st_size / 1024:.0f} KB')
    print(f'smallest gap {d.min():.2f}; words beside one of their three real best matches: '
          f'{sum(k in best for k, best in zip(d.argmin(1), real))}/{len(words)}')
    print(f'typed words whose nearest ball is their best match: {right}/{len(typed)}')
    for key, dr in drops.items():
        p = where[key]
        near = np.argsort(((points - p) ** 2).sum(1))[:3]
        print(f"  {key:12} scores {dr['near']}  map: {[words[k] for k in near]}  {dr.get('beside', '')}")


if __name__ == '__main__':
    main()
