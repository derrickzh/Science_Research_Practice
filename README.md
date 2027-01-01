# NeuroAtlas

A private 3D trainer for the human nervous system. Work in progress: checkpoint 4 of 6. All 13 units, 446 parts, can be explored, searched and practiced, with a daily plan, spaced repetition, a Daily 10, streaks and mastery.

Eight steps per unit. Six switch between place and function, one at a time: Learn it, Flashcards, Find it, Function quiz, Test it, Match. Two join them: Put it together goes from the lit place to the name to the function, and Track it down goes from the function to the place to the name. No step gives away letters of a name.

## Run it

```
npm install
npm start
```

This opens the app in your browser. The models are already in the repository, so it needs no internet after `npm install`. Your progress is saved in that browser. Settings (the gear at the top) saves a copy to a file and loads one back.

`npm run page` builds the version that runs as a private page on claude.ai, into `dist-page`, and lists its files. There, progress is also kept in your Claude account, so it follows you between devices.

![Today](docs/checkpoints/4/3-today.png)

## Commands

```
npm test                 # unit tests: answers, rounds, memory, plan, streaks, Daily 10, cards
npm run e2e              # plays full rounds in a real browser, tries every unit, and checks every part can be seen
npm run assets:fetch     # download the source models into raw/ (about 180 MB, only needed to rebuild)
npm run assets           # rebuild public/assets from raw/ and content/units
npm run closeness        # after a rebuild: how close must the view go for small parts?
npm run check:placement  # do the fitted-in parts sit inside the right structures?
npm run check:visible    # draw every part in a real browser and count its visible pixels
```

`node scripts/build-assets.mjs --sizes` is a quick triangle and size check that leaves `public/assets` alone.

## How progress works

Every answer is stored with its day, and everything else is worked out from those answers each time: review dates (`src/logic/memory.ts`, with `ts-fsrs`), the plan (`plan.ts`), streaks and minutes (`streak.ts`), the Daily 10 (`daily.ts`), mastery, XP and achievements (`mastery.ts`). Changing a setting or a rule never touches the answers.

## Add or change a unit

Each unit is one file in `content/units/`. A part needs a standard name, its code from `content/terms.json` (`ta`), a level (1 Basics, 2 Detailed, 3 Advanced) and its meshes:

- `src`: exact source names, without `.l` or `.r`
- `group`: everything under a source group
- `subtree`: a mesh and all its branches
- `except`: names to leave out of a group or subtree

Optional: `syn` (accepted answers), `note`, `path` (place in the tree), `cam` (view direction), `focus` (height range in cm to frame), `taName` (why the shown name differs from the bare term).

Then run `npm run assets`. It stops with a list if a part has no mesh, a mesh has no part, a name is not the standard term, two parts share a name in one unit, or a size limit is passed.

See `GAPS.md` for what is missing, `DECISIONS.md` for choices made, and `docs/asset-sizes.md` for sizes.

A new unit shows up in the app by itself. Give it cards in `content/cards/<unit>.json` (one per part: `what`, `does`, `link`, `clues`, `sources`, `verified`) and colors for the Groups button in `content/groups.json`. A test fails if a part has no card or a unit has no groups. `clues` feeds the function steps: `role` (what it does), optional `harm` (what damage does), each with `fits`, the other parts the line could also describe. Set `verified` to `true` only after checking the text against its source.

## Sources and licenses

- **Z-Anatomy** nervous system model, CC BY-SA 4.0. https://github.com/LluisV/Z-Anatomy. Simplified, renamed and split into units here. The files made from it stay under CC BY-SA 4.0.
- **Allen Human Reference Atlas 3D, 2020**, Allen Institute for Brain Science, Allen Institute terms of use. Ding et al. 2016, J Comp Neurol 524:3127. Copy from https://github.com/frankyeh/data-atlas.
- **MASSP 2.0 younger atlas** by Bazin, Alkemade, Miletic and Forstmann, CC BY 4.0. Copy from TemplateFlow.
- **Cerebellar atlas** by Diedrichsen et al. 2009 and 2011, CC BY-NC 3.0 (non-commercial). https://github.com/DiedrichsenLab/cerebellar_atlases
- **HCP1065 tractography atlas**, Yeh 2022, Nat Commun 13:4933, CC BY-SA 4.0. https://github.com/data-others/tract. Data were provided in part by the Human Connectome Project, WU-Minn Consortium.
- **HCP842 tractography atlas**, Yeh et al. 2018, NeuroImage 178:57, CC BY-SA 4.0. https://zenodo.org/records/3627772.
- **Harvard Ascending Arousal Network Atlas 2.0**, Edlow and Kinney 2023, public domain (CC0). https://doi.org/10.5061/dryad.zw3r228d2, downloaded from https://zenodo.org/records/8161638.
- **Z-Anatomy** visceral model (pituitary and pineal gland only), CC BY-SA 4.0. Same repository.
- **Human Reference Atlas, male spinal cord, v1.3**, CC BY 4.0. https://github.com/hubmapconsortium/ccf-releases. Segment borders re-cut here.
- **Brain for Blender** by Anderson Winkler, CC BY-SA 3.0. https://brainder.org/brain-for-blender. Cortex regions after Destrieux et al. 2010, NeuroImage 53:1-15. Blended, moved and simplified here.
- **BodyParts3D**, Copyright 2008 Life Science Integrated Database Center, licensed under CC Attribution-Share Alike 2.1 Japan. Internal capsule and interventricular foramen, moved and simplified here.
- **Names:** Terminologia Anatomica, 2nd edition (2019) and 1998 edition, FIPAT. https://fipat.library.dal.ca
