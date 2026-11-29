// Body map outlines, front and back, in a 200 x 445 box (centre line x = 100).
//
// Generated file: do not edit by hand. The outlines are traced from flat renders of the
// Écorché 3D model, one outline per visible muscle, by tools/body/bake.py and trace.py.
// The same scripts write the shading images in img/, which line up with these outlines.
//
// Figure artwork (this file and img/body-*.webp): CC BY-SA 4.0. Traced from Écorché (github.com/Charleeh/ecorche), CC BY-SA 4.0.
// Based on BodyParts3D, © The Database Center for Life Science, CC BY 4.0, and Z-Anatomy by
// Gauthier Kervyn, CC BY-SA 4.0.
//
// Path data is stored in tenths of a unit, as "M x y l dx dy ... z". Shapes flagged 1 lie on the
// image-left half and are mirrored for the other side. A shape of a muscle that the page can show
// in parts names its part last. "muscles" has one shape per structure of the model, so a muscle is
// several shapes; "outlines" has the overall outline of each muscle, and of each part, as one line
// round all of its shapes.
window.WO_BODY = (() => {
  const W = 200, H = 445;

  const FRONT = /*FRONT*/;

  const BACK = /*BACK*/;

  const units = d => d.replace(/-?\d+/g, n => n / 10);
  const mirror = d => d.replace(/M(\d+) (\d+)l([^z]*)z/g, (_, x, y, rest) =>
    `M${W * 10 - x} ${y}l${rest.match(/-?\d+/g).map((n, i) => (i % 2 ? n : -n)).join(' ')}z`);

  const build = v => ({
    sil: units(v.sil),
    bone: units(v.bone),
    other: units(v.otherWhole + v.otherHalf + mirror(v.otherHalf)),       // muscles that are not tracked
    detail: units(v.detailWhole + v.detailHalf + mirror(v.detailHalf)),    // tendons
    shapes: v.muscles.flatMap(([m, half, d, part]) => (half ? [d, mirror(d)] : [d]).map(p => ({ m, d: units(p), ...(part ? { p: part } : {}) }))),
    outlines: v.outlines.flatMap(([m, half, d, part]) => (half ? [d, mirror(d)] : [d]).map(p => ({ m, d: units(p), ...(part ? { p: part } : {}) }))),
  });

  return { W, H, views: { front: build(FRONT), back: build(BACK) } };
})();
