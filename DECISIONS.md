# Decisions

## Checkpoint 1: assets

**Names corrected against the shape.** I rendered the meshes and compared each doubtful label with where it sits. The source name stays in `parts.json`, and the note shows on the card.

| Source name | Shown as | Why |
|---|---|---|
| `Insula (Subcentral gyrus and ant. and post. sulci*)` | Subcentral gyrus | It is on the outer surface, below the central sulcus. The insula is buried and has no mesh here |
| `Sensory root of trigeminal nerve` | Trigeminal sensory nuclei | A column inside the brainstem from midbrain to upper cord, colored as a nucleus in the source |
| `Motor root of trigeminal nerve` | Trigeminal motor nucleus | A small oval inside the pons, beside that column |
| `Superior subscapular nerve` | Upper subscapular nerve | Filed under the lumbar plexus by mistake. It is at the shoulder |

**The HRA file came from GitHub, not NIH.** This environment blocks `3d.nih.gov`. The same model, HRA v1.3, is in the HuBMAP consortium's own release repository.

**The second brain is not merged.** I did not try to align the two brains. They differ in shape, and a small error would put a nucleus in the wrong place.

**HRA left and right come from position.** Its L and R tags are mirrored relative to its axes. The two halves mirror each other, so nothing is lost.

**A part can use many meshes, and share them.** Lobes, the vermis, the lentiform nucleus and whole nerves are sets. The source's own lentiform mesh is dropped, because it is a shell around the putamen and globus pallidus.

**Main arm nerves light up with their branches.** Median, ulnar, radial, axillary and musculocutaneous include every branch. The branches are also parts of their own at higher levels. The sciatic nerve does not include the tibial or common fibular, which are separate Basics parts.

**The cord is cut across at the neck.** Tracts only make sense in cross-section, so the cord is sliced and capped, seen from above with posterior at the top.

**Medial views hide the right half,** like a textbook midsagittal section.

**White matter fills the cortex.** Otherwise the brain is a hollow shell and sulci can be seen from the inside. It is hidden for four deep sulci (`noCore` in the content file).

**Two extra groups.** Spinal roots, intercostal nerves and the sympathetic trunk are in the spinal cord unit. An 11th unit holds the second model.

**Thin nerves are thickened on screen** in the viewer. The geometry is not changed.

**Built assets are in git** (about 4 MB), so the app runs without the raw files.
