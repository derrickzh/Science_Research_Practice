# Decisions

## Track it down: function, place, name

**It is the last step of every unit, after Put it together.** It gives the least help of all: a line about a function, a plain model and an empty box. Place and function are still learned apart first.

**A miss at the place does not end the question.** The right part lights up and its name is still asked, because finding and naming are different things to know. The part passes only when both were right the first time.

**A part that also fits the line costs nothing.** Some functions are shared. The app says that the part fits too and asks to keep looking.

**What a wrong click says to the reviews.** It cannot show whether the function or the place was missing. The function comes back, because that was the question. The place keeps its own record.

**The view is the one from Find it.** Buried parts need their cover removed to be clickable at all, so an opened-up view does hint at the area.

## Checkpoint 4: front page, plan, memory, motivation

**All steps are in the plan, unit by unit.** Units with fewer than seven parts at your level take turns step by step, so a two-question round leads straight into the next one. The units you pick in Setup come first.

**Only time spent on questions counts as study time.** It is added up from the answers, and a question stops counting after 60 seconds without input. Browsing in Explore does not count, because looking around is not the same as recalling.

**Memory keeps three records per part:** name, place and function. Each has its own review date from `ts-fsrs`. If a part comes up more than once in a day, the worst answer counts, because a right answer seconds after seeing the name proves little. A hint or a shown answer counts as not known.

**Reviews come ten at a time**, due ones before new steps. When more are due than fit into the day, the rest move to the following days. Nothing piles up on one day.

**Mastered means named in Test it on two different days.** Naming a part in a review or in the Daily 10 counts too, since it is the same question. Mastery does not lapse. Forgetting shows up as a review instead.

**The Daily 10 is fixed at your first look of the day** and built from what you knew before that day. Only the first time through counts. A repeat is for practice.

**Streak.** A day counts at the minutes goal or a finished Daily 10. One missed day per week, Monday to Sunday, is covered by the freeze without asking. Changing the goal does not change past days.

**Target date.** The last days before it are kept for review. If the minutes are not enough, Today says so and offers the number that would be. If no number would do, it says that.

**The front page and Setup show once, also for someone who already has progress.** The logo leads back to the front page. Everything can be skipped and changed later.

**"Your brain so far" has two pictures**, one from outside and one seen through the cortex, since the deep parts would never show on one. Each piece shows the smallest part it belongs to at your level. The numbers stand below, so color is never the only sign.

## Sharing by link

**No picture formats the host cannot review.** claude.ai refused to share the page because three.js carries a tiny AVIF test image in its loader. The models have no pictures, so the build removes that test, and `npm run page` stops if such a format ever comes back.

**Credits are in the app after all.** The brief said none were needed, because the app was private. Once others can open it, the CC BY, CC BY-SA and Allen Institute licenses ask for visible credit, and two sources allow non-commercial use only. So the front page has a small Credits link (`content/credits.json`).

**Visitors see the app, never my progress.** Progress sits under each signed-in person's own id. Someone who is not signed in gets a fresh start, saved in their own browser.

## Checkpoint 3: all units

- **Start screen:** a list of the 13 units beside a light model of the whole body. This is a plain list for now. Home with the daily plan comes in checkpoint 4.
- **A part belongs to one unit,** but Explore can show other layers. Clicking a part of another unit shows its card. A double-click, or the button on the card, opens its unit.
- **In its own layer a unit stands alone.** Some units show the same place in different detail, such as the thalamus and its nuclei, so showing both would put one inside the other.
- **Small units at Basics:** the deep nuclei have 2 Basics parts, the cord segments 4 and the tracts 5. Those rounds are shorter than 7, because adding harder parts would break the level I chose. Match and the quiz borrow extra pairs and wrong answers from the next level.
- **Find it, large parts:** the whole unit is shown from the side where the part can be seen. Small parts get a closer picture that leans toward the middle, so the target is not simply in the center.
- **Color groups** are in `content/groups.json`. Cranial nerves are grouped by senses, movement or both, tracts by what they join.
- **Card sources:** OpenStax *Anatomy and Physiology 2e*, OpenStax *Introduction to Behavioral Neuroscience*, and open-access papers. A claim that no source supported was reworded or dropped.
- **Visibility check in the app:** at least 400 visible pixels on a laptop and 300 on a phone, 35% of the outline showing, and 120 pixels in Find it. In the cut spinal cord only the pixels count, because most of a tract is inside the block.
- **Tree names** use US spelling (gray), like the rest of the app.

## The private page and the app

- **Where it runs:** a private page on claude.ai, which only my account can open. It gives one link for Mac and iPhone and keeps progress in step, without a server or login of our own. Public hosting would have needed one or the other.
- **Models as JSON there:** that host does not serve `.glb` files, so `npm run page` wraps each model in a JSON file. The local app uses the plain files.
- **What is shared between devices:** answers, finished rounds, level and flashcard side. Theme and sound stay per device.
- **How it merges:** each device only adds to its own log, and the logs are joined. Nothing is overwritten when two devices were both offline.
- **Copies:** saving to and loading from a file was planned for later and came forward, because it is also how old progress moves to the page.

## Naming without clues

You were getting names right from their first letters, without knowing the structure. So no step shows a letter of a name any more, or how many words or letters it has.

**Learn it replaces Fill it in.** Every part starts lit with an empty box, new ones too, so you always try before you see a name. For a new part that first guess is free: a miss shows the name and costs nothing, and the part is asked again after others have come in between. If you can already name it, it passes at once. The order cannot be guessed. A miss shows the answer, and the part comes back later in the round. Three misses leave it for another round. Rounds have seven parts, because a part you do not know takes two turns.

**Test it shows only the lit structure** and an empty box.

**Place and function are learned apart.** For one version, Learn it also showed what a part does, and Test it offered it as help. You found it hard to remember both at once, so the naming steps now say nothing about function. It has its own steps: Flashcards, Function quiz and Match. Progress in Learn it carries over, because those names were still typed without letters.

**Put it together comes last** and joins the two, as you suggested. A part lights up, you name it with no clues, and then choose what it does from four options. It passes only when both were right the first time. The function is asked after the name, so it cannot give the name away. Nothing is locked, but the unit page suggests this step only once the others are done.

**Where it sits.** Small parts are shown close up, which hides where they are. Both naming steps add a small picture of the whole brain, or the whole unit further down the body, with a ring around the part. The preview of the next part stays in Test it, except on a phone when there is no room for both.

**Short names and abbreviations need Enter.** Otherwise the first letters of a wrong answer could pass: "ac" of "accumbens" was enough for the anterior commissure. A test types every name in the atlas letter by letter to check this.

**The function quiz gives no letters either.** If you type another structure that fits the line, that is not a mistake: the one that was meant lights up on the model.

**Old passes in Fill it in and Test it do not count.** They were earned with letter clues. The answers stay in the log and in saved copies. Flashcards, Find it, Function quiz and Match keep their progress.

**Installing sits on the front page.** In the Claude desktop app, a button there makes NeuroAtlas an app with its own window and icon. A separate Mac program was considered and left out: it would not share progress with the phone, and without a paid Apple developer account macOS would warn about it.

## Function steps

**Function steps sit between the place steps:** Learn it, Flashcards, Find it, Function quiz, Test it, Match. Each keeps its own progress, so knowing a name is never counted as knowing a function. This brings part of the function mode from checkpoint 5 forward; answering by clicking the model and the pathways are still to come there.

- **Flashcards:** a card must be flipped before you can say you know it.
- **Function quiz:** starts with four choices. After a right answer, the same part comes back in a harder form, up to typing the name from memory, sometimes from what happens when it is damaged.
- **Match:** six pairs, timed. A retry is filled up to six, because one or two pairs would answer themselves.

**No trick questions.** Every quiz line is taken from a checked card and lists the other structures it could also describe. Those are never offered as wrong answers, and typing one is not a mistake.

**Lentiform nucleus is not in the function steps.** The name describes a shape, not a function.

## Checkpoint 2: deep brain and limbic, playable

**A round starts from what you have not passed.** New parts first (easiest level first), then ones missed last time, then those not seen for longest. Ten parts by default, never fewer than seven unless you are retrying misses.

**What counts as passed.** Correct with no hint, no shown answer and no wrong try. In Learn it, a part passes when it is named without help after something else was on screen. A hint or a shown answer counts as not known, as you asked.

**Typos.** One slip is forgiven in names of seven letters or more, and the correct spelling is shown. A slip that turns a word into another real anatomical word is never forgiven, whichever structure it belongs to. The test suite checks this against every name in the atlas.

**Answers are taken as soon as the name is complete.** No Enter needed, except for names under five letters. The results screen ignores Enter for its first 0.9 seconds, so a habitual Enter does not skip it.

**Keys.** `Tab` shows the answer in the answer box, as you asked, so `Shift+Tab` is the way out of the box by keyboard. In Find it, the arrow keys step through the structures and Enter picks one.

**Find it shows the next name, not a picture.** A picture of the next target would give the answer away. Its view is also wider and off-center, so the target is not simply whatever is in the middle.

**Models start in the middle.** Every screen first shows the whole model, centered in the space that panels leave free. Before, practice and the cards aimed at the lit part alone, so the rest of the model ended up to one side or cut off. A part that would be too small that way is shown closer, and the picture is then moved so that the model still fills it. How much closer is measured, not guessed: `npm run closeness` tries each part at both screen sizes and writes `content/closeness.json`. Three parts deep in the temporal lobe and the smallest cord tracts have a close-up of their own, because the wider view hides them or makes them too small.

**Zoom buttons.** Plus and minus work on every model, and a third button brings back the first view. Zooming in moves toward the lit part, so it does not slip out of the picture. In Find it, it goes straight ahead, because the place is the answer. The buttons leave the cursor in the answer box.

**Reading the model directly.** On Home, the unit pages and in Explore, pointing at a part shows its name and function beside the mouse. A click or a tap keeps them open until I close them or choose another part. While one part stays open, the mouse can still read others. A tap that hits nothing, a drag and a pinch change nothing, so a selection is not lost by accident. A finger may miss a thin nerve by 14 pixels, a mouse by 4. On Home the light model has only eight big pieces; their one-line functions are in `content/body.json`, with the OpenStax sections they were checked against.

**No names during questions.** Practice does not show names or functions on pointing or tapping, because that would answer the question.

**Thin nerves forgive a near miss.** In Find it, some nerves are only two or three pixels wide. In the nerve units a click within 5 pixels, or a tap within 12, counts as on the nerve. Elsewhere this only applies when the click hits nothing, so a neighbor is never taken for the right answer.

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
