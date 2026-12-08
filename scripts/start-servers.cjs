const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');

function start(name, cmd, args) {
  const p = spawn(cmd, args, {
    cwd: root,
    detached: true,
    stdio: 'ignore',
    shell: true,
    windowsHide: true,
  });
  p.unref();
  console.log(`Started ${name} (PID: ${p.pid})`);
  return p;
}

start('API', 'npm', ['run', 'api']);
setTimeout(() => {
  start('Vite', 'npm', ['run', 'dev']);
  setTimeout(() => process.exit(0), 3000);
}, 6000);
