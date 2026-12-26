// npm run assets:fetch : downloads the two source models into raw/ and checks they are the expected files.
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process';
const FILES = [
  ['raw/NervousSystem100.fbx', 'https://raw.githubusercontent.com/LluisV/Z-Anatomy/PC-Version/Resources/Models/FBX/NervousSystem100.fbx', '3ea1aad64956cad27348a27b8fb50494b7cc307c6bc77bee0810ec2a67dff2b1'],
  ['raw/Allen_M_Brain.glb', 'https://raw.githubusercontent.com/hubmapconsortium/ccf-releases/main/v1.3/models/Allen_M_Brain.glb', '2b9ad5b53e40e9f0936da74f7be38d2eed15604e26358c3870a0ea13499b9a35'],
];
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
fs.mkdirSync('raw', { recursive: true });
for (const [file, url, want] of FILES) {
  if (!fs.existsSync(file)) { console.log(`Downloading ${file}`); execFileSync('curl', ['-fsSL', '-o', file, url], { stdio: 'inherit' }); }
  if (sha(file) !== want) { console.error(`${file} is not the expected version. Delete it and run this again, or check the source for a new release.`); process.exit(1); }
  console.log(`${file} ok`);
}
