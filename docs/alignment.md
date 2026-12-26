# How well do the outside models fit this brain?

Parts from other sources were made on other people's brains. These are the measurements behind placing them in the main one.

## Standard brain space (MNI): Allen, MASSP, cerebellar atlas, HCP1065

The map is an affine fit plus a smooth spline, the same on both sides, in `content/mni-warp.json`. It was fitted on 24 deep shapes, 19 gyri and the cerebellum that both spaces have.

"Held out" is the honest number. The structure is left out, everything else is fitted, and then its distance is measured. Median distance between the two surfaces, in mm:

| Structure | Fitted | Held out |
|---|--:|--:|
| Thalamus | 1.02 | 1.29 |
| Caudate | 1.48 | 1.79 |
| Putamen | 1.06 | 1.72 |
| Pallidum | 1.45 | 1.88 |
| Hippocampus | 1.03 | 1.39 |
| Amygdala | 0.80 | 1.68 |
| Corpus callosum | 1.43 | 1.88 |
| Fornix | 1.53 | 1.71 |
| Optic tract | 1.05 | 1.89 |
| Ant commissure | 0.52 | 1.66 |
| Third ventricle | 1.06 | 1.46 |
| Fourth ventricle | 0.85 | 1.21 |
| Lateral ventricle | 1.39 | 1.44 |
| Sup colliculus | 0.36 | 0.60 |
| Inf colliculus | 0.61 | 1.06 |
| Aqueduct | 0.54 | 2.14 |
| Lgb | 0.83 | 1.82 |
| Mgb | 0.40 | 0.79 |
| Mamillary | 0.44 | 1.04 |
| Scp | 0.79 | 1.14 |
| Olive | 0.75 | 1.52 |
| Pons | 1.14 | 1.70 |
| Medulla | 1.47 | 1.94 |
| Midbrain | 1.03 | 1.19 |

- Median over all structures when held out: **1.6 mm**.
- The ends of long shapes can be 5 mm off or more. Fornix, optic tract, corpus callosum and medulla look worst there, partly because the two sources stop them at different places.
- The map never folds: checked at 22,610 points.
- The red nucleus and habenula of Z-Anatomy did not agree with the rest (6 and 8 mm off), so they were left out and replaced. Allen and MASSP, made separately, put the red nucleus within 0.4 mm of each other, and the habenula within 1.4 mm.
- `docs/placement.md` checks that each nucleus sits inside its parent. The low scores there belong to pieces that lie along the edge of the parent.

The fitting itself was done once with a separate script. The build only applies the result.

## Others

- **Cortex** (Brain for Blender): median 1.2 mm from Z-Anatomy's edited copy, on nine regions.
- **BodyParts3D** (internal capsule, interventricular foramen): median 0.5 to 0.85 mm on five structures, 95% within 1.8 mm.
