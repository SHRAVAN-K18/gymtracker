// Usage:
//   app update "what changed"              JS-only change. Ships over the air, no new APK.
//   app release "what changed"             Native change. Builds a new APK, uploads it, and
//                                          every installed app offers it on next open.
//   app release "msg" --required           Same, but users can't tap "Later".
//   app release "msg" --version 3.0.0      Pick the version yourself (default: next minor).
//   app update "msg" --force               Skip the native-change check (only if you're sure).

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
process.chdir(ROOT);

const APP_JSON = path.join(ROOT, 'app.json');
const FINGERPRINT_FILE = path.join(__dirname, '.native-fingerprint');
const CHANNEL = 'preview';
const BUCKET = 'releases';
const APK_NAME = 'gymtracker.apk';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const out = (cmd) => execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const fail = (msg) => {
  console.error(`\n❌ ${msg}`);
  process.exit(1);
};

// ---------- args ----------

const [command, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((a) => a.startsWith('--')));
const versionIdx = rest.indexOf('--version');
const pinnedVersion = versionIdx >= 0 ? rest[versionIdx + 1] : null;
const words = rest.filter((a, i) => !a.startsWith('--') && !(versionIdx >= 0 && i === versionIdx + 1));
const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
const message = words.join(' ').trim() || `update ${stamp}`;
const quoted = JSON.stringify(message);

// ---------- helpers ----------

function loadEnv() {
  for (const file of ['.env', '.env.local']) {
    const p = path.join(ROOT, file);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

function fingerprint() {
  const json = out('npx expo-updates fingerprint:generate --platform android');
  return JSON.parse(json).hash;
}

function readAppJson() {
  return JSON.parse(fs.readFileSync(APP_JSON, 'utf8'));
}

function isOlder(a, b) {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) < (pb[i] ?? 0);
  }
  return false;
}

function nextMinor(v) {
  const [major, minor] = v.split('.').map((n) => parseInt(n, 10) || 0);
  return `${major}.${minor + 1}.0`;
}

function commitAndPush(msg) {
  run('git add -A');
  const changed = out('git diff --cached --name-only').split('\n').filter(Boolean);
  if (changed.length > 0) run(`git commit -m ${JSON.stringify(msg)}`);
  else console.log('No new code changes to commit.');

  if (!out('git remote')) return console.log('No GitHub remote set up, skipping push.');
  try {
    run('git push');
  } catch {
    console.log('\n⚠ git push failed. Continuing anyway.');
  }
}

function supabaseAdmin() {
  loadEnv();
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    fail(
      'SUPABASE_SECRET_KEY is missing from .env.\n' +
        '   Supabase dashboard → Project Settings → API Keys → Secret keys → copy it, then add\n' +
        '   SUPABASE_SECRET_KEY=sb_secret_...   to .env (never to eas.json or app code).'
    );
  }
  const { createClient } = require('@supabase/supabase-js');
  return { url, db: createClient(url, key, { auth: { persistSession: false } }) };
}

// ---------- app update (over the air) ----------

function update() {
  if (!flags.has('--force') && fs.existsSync(FINGERPRINT_FILE)) {
    console.log('Checking for native changes…');
    const released = fs.readFileSync(FINGERPRINT_FILE, 'utf8').trim();
    if (fingerprint() !== released) {
      fail(
        'Native changes detected (new native package, permission, icon, app.json setting…).\n' +
          '   An over-the-air update would not reach users correctly. Run instead:\n\n' +
          `     app release ${quoted}\n`
      );
    }
  }

  // With --environment, EAS ignores .env, so pass the public values in ourselves.
  // Without them the bundle has no Supabase URL/key and crashes on launch.
  loadEnv();
  for (const name of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']) {
    if (!process.env[name]) fail(`${name} is missing from .env. Refusing to publish a broken update.`);
  }
  // Keep the secret key out of the bundler's environment entirely.
  delete process.env.SUPABASE_SECRET_KEY;

  commitAndPush(message);
  run(`eas update --channel ${CHANNEL} --environment ${CHANNEL} --platform android --message ${quoted}`);
  console.log('\n✅ Update published. Users get it the next time they open the app.');
}

// ---------- app release (new APK) ----------

async function release() {
  const { url, db } = supabaseAdmin();

  const { data: live, error: liveErr } = await db
    .from('app_config')
    .select('latest_version')
    .eq('id', 1)
    .single();
  if (liveErr) fail(`Could not read app_config: ${liveErr.message}`);

  // Pick the version. If app.json is already ahead of what users have (first
  // relaunch, or retrying a failed build), keep it instead of bumping again.
  const app = readAppJson();
  let version = pinnedVersion || app.expo.version;
  if (!pinnedVersion && !isOlder(live.latest_version, version)) version = nextMinor(live.latest_version);
  if (isOlder(version, live.latest_version) || version === live.latest_version) {
    fail(`Version ${version} is not newer than the live ${live.latest_version}.`);
  }
  if (app.expo.version !== version) {
    app.expo.version = version;
    fs.writeFileSync(APP_JSON, JSON.stringify(app, null, 2) + '\n');
  }
  console.log(`\n📦 Releasing GymTracker ${version} (live: ${live.latest_version})\n`);

  fs.writeFileSync(FINGERPRINT_FILE, fingerprint() + '\n');
  commitAndPush(`release ${version}: ${message}`);

  console.log('\n🔨 Building APK on EAS (this takes a while)…\n');
  const buildJson = execSync(
    `eas build --platform android --profile ${CHANNEL} --non-interactive --wait --json --message ${quoted}`,
    { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 }
  );
  const [build] = JSON.parse(buildJson);
  const artifact = build?.artifacts?.buildUrl || build?.artifacts?.applicationArchiveUrl;
  if (build?.status !== 'FINISHED' || !artifact) fail(`Build did not finish (status: ${build?.status}).`);

  console.log('\n⬇ Downloading the APK from EAS…');
  const res = await fetch(artifact);
  if (!res.ok) fail(`APK download failed: HTTP ${res.status}`);
  const apk = Buffer.from(await res.arrayBuffer());
  console.log(`   ${(apk.length / 1024 / 1024).toFixed(1)} MB`);

  console.log('⬆ Uploading to Supabase Storage…');
  const upload = (name) =>
    db.storage.from(BUCKET).upload(name, apk, {
      upsert: true,
      contentType: 'application/vnd.android.package-archive',
      cacheControl: '60',
    });
  const { error: upErr } = await upload(APK_NAME);
  if (upErr) fail(`Upload failed: ${upErr.message}`);
  await upload(`archive/gymtracker-${version}.apk`); // a copy to roll back to; failure is fine

  const apkUrl = `${url}/storage/v1/object/public/${BUCKET}/${APK_NAME}`;
  const patch = { latest_version: version, apk_url: apkUrl, message };
  if (flags.has('--required')) patch.min_version = version;
  const { error: cfgErr } = await db.from('app_config').update(patch).eq('id', 1);
  if (cfgErr) fail(`APK uploaded, but app_config update failed: ${cfgErr.message}`);

  console.log(`\n✅ GymTracker ${version} is live.`);
  console.log(`   Every installed app will show "New update out" on next open.`);
  console.log(`   Permanent download link for new users:\n   ${apkUrl}\n`);
}

// ---------- main ----------

if (command === 'update') {
  try {
    update();
  } catch {
    fail('Update failed. See the error above.');
  }
} else if (command === 'release') {
  release().catch((e) => fail(`Release failed: ${e?.message || e}`));
} else {
  console.log('Usage:\n  app update "what changed"\n  app release "what changed" [--required] [--version x.y.z]');
  process.exit(1);
}
