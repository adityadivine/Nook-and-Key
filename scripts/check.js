const { spawnSync } = require('node:child_process');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const directories = ['init', 'models', 'public/js', 'routes', 'scripts', 'services', 'test', 'views'];
const files = ['app.js', 'config.js', ...directories.flatMap((dir) =>
  readdirSync(dir, { recursive: true }).map((file) => path.join(dir, file)))];
for (const file of files) {
  if (file.endsWith('.js')) {
    const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exitCode = 1;
  } else if (file.endsWith('.ejs')) {
    ejs.compile(readFileSync(file, 'utf8'), { filename: file });
  }
}
