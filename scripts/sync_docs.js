#!/usr/bin/env node
/**
 * Syncs frontend-react/dist into root /docs for GitHub Pages deployment.
 * Automatically invoked via package.json "postbuild" after `vite build`.
 */

const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const distDir = path.join(repoRoot, 'frontend-react', 'dist');
const docsDir = path.join(repoRoot, 'docs');
const docsAssetsDir = path.join(docsDir, 'assets');
const distAssetsDir = path.join(distDir, 'assets');

if (!fs.existsSync(distDir) || !fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('sync_docs: frontend-react/dist build not found. Run `npm run build` first.');
  process.exit(1);
}

fs.mkdirSync(docsDir, { recursive: true });

if (fs.existsSync(docsAssetsDir)) {
  fs.rmSync(docsAssetsDir, { recursive: true, force: true });
}
fs.mkdirSync(docsAssetsDir, { recursive: true });

if (fs.existsSync(distAssetsDir)) {
  fs.cpSync(distAssetsDir, docsAssetsDir, { recursive: true });
}

for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
  if (entry.name === 'assets') continue;
  const srcPath = path.join(distDir, entry.name);
  if (entry.name === 'index.html') {
    fs.copyFileSync(srcPath, path.join(docsDir, 'index.html'));
    fs.copyFileSync(srcPath, path.join(docsDir, '404.html'));
  } else if (entry.isFile()) {
    fs.copyFileSync(srcPath, path.join(docsDir, entry.name));
  }
}

const assetCount = fs.existsSync(docsAssetsDir) ? fs.readdirSync(docsAssetsDir).length : 0;
console.log(`Synced frontend-react/dist -> docs/ (${assetCount} assets, index.html, 404.html)`);
