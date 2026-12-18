// Builds dist/nolagspace.user.js from core/mds-core.js. Run: node userscript/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = fs.readFileSync(path.join(root, 'core/mds-core.js'), 'utf8');
const version = (core.match(/const VERSION = '([^']+)'/) || [])[1] || '0.0.0';

const header = `// ==UserScript==
// @name         NoLagSpace – MyDroneSpace javítások (nem hivatalos)
// @namespace    nolagspace
// @version      ${version}
// @description  Unofficial speed and reliability fixes for app.mydronespace.hu. Not affiliated with HungaroControl or R-SYS.
// @match        https://app.mydronespace.hu/*
// @run-at       document-start
// @grant        none
// ==/UserScript==
`;

// Block the official bundle's <script> before it runs and hand its URL to the core loader.
const glue = `
(function () {
    'use strict';
    const BUNDLE_RE = /\\/assets\\/uav\\.bundle\\.js/;
    const observer = new MutationObserver((mutations) => {
        for (const m of mutations) for (const node of m.addedNodes) {
            if (node.tagName === 'SCRIPT' && node.src && BUNDLE_RE.test(node.src) && !node.__mdsOwn) {
                node.type = 'javascript/blocked';
                node.remove();
                observer.disconnect();
                window.__mdsBoot(node.src);
                return;
            }
        }
    });
    observer.observe(document, { childList: true, subtree: true });
})();
`;

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist/nolagspace.user.js');
fs.writeFileSync(out, header + '\n' + core + '\n' + glue);
console.log('wrote', path.relative(root, out), fs.statSync(out).size, 'bytes, version', version);
