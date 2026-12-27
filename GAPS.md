# Gaps

What the app cannot show or quiz, and why. Nothing here is guessed at in the app.

## Filled from other open sources

Everything below now sits in the **one main brain**. There is no separate second or third model any more.

| Gap in the Z-Anatomy nervous system file | Filled from |
|---|---|
| Front of the cingulate gyrus, insula, subcallosal area, inferior temporal sulcus, sulcus of the corpus callosum, transverse temporal sulci | Brain for Blender (one real person, both hemispheres) |
| Pituitary gland (both lobes), pineal gland | Z-Anatomy visceral file, same body |
| Internal capsule, interventricular foramen | BodyParts3D |
| Substantia nigra, red nucleus, subthalamic nucleus, nucleus accumbens, septal nuclei, habenula, claustrum, segments of the globus pallidus, parts of the caudate and lateral ventricle, nuclei of the thalamus, amygdala and hypothalamus, pretectum, basilar part and tegmentum of the pons, tegmentum of the midbrain | Allen human brain atlas, original half-millimeter scan |
| Periaqueductal gray, ventral tegmental area, raphe nuclei, pedunculopontine nucleus, basal nucleus, dentate gyrus, subiculum, CA1 to CA3 | MASSP 2.0, 50 people at 7 tesla |
| Dentate, emboliform with globose, and fastigial nuclei | Diedrichsen cerebellar atlas, 23 people |
| Medial lemniscus, middle and inferior cerebellar peduncles, and 24 more white matter tracts | HCP1065 fiber paths, 1,065 people |
| Locus coeruleus, parabrachial nuclei, reticular formation of the midbrain, rostral pontine reticular nucleus, laterodorsal tegmental nucleus | Harvard Ascending Arousal Network Atlas 2.0 |
| Lateral and spinal lemniscus, medial and posterior longitudinal fasciculi, central tegmental tract | HCP842 fiber paths, 842 people |
| Spinal cord segments C1 to S5 | Main body's own cord, divided in the proportions of the Human Reference Atlas cord |

## No open source found

- **Phrenic nerve and the rest of the cervical plexus.** The groups exist in Z-Anatomy but are empty, also in its newer release. The other models found online are commercial, or drawn by hand and marked approximate.
- **Medial and lateral cords of the brachial plexus.** The source runs the divisions straight into the arm nerves, so cutting out the cords would be a guess.
- **Inferior gluteal nerve** and the **lumbosacral trunk.**
- **Trigeminal ganglion** and the small parasympathetic ganglia of the head.
- **Cranial arachnoid, pia and dura**, apart from the falx and tentorium.
- **Coccygeal segment of the cord.** The cord model stops at S5.
- **Spinal nerves one by one**, and **branches of the vagus and sympathetic trunk**. Each is one mesh.
- **Compact and reticular parts of the substantia nigra**, separately.

## Partly filled

- **Reticular formation:** the midbrain part and the upper pontine nucleus are in. The lower pons and the medulla have no open model, so there is no single "reticular formation" part.
- **Lateral lemniscus:** drawn from the lower pons up. The source path runs on into the medulla, where this tract does not go, so I cut it there.
- **Rubrospinal tract in the brainstem:** the HCP842 atlas has a path for it, but I have not checked or added it. The spinal cord part is in unit 7.

## In a source but not quizzed

| Piece | Why |
|---|---|
| Frontomarginal, transverse frontopolar and subcentral gyri, polar part of the superior temporal gyrus on its own, middle frontal, suborbital, first intermediate, anterior occipital and transverse collateral sulci | They are drawn, but the international term lists have no name for them |
| Dorsal and mid parts of the cingulate gyrus | Same reason. They are quizzed together as the cingulate gyrus |
| Frontal aslant, parietal aslant and middle longitudinal tracts | No standard term. Not drawn |
| HCP "extreme capsule" and "reticular tract" | The bundles are not the same thing as the standard terms. Not drawn |
| Z-Anatomy `Sympathetic nerves` | Lumps short branches along the trunk |
| Inner closing surface of each hemisphere | Not a structure. It covers the place where the cortex ends |

## Shown, with a limit

- **Placement of the filled-in deep parts:** they come from other people's brains and are fitted to this one. Expect them to be 1 to 2 mm off, and up to about 5 mm at the ends of long thin shapes. See `docs/alignment.md` and `docs/placement.md`.
- **Averages:** the MASSP, cerebellar nuclei and tract shapes are averages over many people, so they are smoother than one real brain. The fastigial nucleus varies so much that its place is approximate.
- **Tracts:** diffusion scans show where fibers run together. They cannot show single fibers, exact endings, or direction. The medial lemniscus and the dentatothalamic tract are cut at the thalamus, because the source paths run on into the cortex.
- **Left and right:** the cortex, tracts, and averaged nuclei have two different halves. The rest is one side mirrored.
- **Cranial nerve nuclei in the brainstem and tracts in the cord** are still simplified shapes from Z-Anatomy. No open scan shows them one by one.
- **Nerve roots** leave the cord level with their vertebrae. In a real body the lower roots slope down, because the cord is shorter than the spine. The segments are placed correctly, so they do not line up with these roots.
- **Cingulate sulcus:** only its marginal branch is separate. The rest is part of the cingulate gyrus piece.
- **Paracentral lobule:** one piece, counted with the frontal lobe, although its back half is parietal.
- **Subcentral gyrus:** it joins the frontal and parietal lobes at their lower edge. It is counted with the frontal lobe and has no quiz question of its own.
- **Lunate, transverse occipital and long insular pieces** each include a small neighbor. The note on the part says which.
- **Cuneate fasciculus:** stops about 10 cm down the cord in the source.

## Content

All 446 parts have a card. 439 are checked against the sources they name.

**Not verified (7):** I found no open source for what these do. Their cards say so in the app, and the function steps never ask about them. Their names and places are still practiced.
straight gyrus, claustrum, tail of caudate nucleus, alveus, intermediomedial nucleus, spinal reticular process, inferior lateral brachial cutaneous nerve.

**Verified, but left out of the function steps (9):** no function of their own that a question could be about.
lentiform nucleus, head and body of caudate nucleus, basomedial amygdaloid nucleus, posterior cochlear nucleus, lunate sulcus, and the anterior, lateral and posterior fasciculus proprius.

**Many similar neighbors:** single cord segments and small finger and toe branches differ mainly in the patch of skin or the muscles they serve, so their function lines are close to each other. The quiz never offers two that could both be right.
