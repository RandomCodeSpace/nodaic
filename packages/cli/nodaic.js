#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { arch, platform } from 'node:process';

const name = `@nodaic/cli-${platform}-${arch}`;
const require = createRequire(import.meta.url);
const { version, optionalDependencies } = require('./package.json');
if (!optionalDependencies?.[name]) {
  process.stderr.write(
    `Nodaic does not support ${platform} on ${arch}. Use macOS, Linux or Windows on arm64 or x64.\n`,
  );
  process.exit(1);
}
let file;
try {
  file = require.resolve(`${name}/nodaic${platform === 'win32' ? '.exe' : ''}`);
} catch {
  process.stderr.write(
    `Missing ${name}. Run npm install --include=optional -D @nodaic/cli@${version} on this system.\n`,
  );
  process.exit(1);
}

// Keep the process ID, signals and streams. Windows has no execve.
if (platform !== 'win32') process.execve(file, [file, ...process.argv.slice(2)], process.env);
else {
  const child = spawn(file, process.argv.slice(2), { stdio: 'inherit' });
  // Windows sends Ctrl+C and Ctrl+Break to both console processes.
  process.on('SIGINT', () => {});
  process.on('SIGBREAK', () => {});
  process.on('SIGTERM', () => child.kill('SIGTERM'));
  child.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exitCode = code;
  });
}
