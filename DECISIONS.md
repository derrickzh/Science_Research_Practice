# Decisions

## Checkpoint 1, second pass: accuracy, missing pieces, names

**One naming standard.** Every name shown is the English term from *Terminologia Anatomica 2* (TA2, 2019), in US spelling. Where TA2 has no term, the 1998 edition (TA98) is used. If neither has one, the piece is drawn but not quizzed. Each part carries its code and Latin name in `parts.json`. The common names, such as amygdala, fusiform gyrus or cerebral aqueduct, stay as accepted answers. The build fails if a name does not match its code. A few terms are bare in the lists ("trunks"), so the part spells out the owner and says so in `taName`. The segments of the cord are numbered members of a standard series.

**The cortex was replaced.** Z-Anatomy's cortex is an edited copy of the left hemisphere of Brain for Blender, mirrored to make the right one, with pieces missing. That is where the cingulate hole came from. The build now starts from the original: both hemispheres, all 75 regions, halfway between the outer and the white matter surface so sulci stay open. A fitted transform places it in the body. On nine test regions it lies a median 1.2 mm from Z-Anatomy's version. The halves are moved 1.2 mm apart from the midline each, so they do not cut into each other.

**Deep structures were checked against BodyParts3D.** I fitted that model to the body and compared each deep shape with its nearest neighbor. Nearly all matched under the same name, most within 1 to 2 mm. The errors found:

| Source label | What it really is | Fix |
|---|---|---|
| `Septal nuclei` | Lamina terminalis (0.2 mm apart) | Relabeled. The septal nuclei now come from the second model |
| `Lentiform nucleus` | A shell shaped like the internal capsule | Dropped. The part uses the putamen and globus pallidus |
| `Superior colliculus`, `Inferior colliculus` | Colliculus plus its brachium | Split into two parts each |
| `Hypothalamus` | Includes the tuber cinereum | Tuber cinereum is now also its own part |
| `Olfactory nerve (I)` | Nerve strands, olfactory bulb and olfactory tract together | Split into three |
| `Inferior temporal sulcus`, `Paracentral sulcus` | A collateral sulcus and a frontal sulcus | Replaced with the new cortex |

**Lateral occipitotemporal gyrus** is the standard name used for the fusiform gyrus. Older books draw the borders differently, so "fusiform gyrus" is also accepted.

**Cord segments were cut again.** Their edges were ragged steps in the source. The levels are the same, but each border is now a flat cut. They stay a separate model, because that body is not the main one.

## Checkpoint 1: assets

**Names corrected against the shape.** I rendered the meshes and compared each doubtful label with where it sits. The source name stays in `parts.json`, and the note shows on the card.

| Source name | Shown as | Why |
|---|---|---|
| `Sensory root of trigeminal nerve` | Sensory nuclei of trigeminal nerve | A column inside the brainstem from midbrain to upper cord, colored as a nucleus in the source |
| `Motor root of trigeminal nerve` | Motor nucleus of trigeminal nerve | A small oval inside the pons, beside that column |
| `Superior subscapular nerve` | Superior subscapular nerve | Filed under the lumbar plexus by mistake. It is at the shoulder |

**The HRA file came from GitHub, not NIH.** This environment blocks `3d.nih.gov`. The same model, HRA v1.3, is in the HuBMAP consortium's own release repository.

**The second brain is not merged.** I did not try to align the two brains. They differ in shape, and a small error would put a nucleus in the wrong place.

**HRA left and right come from position.** Its L and R tags are mirrored relative to its axes. The two halves mirror each other, so nothing is lost.

**A part can use many meshes, and share them.** Lobes, the vermis, the lentiform nucleus and whole nerves are sets.

**Main arm nerves light up with their branches.** Median, ulnar, radial, axillary and musculocutaneous include every branch. The branches are also parts of their own at higher levels. The sciatic nerve does not include the tibial or common fibular, which are separate Basics parts.

**The cord is cut across at the neck.** Tracts only make sense in cross-section, so the cord is sliced and capped, seen from above with posterior at the top.

**Medial views hide the right half,** like a textbook midsagittal section.

**Two extra groups.** Spinal roots, intercostal nerves and the sympathetic trunk are in the spinal cord unit. Units 11 and 12 hold the second and third models.

**Thin nerves are thickened on screen** in the viewer. The geometry is not changed.

**Built assets are in git** (about 4 MB), so the app runs without the raw files.
