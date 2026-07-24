const { spawn } = require('child_process');
const path = require('path');

console.log('Starting AI-Powered College Admission Advisor application...');

// Start backend
const backend = spawn('npm', ['run', 'dev'], {
  cwd: path.join(__dirname, 'backend'),
  stdio: 'inherit',
  shell: true
});

// Start frontend
const frontend = spawn('npm', ['run', 'dev'], {
  cwd: path.join(__dirname, 'frontend'),
  stdio: 'inherit',
  shell: true
});

// Handle termination
process.on('SIGINT', () => {
  console.log('Stopping processes...');
  backend.kill();
  frontend.kill();
  process.exit();
});
