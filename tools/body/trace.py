# Step 2 of 2 in rebuilding ../../body.js (step 1 is bake.py; see its header for the full recipe).
#
# Reads the images rendered by bake.py, finds the visible part of every structure, and writes its
# outline into body.js using body.template.js. Also turns the shading pass into the two images in
# img/ next to body.js. Needs numpy, scipy, scikit-image and Pillow.
#   python3 trace.py outdir ecorche.structures.json ../../body.js
#
# To change which structures make up a muscle, edit REGIONS below. To change which muscles are
# shown in parts on the page, and which structures make up a part, edit PARTS under it.
#
# How a muscle gets its outline: the model has one object per anatomical structure (each head of
# the triceps, each part of the trapezius, and so on, 634 in all). bake.py renders the model with
# every object in its own flat colour, so a pixel says which structure is in front there.
# This script reads that colour back into the structure's name, keeps the structures that REGIONS
# matches to one of the page's muscles, and traces the visible area of each as one outline. A
# muscle is therefore several outlines, one per structure and side, and a part is some of them.
# The renders of the last run are kept in out/ and the model in model/ (neither is in git), so
# the outlines can be traced again without Blender:
#   python3 trace.py out model/ecorche.structures.json ../../body.js
import sys, json, re, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage import measure

bake, structures, out_js = sys.argv[1:4]
meta = json.load(open(f'{bake}/objects.json'))
NAMES, LEVELS, PX = meta['names'], meta['levels'], meta['px']
INFO = {x['name']: x for x in json.load(open(structures))}
W, H, CX = 200, 445, 100

# the app's 19 muscle keys, matched on the model's structure names (first match wins)
REGIONS = [
    ('chest_upper', r'clavicular part of .*pectoralis major'),
    ('chest_lower', r'(sternocostal|abdominal) part of .*pectoralis major'),
    ('delt_front', r'clavicular part of .*deltoid'),
    ('delt_side', r'acromial part of .*deltoid'),
    ('delt_rear', r'spinal part of .*deltoid'),
    ('traps_upper', r'descending part of .*trapezius'),
    ('traps_mid', r'(transverse|ascending) part of .*trapezius'),
    ('lats', r'latissimus dorsi'),
    ('lower_back', r'iliocostalis lumborum|longissimus thoracis|multifidus|spinalis thoracis'),
    ('biceps', r'biceps brachii|brachialis'),
    ('triceps', r'triceps brachii'),
    ('forearms', r'brachioradialis|(flexor|extensor) carpi|palmaris longus|pronator teres|extensor digitorum$'
                 r'|flexor digitorum (superficialis|profundus)|extensor digiti minimi|extensor pollicis'
                 r'|abductor pollicis longus|flexor pollicis longus|extensor indicis|anconeus'),
    ('abs', r'rectus abdominis'),
    ('obliques', r'external oblique'),
    ('glutes', r'gluteus'),
    ('quads', r'rectus femoris|vastus'),
    ('hamstrings', r'biceps femoris|semitendinosus|semimembranosus'),
    ('adductors', r'adductor (longus|brevis|magnus|minimus)|gracilis|pectineus'),
    ('calves', r'gastrocnemius|soleus'),
]
# The muscles the page can show in parts: (muscle, part, pattern on the structure names). A
# structure of such a muscle that no pattern names goes to the muscle's first part. A part should
# be visible in one of the two views, or it cannot be pointed at: the medial head of the triceps,
# the gluteus minimus and the vastus intermedius lie almost wholly under their neighbours, so they
# are counted with them.
PARTS = [
    ('triceps', 'long', r'long head of .*triceps brachii'),
    ('triceps', 'lateral', r'(lateral|medial) head of .*triceps brachii'),
    ('biceps', 'heads', r'biceps brachii|coracobrachialis'),
    ('biceps', 'brachialis', r'brachialis'),
    ('glutes', 'max', r'gluteus maximus'),
    ('glutes', 'med', r'gluteus (medius|minimus)'),
    ('traps_mid', 'middle', r'transverse part of .*trapezius'),
    ('traps_mid', 'lower', r'ascending part of .*trapezius'),
    ('chest_lower', 'mid', r'sternocostal part of .*pectoralis major'),
    ('chest_lower', 'lower', r'abdominal part of .*pectoralis major'),
    ('quads', 'vasti', r'vastus'),
    ('quads', 'rectus', r'rectus femoris'),
    ('calves', 'gastroc', r'gastrocnemius'),
    ('calves', 'soleus', r'soleus'),
    ('forearms', 'flexors', r'flexor|palmaris longus|pronator teres'),
    ('forearms', 'brachioradialis', r'brachioradialis'),
    ('forearms', 'extensors', r'extensor|abductor pollicis longus|anconeus'),   # the anconeus lies with them on the back of the arm
]
# A structure the model has as one, divided between two parts by a curve: (muscle, pattern on the
# structure names, the curve, the part below it). The curve is a quadratic Bézier in figure units
# on the image-left half, from x0, y0 by way of the control point cx, cy to x1, y1, running left to
# right. What is above it keeps the part that PARTS gives the structure.
# The chest below the collarbone part is one structure but for a sliver at its lower edge. The
# lower chest is cut off as anatomy and training diagrams draw it: the parts of the chest fan out
# from the arm, and the lowest is a band along the muscle's lower edge, narrow at the armpit and
# widest under the middle of the muscle, about a quarter of what the figure shows of it.
CUTS = [
    ('chest_lower', r'sternocostal part of .*pectoralis major', (56.0, 103.5, 76.0, 118.0, 100.0, 114.0), 'lower'),
]
def cut_parts(key, name, mask, pk):
    for k, rx, (x0, y0, cx, cy, x1, y1), below in CUTS:
        if k == key and re.search(rx, name, re.I):
            ys, xs = np.mgrid[:mask.shape[0], :mask.shape[1]]
            x = (xs + 0.5) / PX
            x = np.where(x > CX, 2 * CX - x, x)
            t = np.linspace(0, 1, 200)
            bx, by = ((1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b for a, c, b in ((x0, cx, x1), (y0, cy, y1)))
            under = (ys + 0.5) / PX > np.interp(x, bx, by)
            return [(mask & ~under, pk), (mask & under, below)]
    return [(mask, pk)]
def part_of(key, name):
    mine = [(p, rx) for k, p, rx in PARTS if k == key]
    return next((p for p, rx in mine if re.search(rx, name, re.I)), mine[0][0] if mine else None)
def region_of(name):
    for key, rx in REGIONS:
        if re.search(rx, name, re.I): return key
KEY = [region_of(n) for n in NAMES]
HARD = np.array([INFO[n].get('tissue') in ('bone', 'cartilage', 'tooth', 'eye') for n in NAMES])
ids_like = lambda rx: [i for i, n in enumerate(NAMES) if re.search(rx, n, re.I)]

ABS_CUTS, ABS_GAP = (150.5, 164.5, 178.0), 1.5   # tendinous intersections, read off the model's surface relief
BLUR, TOL = 1.6, 0.16                            # outline smoothing (pixels) and simplification (units)
MIN_REGION, MIN_DETAIL, MIN_HOLE = 2.0, 4.0, 1.5 # smallest areas kept (square units)
MIN_WIDTH = 0.4                                  # thinner slivers (area / outline length) are dropped
POCKET = 100                                     # enclosed gaps in a muscle group up to this area are filled
OPENING = {'abs': 12}                            # extra rounding per muscle key (pixels)
SHADE = 0.85                                     # strength of the shading layer (0 = none, 1 = as rendered)
JOIN = 7                                         # gaps up to about twice this many pixels are bridged in a muscle's overall outline

def load(name, view):
    a = np.asarray(Image.open(f'{bake}/{name}-{view}-id.png').convert('RGBA')).astype(int)
    lv = np.rint(a[..., :3] / 255 * (LEVELS - 1)).astype(int)
    idx = lv[..., 0] + lv[..., 1] * LEVELS + lv[..., 2] * LEVELS ** 2 - 1
    idx[a[..., 3] < 128] = -1
    t = np.asarray(Image.open(f'{bake}/{name}-{view}-tint.png').convert('RGB')).astype(float)
    mx, mn = t.max(-1), t.min(-1)
    muscle = (idx >= 0) & ((mx - mn) / np.maximum(mx, 1) > 0.55) & ~HARD[np.maximum(idx, 0)]
    return idx, muscle

def trace(mask, min_area, hole_area=MIN_HOLE):
    """Outlines of a pixel mask as [(signed area, [[x, y], ...]), ...] in figure units."""
    rows, cols = np.where(mask.any(1))[0], np.where(mask.any(0))[0]
    if not len(rows): return []
    pad = 10
    r0, c0 = max(rows[0] - pad, 0), max(cols[0] - pad, 0)
    sub = np.pad(mask[r0:rows[-1] + pad + 1, c0:cols[-1] + pad + 1].astype(float), 1)
    out = []
    for c in measure.find_contours(ndi.gaussian_filter(sub, BLUR), 0.5):
        pts = np.column_stack(((c[:, 1] - 1 + c0 + 0.5) / PX, (c[:, 0] - 1 + r0 + 0.5) / PX))
        x, y = pts[:, 0], pts[:, 1]
        area = 0.5 * np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])
        out.append((area, pts))
    if not out: return []
    sign = np.sign(max(out, key=lambda a: abs(a[0]))[0])      # outer outlines share the largest one's direction
    keep = []
    for area, pts in out:
        if abs(area) < (min_area if np.sign(area) == sign else hole_area): continue
        if abs(area) / np.hypot(np.diff(x), np.diff(y)).sum() < MIN_WIDTH: continue
        p = measure.approximate_polygon(pts, TOL)
        if len(p) >= 4: keep.append(p[:-1])
    return keep

def encode(polys, flip=False):
    """Path data with tenths of a unit as integers: M x y l dx dy ... z"""
    d = ''
    for p in polys:
        q = np.rint(p * 10).astype(int)
        q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]]
        rel = np.diff(q, axis=0)
        d += f'M{q[0][0]} {q[0][1]}l' + ' '.join(f'{dx} {dy}' for dx, dy in rel) + 'z'
    return d.replace(' -', '-')

def split_sides(mask):
    """'whole' if the mask crosses the centre line, else its image-left half (to be mirrored), else None."""
    cols = np.where(mask.any(0))[0]
    if not len(cols): return None
    lo, hi = cols[0] / PX, cols[-1] / PX
    if lo < CX - 1.5 and hi > CX + 1.5: return 'whole'
    return 'half' if (lo + hi) / 2 < CX else None

HAND = r'carpal|phalanx of .*(finger|thumb)|scaphoid|lunate|triquetr|pisiform|trapezium|trapezoid bone|capitate|hamate'
FOOT = r'tarsal|phalanx of .*toe|calcaneus|talus|navicular|cuboid|cuneiform'
DISK = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r

def plain_zones(idx):
    """Hands and feet: too fine to draw at this size, so only their silhouette is kept."""
    zone = np.zeros(idx.shape, bool)
    rows, cols = np.where(np.isin(idx, ids_like(HAND)))
    c1 = cols[cols < CX * PX].max() + 2 * PX
    zone[rows.min() - PX:, :c1] = True; zone[rows.min() - PX:, W * PX - c1:] = True
    zone[np.where(np.isin(idx, ids_like(FOOT)))[0].min():] = True
    return zone

def split_tissue(own, muscle, opening=3):
    """One structure's visible pixels as (muscle belly, tendon), with specks and spikes smoothed away."""
    rows, cols = np.where(own.any(1))[0], np.where(own.any(0))[0]
    sl = np.s_[max(rows[0] - 12, 0):rows[-1] + 13, max(cols[0] - 12, 0):cols[-1] + 13]
    o, m = own[sl], own[sl] & muscle[sl]
    m = ndi.binary_closing(m, DISK(6)) & o
    m = ndi.binary_opening(m, DISK(opening))
    belly, tendon = np.zeros_like(own), np.zeros_like(own)
    belly[sl] = m; tendon[sl] = o & ~m
    return belly, tendon

SKIP = {'front': {'lower_back'}, 'back': {'abs', 'chest_upper', 'chest_lower'}}   # seen only through gaps
views = {}
for view in ('front', 'back'):
    idx, muscle = load('main', view)
    if view == 'front':   # abs lie under the sheath of the obliques: take them from the pass without it
        aidx, amuscle = load('abs', view)
        rect = ids_like('rectus abdominis')
        over = ids_like('rectus abdominis|oblique|pyramidalis|transversus abdominis')
        take = np.isin(aidx, rect) & amuscle & (~muscle | np.isin(idx, over)) & (idx >= 0) & ~HARD[np.maximum(idx, 0)]
        for i in np.unique(idx[np.isin(aidx, rect) & amuscle & muscle & ~np.isin(idx, rect)]):
            print('  over the abs:', NAMES[i], int((np.isin(aidx, rect) & amuscle & muscle & (idx == i)).sum()))
        ys = (np.arange(idx.shape[0]) + 0.5) / PX
        for cut in ABS_CUTS: take[np.abs(ys - cut) < ABS_GAP / 2] = False
        gaps = np.isin(idx, rect) & ~take
        idx = np.where(take, aidx, idx); muscle = np.where(take, True, muscle & ~gaps)
    else:                 # lower back lies under the sheet the lats attach to
        lidx, lmuscle = load('lowback', view)
        erect = [i for i, k in enumerate(KEY) if k == 'lower_back']
        take = np.isin(lidx, erect) & lmuscle & ~muscle & np.isin(idx, ids_like('latissimus dorsi|thoracolumbar'))
        idx = np.where(take, lidx, idx); muscle = np.where(take, True, muscle)

    # small enclosed gaps inside one muscle group (patches of tendon, things showing through) join the group
    key_map = np.array(KEY + [None], dtype=object)[idx]
    for k in sorted({k for k in KEY if k}):
        group = (key_map == k) & muscle
        if not group.any(): continue
        lab, n = ndi.label(ndi.binary_fill_holes(group) & ~group)
        if not n: continue
        sizes = ndi.sum_labels(np.ones_like(lab), lab, range(1, n + 1)) / PX ** 2
        fill = np.isin(lab, [j + 1 for j, a in enumerate(sizes) if a <= POCKET])
        if not fill.any(): continue
        near = ndi.distance_transform_edt(~group, return_distances=False, return_indices=True)
        idx[fill] = idx[near[0][fill], near[1][fill]]; muscle[fill] = True
        print(f'  {view}: filled {int((sizes <= POCKET).sum())} gaps in {k}, {sizes[sizes <= POCKET].sum():.0f} sq units; kept {[round(a) for a in sizes if a > POCKET]}')
    body = idx >= 0
    zone = plain_zones(idx)
    shapes, other, detail = [], [], []
    counts, whole = {}, {}   # whole: the pixels of a muscle, and of each of its parts, on one side, for its overall outline
    for i in np.unique(idx[body]):
        own = idx == i
        key = KEY[i]
        if HARD[i]: continue
        belly, tendon = split_tissue(own, muscle, OPENING.get(key, 3))
        if key in SKIP[view]: belly, tendon = np.zeros_like(own), own
        for part, is_muscle in ((belly & ~zone, True), (tendon & ~zone, False)):
            side = split_sides(part)
            if not side: continue
            region = key if is_muscle else None
            pk = part_of(region, NAMES[i]) if region else None
            for piece, pk in (cut_parts(region, NAMES[i], part, pk) if region else [(part, pk)]):
                polys = trace(piece, (8 if region == 'lower_back' else MIN_REGION) if region else MIN_DETAIL)
                if not polys: continue
                (shapes if region else other if is_muscle else detail).append((region, side, polys, pk))
                if region:
                    counts[region] = counts.get(region, 0) + 1
                    for k in {(region, None, side), (region, pk, side)}: whole[k] = whole.get(k, False) | piece
    # The overall outline of a muscle, and of each part: one line round all of its structures, with
    # the seams and the narrow gaps between them closed. The page draws it round what is selected.
    outlines = []
    for (key, pk, side), mask in sorted(whole.items(), key=lambda kv: (kv[0][0], kv[0][1] or '', kv[0][2])):
        rows, cols = np.where(mask.any(1))[0], np.where(mask.any(0))[0]
        sl = np.s_[max(rows[0] - 3 * JOIN, 0):rows[-1] + 3 * JOIN + 1, max(cols[0] - 3 * JOIN, 0):cols[-1] + 3 * JOIN + 1]
        joined = np.zeros_like(mask); joined[sl] = ndi.binary_closing(mask[sl], DISK(JOIN))
        polys = trace(joined & ~zone, MIN_REGION, hole_area=1e9)
        if polys: outlines.append((key, side, polys, pk))
    hard = body & HARD[np.maximum(idx, 0)] & ~zone
    bone = trace(hard, MIN_DETAIL)
    sil = trace(ndi.binary_closing(body, iterations=3), 50, hole_area=6)
    views[view] = dict(shapes=shapes, other=other, detail=detail, bone=bone, sil=sil, outlines=outlines)
    missing = [k for k, _ in REGIONS if k not in counts]
    print(view, 'regions', counts, '| not visible:', missing, '| other muscles', len(other), 'tendons', len(detail), 'bone outlines', len(bone))

def js_list(items):
    return '[\n' + ',\n'.join(items) + '\n  ]'
def view_js(v):
    item = lambda k, s, p, pt: f"    ['{k}', {1 if s == 'half' else 0}, '{encode(p)}'" + (f", '{pt}']" if pt else ']')
    m = [item(*x) for x in sorted(v['shapes'], key=lambda s: s[0])]
    o = [item(*x) for x in v['outlines']]
    part = lambda name, side: encode([p for _, s, ps, _ in v[name] if s == side for p in ps])
    return (f"{{\n    sil: '{encode(v['sil'])}',\n    bone: '{encode(v['bone'])}',\n"
            f"    otherHalf: '{part('other', 'half')}',\n    otherWhole: '{part('other', 'whole')}',\n"
            f"    detailHalf: '{part('detail', 'half')}',\n    detailWhole: '{part('detail', 'whole')}',\n"
            f"    muscles: {js_list(m)},\n    outlines: {js_list(o)},\n  }}")

TEMPLATE = open(__file__.replace('trace.py', 'body.template.js')).read()
js = TEMPLATE.replace('/*FRONT*/', view_js(views['front'])).replace('/*BACK*/', view_js(views['back']))
open(out_js, 'w').write(js)
print('wrote', out_js, len(js), 'bytes')

# Shading layer: the white render, lifted so that lit surfaces leave the colour under them unchanged.
img = os.path.join(os.path.dirname(os.path.abspath(out_js)), 'img')
os.makedirs(img, exist_ok=True)
for view in ('front', 'back'):
    a = np.asarray(Image.open(f'{bake}/shade-{view}.png').convert('RGBA')).astype(float)
    grey, alpha = a[..., 0], a[..., 3]
    lit = np.percentile(grey[alpha > 250], 95)
    g = (1 - SHADE * (1 - np.clip(grey / lit, 0, 1))) * 255
    path = f'{img}/body-{view}.webp'
    Image.fromarray(np.dstack([g, g, g, alpha]).astype('uint8'), 'RGBA').save(path, quality=86, method=6)
    print('wrote', path, os.path.getsize(path), 'bytes')
