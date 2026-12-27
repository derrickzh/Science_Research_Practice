# Decisions

## Fill it in, and the function steps

**Fill it in replaces Type it.** You asked for blanks with only the first letter of each word, instead of a faint name to copy. The letters already shown can be typed or skipped. Because the name is now hidden, this step has a hint and "show answer", and a round only counts a part when you filled it in without them. Parts passed in the old version still count.

**Test it is unchanged.** It gives only the very first letter of the whole name, and does not check letter by letter.

**Function steps sit between the place steps:** Fill it in, Flashcards, Find it, Function quiz, Test it, Match. Each keeps its own progress, so knowing a name is never counted as knowing a function. This brings part of the function mode from checkpoint 5 forward; answering by clicking the model and the pathways are still to come there.

- **Flashcards:** a card must be flipped before you can say you know it.
- **Function quiz:** starts with four choices. After a right answer, the same part comes back in a harder form, up to typing the name from memory, sometimes from what happens when it is damaged.
- **Match:** six pairs, timed. A retry is filled up to six, because one or two pairs would answer themselves.

**No trick questions.** Every quiz line is taken from a checked card and lists the other structures it could also describe. Those are never offered as wrong answers, and typing one is not a mistake.

**Lentiform nucleus is not in the function steps.** The name describes a shape, not a function.

## Checkpoint 2: deep brain and limbic, playable

**A round starts from what you have not passed.** New parts first (easiest level first), then ones missed last time, then those not seen for longest. Ten parts by default, never fewer than seven unless you are retrying misses.

**What counts as passed.** Correct with no hint, no shown answer and no wrong try. In Fill it in, one slipped key is forgiven. A hint or a shown answer counts as not known, as you asked.

**Typos.** One slip is forgiven in names of seven letters or more, and the correct spelling is shown. A slip that turns a word into another real anatomical word is never forgiven, whichever structure it belongs to. The test suite checks this against every name in the atlas.

**Answers are taken as soon as the name is complete.** No Enter needed. The results screen ignores Enter for its first 0.9 seconds, so a habitual Enter does not skip it.

**Keys.** `Tab` shows the answer in the answer box, as you asked, so `Shift+Tab` is the way out of the box by keyboard. `?` gives the next letter. In Find it, the arrow keys step through the structures and Enter picks one.

**Find it shows the next name, not a picture.** A picture of the next target would give the answer away. Its view is also wider and off-center, so the target is not simply whatever is in the middle.

**Amber means the active structure and nothing else.** Buttons are black or white. Right and wrong always come with an icon and words, and missed questions in the progress track have a dashed outline.

**The faint brain is a smoothed outline.** A see-through folded cortex was unreadable, so the faint setting uses a closed, smooth shell made from the same cortex. It is scenery: it is never quizzed and cannot be clicked. The solid setting shows the real cortex.

**Clicking selects, double-clicking goes there.** A click on the model never moves the camera. The tree, search and links do.

**Cards.** A card is marked verified only after I found its statements in the full text of the source: the OpenStax book, or an open paper listed on the card. Reading a search summary does not count. Statements about where a part sits were also checked against the model. Twelve cards were rewritten this way, because the first drafts said more than the sources did.

**Last brainstem pieces.** Five nuclei come from the Harvard arousal atlas and five tracts from the HCP842 atlas. Each shape is drawn so that its volume matches the source. Dryad blocks automated downloads, so the arousal atlas comes from its authors' own copy on Zenodo.

**Locus coeruleus is listed as "Caerulean nucleus"**, its name in the 2019 standard. Typing "locus coeruleus" or "LC" counts as correct. Likewise "laterodorsal tegmental nucleus" is listed as "Lateroposterior tegmental nucleus".

## Checkpoint 1, third pass: one brain, scan data, full detail

**The deep brain is now in the main brain.** Your brief said not to merge the second brain unless the alignment is proven. It now is: I fitted standard brain space (MNI) to this brain with a smooth warp based on 24 deep shapes, 19 gyri and the cerebellum. When a structure is left out of the fit, it still lands a median 1.6 mm from its true surface. Details in `docs/alignment.md`. Units 11 and 12 are no longer separate models.

**Scan data instead of cut-down meshes.** The Human Reference Atlas version of the Allen brain had already been reduced by its publisher (the substantia nigra had 118 triangles). The shapes now come from the original half-millimeter label volume.

**Two Z-Anatomy shapes were wrong and are replaced.** Its red nucleus is a plain capsule about 6 mm from where the other structures say it should be. The Allen and MASSP atlases agree with each other on that nucleus to 0.4 mm. Its "habenula" is a midline piece, where the habenular commissure runs.

**The lateral ventricle** now comes from the scan in five parts, so two versions don't overlap.

**New unit 13, White matter tracts.** Only bundles with a standard term. A tract's surface encloses the space where enough of its traced fiber paths run together.

**Triangle limit raised from 500,000 to 1.6 million in total.** You asked for no simplifying where possible. Every unit file is still under your 1.5 MB, and units load one at a time, so the total matters less than the size of each unit. Very fine source meshes are still reduced, with an error cap of 0.1 to 0.3 mm for most parts, more for long nerves and cortex. If a phone struggles at checkpoint 6, this is the first number to lower.

**Cord segments** use the main body's cord. The length of each segment comes from the Human Reference Atlas cord.

**Private use matters here.** The cerebellar atlas is non-commercial, and the Allen atlas has its own terms of use. Both are fine for a private tool, but not for a product.

## Checkpoint 1, second pass: accuracy, missing pieces, names

**One naming standard.** Every name shown is the English term from *Terminologia Anatomica 2* (TA2, 2019), in US spelling. Where TA2 has no term, the 1998 edition (TA98) is used. If neither has one, the piece is drawn but not quizzed. Each part carries its code and Latin name in `parts.json`. The common names, such as amygdala, fusiform gyrus or cerebral aqueduct, stay as accepted answers. The build fails if a name does not match its code. A few terms are bare in the lists ("trunks"), so the part spells out the owner and says so in `taName`. The segments of the cord are numbered members of a standard series.

**The cortex was replaced.** Z-Anatomy's cortex is an edited copy of the left hemisphere of Brain for Blender, mirrored to make the right one, with pieces missing. That is where the cingulate hole came from. The build now starts from the original: both hemispheres, all 75 regions, halfway between the outer and the white matter surface so sulci stay open. A fitted transform places it in the body. On nine test regions it lies a median 1.2 mm from Z-Anatomy's version. The halves are moved 1.2 mm apart from the midline each, so they do not cut into each other.

**Deep structures were checked against BodyParts3D.** I fitted that model to the body and compared each deep shape with its nearest neighbor. Nearly all matched under the same name, most within 1 to 2 mm. The errors found:

| Source label | What it really is | Fix |
|---|---|---|
| `Septal nuclei` | Lamina terminalis (0.2 mm apart) | Relabeled. The septal nuclei now come from the Allen atlas |
| `Lentiform nucleus` | A shell shaped like the internal capsule | Dropped. The part uses the putamen and globus pallidus |
| `Superior colliculus`, `Inferior colliculus` | Colliculus plus its brachium | Split into two parts each |
| `Hypothalamus` | Includes the tuber cinereum | Tuber cinereum is now also its own part |
| `Olfactory nerve (I)` | Nerve strands, olfactory bulb and olfactory tract together | Split into three |
| `Inferior temporal sulcus`, `Paracentral sulcus` | A collateral sulcus and a frontal sulcus | Replaced with the new cortex |

**Lateral occipitotemporal gyrus** is the standard name used for the fusiform gyrus. Older books draw the borders differently, so "fusiform gyrus" is also accepted.

**Cord segments were cut again.** Their edges were ragged steps in the source. The levels are the same, but each border is now a flat cut. (Third pass: they now sit in the main body.)

## Checkpoint 1: assets

**Names corrected against the shape.** I rendered the meshes and compared each doubtful label with where it sits. The source name stays in `parts.json`, and the note shows on the card.

| Source name | Shown as | Why |
|---|---|---|
| `Sensory root of trigeminal nerve` | Sensory nuclei of trigeminal nerve | A column inside the brainstem from midbrain to upper cord, colored as a nucleus in the source |
| `Motor root of trigeminal nerve` | Motor nucleus of trigeminal nerve | A small oval inside the pons, beside that column |
| `Superior subscapular nerve` | Superior subscapular nerve | Filed under the lumbar plexus by mistake. It is at the shoulder |

**The second brain is not merged.** *(Changed in the third pass above: everything is now fitted into one brain, with a measured error.)* I did not try to align the two brains. They differ in shape, and a small error would put a nucleus in the wrong place.

**Left and right come from position, not from source labels**, because some sources tag them the wrong way round.

**A part can use many meshes, and share them.** Lobes, the vermis, the lentiform nucleus and whole nerves are sets.

**Main arm nerves light up with their branches.** Median, ulnar, radial, axillary and musculocutaneous include every branch. The branches are also parts of their own at higher levels. The sciatic nerve does not include the tibial or common fibular, which are separate Basics parts.

**The cord is cut across at the neck.** Tracts only make sense in cross-section, so the cord is sliced and capped, seen from above with posterior at the top.

**Medial views hide the right half,** like a textbook midsagittal section.

**Two extra groups.** Spinal roots, intercostal nerves and the sympathetic trunk are in the spinal cord unit. 

**Thin nerves are thickened on screen** in the viewer. The geometry is not changed.

**Built assets are in git** (about 4 MB), so the app runs without the raw files.
