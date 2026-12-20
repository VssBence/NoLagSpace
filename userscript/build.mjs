// Builds dist/nolagspace.user.js (desktop) and ios/nolagspace-ios.user.js (iPhone) from core/mds-core.js.
// Run: node userscript/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = fs.readFileSync(path.join(root, 'core/mds-core.js'), 'utf8');
const version = (core.match(/const VERSION = '([^']+)'/) || [])[1] || '0.0.0';

const header = (name, extra = '', ver = version) => `// ==UserScript==
// @name         ${name}
// @namespace    nolagspace
// @version      ${ver}
// @description  Unofficial speed and reliability fixes for app.mydronespace.hu. Not affiliated with HungaroControl or R-SYS.
// @match        https://app.mydronespace.hu/*
// @run-at       document-start
// @grant        none
${extra}// ==/UserScript==
`;

// Block the official bundle's <script> before it runs and hand its URL to the core loader.
const glue = (onCaught = '') => `
(function () {
    'use strict';
    // The iPhone launcher page belongs to the iPhone script: do not start a second copy there.
    if (location.pathname === '/assets/uav.bundle.js.LICENSE.txt') return;
    const BUNDLE_RE = /\\/assets\\/uav\\.bundle\\.js/;
    const observer = new MutationObserver((mutations) => {
        for (const m of mutations) for (const node of m.addedNodes) {
            if (node.tagName === 'SCRIPT' && node.src && BUNDLE_RE.test(node.src) && !node.__mdsOwn) {
                node.type = 'javascript/blocked';
                node.remove();
                observer.disconnect();${onCaught}
                window.__mdsBoot(node.src);
                return;
            }
        }
    });
    observer.observe(document, { childList: true, subtree: true });
})();
`;

function write(file, content) {
    const out = path.join(root, 'dist', file);
    fs.writeFileSync(out, content);
    console.log('wrote', path.relative(root, out), fs.statSync(out).size, 'bytes, version', version);
}

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
write('nolagspace.user.js', header('NoLagSpace – MyDroneSpace javítások (nem hivatalos)') + '\n' + core + '\n' + glue());

// ---------------------------------------------------------------- iPhone (Safari + Userscripts app)
// ios/nolagspace-ios.user.js is committed on the ios branch, so the file pilots install is the file they can
// read on GitHub. It is plain, readable JavaScript: the loader (userscript/ios-loader.js), then the core
// wrapped in a function that the loader puts into the page.
const REPO_RAW = 'https://raw.githubusercontent.com/VssBence/NoLagSpace/ios/ios/nolagspace-ios.user.js';
const loader = fs.readFileSync(path.join(root, 'userscript/ios-loader.js'), 'utf8');
// Userscripts updates only when @version grows. The iPhone script gets an own revision on top of the core
// version, so a change to the loader alone also reaches users: bump IOS_REVISION for every iPhone release,
// and set it back to 0 when the core VERSION changes.
const IOS_REVISION = 2;
const iosVersion = IOS_REVISION ? `${version}.${IOS_REVISION}` : version;
// The core is put into the page inside a <script> element: it must never contain anything that would end
// that element early or change how the browser reads it.
if (/<\/script|<!--|<script/i.test(core)) throw new Error('core/mds-core.js contains </script, <script or <!--: it cannot be inlined into the iPhone page');
const iosIntro = `
/*
 * NoLagSpace iPhone-ra (nem hivatalos)
 *
 * Mit csinál: a MyDroneSpace megszokott oldalát tölti be, és a hivatalos alkalmazást ugyanazokkal a
 * javításokkal futtatja, mint az androidos NoLagSpace (gyors zónabetöltés, kevesebb akadás).
 * Mit nem csinál: nem küld adatot sehova, nem változtat azon, amit egy repülési kérelemmel a hivatalos
 * rendszer kap, és nem dönt a légtérről. Ha a MyDroneSpace megváltozik és a javítások nem illeszkednek,
 * az eredeti alkalmazás fut, változtatás nélkül.
 *
 * Miért szkript és nem App Store-app: egy iPhone-app terjesztéséhez évi 99 dolláros Apple-előfizetés
 * kellene (és egy nem hivatalos app valószínűleg át sem menne az ellenőrzésen). A Safari ingyenes
 * Userscripts bővítményével ugyanaz a kód előfizetés nélkül fut.
 *
 * What it does: loads the usual MyDroneSpace page and runs the official app with the same fixes as the
 * NoLagSpace Android app. It sends no data anywhere and never changes what a flight request sends.
 * Not affiliated with HungaroControl or R-SYS. Source: https://github.com/VssBence/NoLagSpace/tree/ios
 */
`;
const iosScript = () => header('NoLagSpace iPhone-ra (nem hivatalos)',
    '// @inject-into  content\n// @noframes\n' +
    '// @homepageURL  https://github.com/VssBence/NoLagSpace/tree/ios\n' +
    `// @updateURL    ${REPO_RAW}\n// @downloadURL  ${REPO_RAW}\n`, iosVersion) +
    iosIntro + '\n' + loader + `
// ---------------------------------------------------------------------------------------------------------
// The NoLagSpace core, the same code as in the Android app (core/mds-core.js). The loader above puts this
// function into the page; it is not run here, in the content script.
// ---------------------------------------------------------------------------------------------------------
function nolagspacePage() {
${core}
}

`;
fs.mkdirSync(path.join(root, 'ios'), { recursive: true });
const iosOut = path.join(root, 'ios/nolagspace-ios.user.js');
fs.writeFileSync(iosOut, iosScript());
console.log('wrote', path.relative(root, iosOut), fs.statSync(iosOut).size, 'bytes, version', iosVersion);
