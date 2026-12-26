# NeuroAtlas

A private 3D trainer for the human nervous system. Work in progress: checkpoint 1 of 6, the 3D assets. There is no app to run yet.

## Commands

```
npm install
npm run assets:fetch     # download the source models into raw/ (about 110 MB, only needed to rebuild)
npm run assets           # rebuild public/assets from raw/ and content/units
npm run check:visible    # draw every part in a real browser and count its visible pixels
```

`node scripts/build-assets.mjs --sizes` is a quick triangle and size check that leaves `public/assets` alone.

## Add or change a unit

Each unit is one file in `content/units/`. A part needs a standard name, its code from `content/terms.json` (`ta`), a level (1 Basics, 2 Detailed, 3 Advanced) and its meshes:

- `src`: exact source names, without `.l` or `.r`
- `group`: everything under a source group
- `subtree`: a mesh and all its branches
- `except`: names to leave out of a group or subtree

Optional: `syn` (accepted answers), `note`, `path` (place in the tree), `cam` (view direction), `focus` (height range in cm to frame), `taName` (why the shown name differs from the bare term).

Then run `npm run assets`. It stops with a list if a part has no mesh, a mesh has no part, a name is not the standard term, two parts share a name in one unit, or a size limit is passed.

See `GAPS.md` for what is missing, `DECISIONS.md` for choices made, and `docs/asset-sizes.md` for sizes.

## Sources and licenses

- **Z-Anatomy** nervous system model, CC BY-SA 4.0. https://github.com/LluisV/Z-Anatomy. Simplified, renamed and split into units here. The files made from it stay under CC BY-SA 4.0.
- **Human Reference Atlas, Allen brain (male), v1.3**, CC BY 4.0. https://3d.nih.gov/entries/20960. Based on the Allen Human Reference Atlas 3D, 2020. Simplified here, and only some structures are used.
- **Z-Anatomy** visceral model (pituitary and pineal gland only), CC BY-SA 4.0. Same repository.
- **Human Reference Atlas, male spinal cord, v1.3**, CC BY 4.0. https://github.com/hubmapconsortium/ccf-releases. Segment borders re-cut here.
- **Brain for Blender** by Anderson Winkler, CC BY-SA 3.0. https://brainder.org/brain-for-blender. Cortex regions after Destrieux et al. 2010, NeuroImage 53:1-15. Blended, moved and simplified here.
- **BodyParts3D**, Copyright 2008 Life Science Integrated Database Center, licensed under CC Attribution-Share Alike 2.1 Japan. Internal capsule and interventricular foramen, moved and simplified here.
- **Names:** Terminologia Anatomica, 2nd edition (2019) and 1998 edition, FIPAT. https://fipat.library.dal.ca
