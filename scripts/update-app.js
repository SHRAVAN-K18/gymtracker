const { execSync } = require('child_process');
const path = require('path');

// Always run from the project folder, wherever git calls this from.
process.chdir(path.join(__dirname, '..'));

const args = process.argv.slice(2);
if (args[0] !== 'update') {
  console.log('Usage: app update "what changed"');
  process.exit(1);
}

const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
const message = args.slice(1).join(' ').trim() || `update ${stamp}`;
const quoted = JSON.stringify(message);

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const out = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();

try {
  run('git add -A');

  const changed = out('git diff --cached --name-only').split('\n').filter(Boolean);

  const nativeFiles = changed.filter((f) => /(^|\/)(app\.json|package\.json|eas\.json)$/.test(f));
  if (nativeFiles.length > 0) {
    console.log(
      `\n⚠ You changed ${nativeFiles.join(', ')}. If this includes native changes ` +
        '(new native package, scheme, icon, permissions), an over-the-air update ' +
        'is not enough and you need a new APK build.\n'
    );
  }

  if (changed.length > 0) {
    run(`git commit -m ${quoted}`);
  } else {
    console.log('No new code changes to commit. Publishing the current code anyway.');
  }

  if (out('git remote')) {
    try {
      run('git push');
    } catch {
      console.log('\n⚠ git push failed. Your update will still be published.');
      console.log('  If this is your first push, run: git push -u origin main\n');
    }
  } else {
    console.log('No GitHub remote set up, skipping push.');
  }

  run(`eas update --channel preview --platform android --message ${quoted}`);
  console.log('\n✅ Update published. Users get it the next time they open the app.');
} catch (error) {
  console.error('\n❌ Update failed. See the error above.');
  process.exit(1);
}