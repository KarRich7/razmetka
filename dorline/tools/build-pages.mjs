import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { Script } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const publicRoot = join(root, 'public');
const output = resolve(process.argv[2] || join(root, 'dist', 'pages'));
const prefix = process.argv[3] || '/razmetka/';
if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(prefix)) throw Error('Expected a URL path such as /razmetka/');
const unsafeOutput = relative(root, output).split(sep)[0];
if (unsafeOutput !== 'dist') throw Error('Build output must be inside dist/');

async function readDefaults() {
  const data = await mkdtemp(join(tmpdir(), 'razmetka-pages-'));
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: root, env: { ...process.env, HOST: '127.0.0.1', PORT: '0',
      DORLINE_DATA_DIR: data, ADMIN_PASSWORD: randomBytes(24).toString('hex') },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const exited = once(child, 'close');
  let errors = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { errors += chunk; });
  try {
    const url = await new Promise((fulfill, reject) => {
      let output = '';
      child.stdout.setEncoding('utf8').on('data', chunk => {
        output += chunk;
        const address = output.match(/http:\/\/127\.0\.0\.1:\d+/);
        if (address) fulfill(address[0]);
      });
      child.once('error', reject);
      child.once('close', code => reject(Error(errors || 'Server exited with ' + code)));
    });
    const response = await fetch(url + '/api/public');
    if (!response.ok) throw Error('Could not read the initial site configuration');
    return await response.json();
  } finally {
    child.kill();
    await exited;
    await rm(data, { recursive: true, force: true });
  }
}

async function files(dir) {
  const result = [];
  for (const item of await readdir(join(publicRoot, dir), { withFileTypes: true })) {
    if (item.name === 'uploads') continue;
    const path = dir ? dir + '/' + item.name : item.name;
    if (item.isDirectory()) result.push(...await files(path));
    else if (item.isFile()) result.push(path);
  }
  return result;
}

const names = await files('');
const siteFiles = new Set(names);
const local = path => path.startsWith('/') && (path === '/' || path.startsWith('/api/') ||
  path.startsWith('/uploads/') || siteFiles.has(path.slice(1).split(/[?#]/, 1)[0]));
const relocate = path => local(path) ? prefix + path.slice(1) : path;
const rewriteJSON = value => {
  if (typeof value === 'string') return relocate(value);
  if (Array.isArray(value)) return value.map(rewriteJSON);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewriteJSON(item)]));
  }
  return value;
};

function rewriteSource(path, content) {
  const rootLiteralIsURL = ['site.js', 'cms-client.js', 'admin-cms.js'].includes(path) || path.endsWith('.html');
  return content.replace(/(["'`]|url\()(\/(?!\/)[\w/.?&=%#-]*)/g, (original, quote, source, offset) => {
    if (source === '/' && (!rootLiteralIsURL || content[offset + original.length] !== quote)) return original;
    return quote + relocate(source);
  });
}

const styles = '<link rel="stylesheet" href="' + prefix + 'demo.css">';
const releaseHash = createHash('sha256');
for (const path of names.filter(name => /\.(?:html|css|js|json)$/.test(name)).sort()) {
  releaseHash.update(await readFile(join(publicRoot, path)));
}
for (const path of ['tools/build-pages.mjs','demo/bootstrap.js','demo/shared.js','demo/owner.js','demo/worker.js','demo/style.css','cms-validation.mjs']) {
  releaseHash.update(await readFile(join(root, path)));
}
const version = '?v=' + releaseHash.digest('hex').slice(0, 12);
const bootstrap = '<script type="module" src="' + prefix + 'demo-bootstrap.js' + version + '"></script>';
for (const path of names) {
  const source = join(publicRoot, path);
  const target = join(output, path);
  await mkdir(dirname(target), { recursive: true });
  if (!/\.(?:html|css|js|json)$/.test(path)) {
    await copyFile(source, target);
    continue;
  }
  let content = await readFile(source, 'utf8');
  if (path.endsWith('.json')) content = JSON.stringify(rewriteJSON(JSON.parse(content)));
  else content = rewriteSource(path, content);
  if (path.endsWith('.js')) new Script(content, { filename: path });
  if (path.endsWith('.html') && path !== 'motion.html') {
    content = content.replace(/<script src="([^"]+)" defer><\/script>/g,
      '<script type="application/json" data-demo-src="$1' + version + '"></script>');
    content = content.replace('</head>', styles + bootstrap + '</head>');
  }
  await writeFile(target, content);
}
for (const [source, target] of [
  ['demo/shared.js','shared.js'],['demo/owner.js','owner.js'],
  ['demo/worker.js','demo-worker.js'], ['demo/bootstrap.js','demo-bootstrap.js'],
  ['demo/style.css','demo.css'], ['cms-validation.mjs','demo-validation.js']
]) {
  if(['demo-worker.js','owner.js'].includes(target)){
    const module=await readFile(join(root,source),'utf8');
    await writeFile(join(output,target),module.replace("'./shared.js'","'./shared.js"+version+"'"));
  }else await copyFile(join(root,source),join(output,target));
}
const defaults = await readDefaults();
delete defaults.version;
defaults.cms.forms.successMessage = 'Тестовая заявка №{id} сохранена.';
await writeFile(join(output, 'demo-defaults.json'), JSON.stringify(rewriteJSON(defaults)));
await writeFile(join(output, '.nojekyll'), '');
console.log('GitHub Pages demo ready at ' + output);
