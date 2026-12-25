// Önizleme sunucusu yalnızca sitenin kendi dosyalarını sunmalı.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

let child;
let port;

// fetch adresi sadeleştirir (../ siler); http.request ham yolu gönderir
const status = (rawPath) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: rawPath }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject);
});

before(async () => {
    port = await new Promise((resolve) => {
        const probe = net.createServer().listen(0, '127.0.0.1', () => {
            const free = probe.address().port;
            probe.close(() => resolve(free));
        });
    });
    child = spawn(process.execPath, [path.join(__dirname, '..', 'scripts', 'serve.js')], { env: { ...process.env, PORT: String(port) } });
    await new Promise((resolve, reject) => {
        child.stdout.once('data', resolve);
        child.once('exit', () => reject(new Error('sunucu başlamadı')));
    });
});

after(() => child && child.kill());

test('önizleme sunucusu site dosyalarını sunar', async () => {
    for (const url of ['/', '/index.html', '/css/sections.css?v=1', '/js/script.js', '/images/favicon.svg']) {
        assert.equal(await status(url), 200, url);
    }
});

test('önizleme sunucusu kaynak, git ve proje dışı dosyaları sunmaz', async () => {
    for (const url of ['/.git/config', '/.GIT/config', '/%2eGit/config', '/.git./config', '/css/../.git/config', '/src/data.json', '/SRC/data.json',
        '/package.json', '/build.js', '/node_modules/puppeteer-core/package.json', '/../package.json', '/%2e%2e/%2e%2e/index.php', '/..%5c..%5cindex.php']) {
        assert.equal(await status(url), 404, url);
    }
});
