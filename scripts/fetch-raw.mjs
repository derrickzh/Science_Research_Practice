// npm run assets:fetch : downloads the source models into raw/ and checks they are the expected files.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process';
const GH = 'https://raw.githubusercontent.com', ZA = `${GH}/LluisV/Z-Anatomy/PC-Version/Resources/Models/FBX`, HRA = `${GH}/hubmapconsortium/ccf-releases/main/v1.3/models`;
const B4B = 'https://s3.us-east-2.amazonaws.com/brainder/software/brain4blender/smallfiles', BP = `${GH}/Kevin-Mattheus-Moerman/bodyparts3d/2c83c698788cff57f6317bddcf712e7acfbea7d8/assets/BodyParts3D_data/stl`;
const FILES = [
  ['raw/NervousSystem100.fbx', `${ZA}/NervousSystem100.fbx`, '3ea1aad64956cad27348a27b8fb50494b7cc307c6bc77bee0810ec2a67dff2b1'],
  ['raw/VisceralSystem100.fbx', `${ZA}/VisceralSystem100.fbx`, '22b301c93327929c9a14ee582d1848b550a950376e221a6d1078c7256bb83d0e'],
  ['raw/VH_M_Spinal_Cord.glb', `${HRA}/VH_M_Spinal_Cord.glb`, 'a7858d88c2237aa7d559c4c1d638923d213d2a9f46c575dea03d6ba67a9975c0'],
  ['raw/cortex/pial_Destrieux_obj.tar.bz2', `${B4B}/pial_Destrieux_obj.tar.bz2`, 'b8297630462646ca1553b7870ff516363b06d29af3ce3fe4eb1381073d86f55b'],
  ['raw/cortex/white_Destrieux_obj.tar.bz2', `${B4B}/white_Destrieux_obj.tar.bz2`, '7b55793afb44c47c17157b9f64e809ca50a55f98161ad25add355e8ba3d559ed'],
  ['raw/bodyparts3d/FMA72908.stl', `${BP}/FMA72908.stl`, '5affafa6e817b3879f61aef14d23174e567b02f256c87eb6ea7c00b8c4b4904a'],
  ['raw/bodyparts3d/FMA72909.stl', `${BP}/FMA72909.stl`, '49c59151e342f7335274e65b9697200d96ebfbc431fcc2110a7435581acfcbe7'],
  ['raw/bodyparts3d/FMA75351.stl', `${BP}/FMA75351.stl`, 'cd5e002a238c7c04492777a25d486431a36fa2b41a0aae0a2e6a693f6a1a60d0'],
  ['raw/mni/Allen_Human.nii.gz', `${GH}/frankyeh/data-atlas/03d385cca916d8f1f4ff5f8e1015bc8ce2901be6/human/Allen_Human.nii.gz`, 'fca7ebac35ab168c5c3b3e0650344c1f846dabd6c82c0781b0199ea5ceb82575'],
  ['raw/mni/MASSP20.nii.gz', `https://templateflow.s3.amazonaws.com/tpl-MNI152NLin2009cAsym/tpl-MNI152NLin2009cAsym_atlas-MASSP20_res-1_dseg.nii.gz`, '607e1a5ea18896db6367d3835db0525ecc93946e0b4d480b5de2cd3dd0f7bb8e'],
  ['raw/mni/cerebellum.nii', `${GH}/DiedrichsenLab/cerebellar_atlases/6857dfa732de6dd60c94da2f84d0b15ccf316618/Diedrichsen_2009/atl-Anatom_space-MNISym_dseg.nii`, '3749c701422f10d6b5153bfd467a2f115be485a065178e7d4ee89f48e1ccb5fa'],
  ['raw/mni/cerebellum-prob.nii', `${GH}/DiedrichsenLab/cerebellar_atlases/6857dfa732de6dd60c94da2f84d0b15ccf316618/Diedrichsen_2009/atl-Anatom_space-MNISym_probseg.nii`, 'df9525c4f57be8b2c577dc61b16e765898aa6fa3b79c77a78f925c5f3e8214ff'],
  ['raw/mni/HCP1065.tt.gz', `${GH}/data-others/tract/2b6e2192383c0ba8a1d7f6540dd4aecc958e4b46/human.tt.gz`, '481d62767b77e4196ff74dcbc444b0cf302d9e86bdd7fc7a92ffcbc13e0adc93'],
  ['raw/mni/HCP1065.txt', `${GH}/data-others/tract/2b6e2192383c0ba8a1d7f6540dd4aecc958e4b46/human.txt`, '20d9ca860c4395fa8d1c4296eef35cc3d7773ad7742800ec90f074c266769125'],
];
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
for (const [file, url, want] of FILES) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) { console.log(`Downloading ${file}`); execFileSync('curl', ['-fsSL', '-o', file, url], { stdio: 'inherit' }); }
  if (sha(file) !== want) { console.error(`${file} is not the expected version. Delete it and run this again, or check the source for a new release.`); process.exit(1); }
  if (file.endsWith('.tar.bz2') && !fs.existsSync(file.replace('.tar.bz2', ''))) execFileSync('tar', ['xjf', path.basename(file)], { cwd: path.dirname(file), stdio: 'inherit' });
  console.log(`${file} ok`);
}
