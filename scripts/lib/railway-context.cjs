'use strict';

// Shared by local operations. Railway credentials are read at runtime only.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const localCli = path.resolve(__dirname, '../../.local-tools/railway/node_modules/@railway/cli/bin/railway');
const cli = process.env.RAILWAY_CLI_PATH || (fs.existsSync(localCli) ? localCli : 'railway');
const context = [
  '--project', 'b415f700-4a7f-44c5-9ae9-f8c97a2c0521',
  '--service', '5ed7c2b8-9348-4269-b291-4043a0dce5b4',
  '--environment', '17914f22-09e8-4969-ab1e-1ae6db094baa',
];

function variables() {
  const bytes = execFileSync(cli, ['variable', 'list', ...context, '--json'], {
    stdio: ['ignore', 'pipe', 'pipe'], timeout: 45000,
  });
  try { return JSON.parse(bytes.toString()); }
  finally { bytes.fill(0); }
}

module.exports = { cli, context, variables };
