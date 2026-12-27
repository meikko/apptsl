// Run from web/ after the production WeChat build. Counts unpacked file bytes.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const path = require('node:path').posix
const { Script } = require('node:vm')
const scripts = []
const files = new Set()
const modelBase = process.env.VITE_3D_MODEL_BASE || ''
process.chdir('dist/build/mp-weixin')
const read = file => fs.readFileSync(file, 'utf8')
const app = JSON.parse(read('app.json'))
const roots = app.subPackages.map(pkg => pkg.root)
const pages = [...app.pages, ...app.subPackages.flatMap(pkg => pkg.pages.map(page => pkg.root + '/' + page))]
assert.equal(pages[0], 'pages/home/index')
assert.equal(pages.length, 6)
assert.ok(!fs.existsSync('pages/index'))
for (const page of pages) {
  assert.match(page, /\/index$/)
  for (const ext of ['js', 'json', 'wxml', 'wxss']) assert.ok(fs.existsSync(page + '.' + ext), page + '.' + ext)
}
const sizes = new Map(['main', ...roots].map(name => [name, 0]))
function count(dir = '') {
  for (const entry of fs.readdirSync(dir || '.', {withFileTypes:true})) {
    const path = dir + entry.name
    if (entry.isDirectory()) count(path + '/')
    else if (entry.isFile() && !/^project(\.private)?\.config\.json$/.test(path)) {
      files.add(path)
      if (path.endsWith('.js')) scripts.push(path)
      const key = roots.find(root => path.startsWith(root + '/')) || 'main'
      sizes.set(key, sizes.get(key) + fs.statSync(path).size)
    }
  }
}
count()
for (const [key, bytes] of sizes) {
  const budget = (key === 'main' ? 1.5 : 2) * 1024 ** 2
  console.log(key, bytes, 'bytes, remaining', budget - bytes, 'bytes')
  assert.ok(bytes < budget, key + ' exceeds size budget')
  if (budget - bytes < 256 * 1024) console.warn(key + ' has less than 256 KiB remaining')
}
const project = JSON.parse(read('project.config.json'))
assert.equal(project.setting.minified, true)
assert.equal(project.setting.urlCheck, true)
const include = project.packOptions?.include ?? []
const covered = file => include.some(rule =>
  rule.type === 'folder' ? file.startsWith(rule.value + '/') : rule.type === 'file' && rule.value === file)
const resolve = (from, target) => target.startsWith('/') ? target.slice(1) : path.join(path.dirname(from), target)
const scriptText = scripts.map(file => read(file)).join('\n')
const dependencies = new Map(scripts.map(file => [file, new Set()]))
for (const file of files) {
  // Intentional project subset of WeChat's allowed file types.
  assert.match(file, /\.(js|json|wxss|wxml|png|br)$/)
  if (file.endsWith('.js')) {
    const code = read(file)
    new Script(code, {filename:file})
    for (const [call, target] of code.matchAll(/\brequire(?:\.async)?\(\s*['"]([./][^'"]+)['"]/g)) {
      const resolved = resolve(file, target)
      assert.ok(files.has(resolved) || files.has(resolved + '.js'), file + ' -> ' + target)
      if (!call.startsWith('require.async')) dependencies.get(file).add(files.has(resolved) ? resolved : resolved + '.js')
    }
  } else if (file.endsWith('.json')) {
    for (const target of Object.values(JSON.parse(read(file)).usingComponents ?? {})) {
      const component = resolve(file, target)
      dependencies.get(file.replace(/\.json$/, '.js'))?.add(component + '.js')
      for (const ext of ['js', 'json', 'wxml']) assert.ok(files.has(component + '.' + ext), file + ' -> ' + component)
    }
  } else if (file.endsWith('.png') || file.endsWith('.br')) {
    assert.ok(covered(file), 'Missing packOptions.include: ' + file)
    if (file.endsWith('.png')) assert.equal(fs.readFileSync(file).subarray(0,8).toString('hex'), '89504e470d0a1a0a')
  }
}
// A shared component can legitimately serve multiple subpackages.
function reachable(entries) {
  const seen = new Set(entries.map(entry => entry + '.js'))
  for (const file of seen) {
    for (const dep of dependencies.get(file) ?? []) seen.add(dep)
  }
  return seen
}
const main = reachable(['app', ...app.pages])
const groups = app.subPackages.map(({root, pages}) => ({
  root, used: reachable(pages.map(page => root + '/' + page))
}))
for (const file of scripts) {
  if (main.has(file) || roots.some(root => file.startsWith(root + '/'))) continue
  const users = groups.filter(group => group.used.has(file))
  assert.notEqual(users.length, 1, file + ' belongs in ' + users[0]?.root)
}
for (const [, file] of scriptText.matchAll(/['"]\/((?:static|subpackages)\/[^'"]+\.png)['"]/g))
  assert.ok(files.has(file), 'Missing static asset ' + file)
for (const tab of ['home','drives','energy','profile']) {
  for (const suffix of ['', '-active']) {
    const file = 'static/' + tab + suffix + '.png'
    assert.ok(files.has(file) && read('components/GlassTabBar.js').includes('/' + file), file)
  }
}
assert.ok(files.has('static/vehicles/fallback.png'))
assert.doesNotMatch(read('subpackages/drives/components/RouteMap.wxss'), /sandbox-surface|zoom-controls/)
assert.match(read('components/GlassTabBar.wxml') + read('components/GlassTabBar.wxss'), /-webkit-backdrop-filter/)
assert.doesNotMatch(read('pages/home/index.wxml'), /<vehicle3-d-stage[^>]*\skey=/)
console.log('validated', files.size, 'files including', scripts.length, 'scripts')
const vendor = read('common/vendor.js')
console.log('vendor.js', Buffer.byteLength(vendor), 'bytes,', vendor.split('\n').length, 'lines')
const map = read('subpackages/drives/components/RouteMap.js')
for (const name of ['start','end','car']) {
  const path = 'subpackages/drives/static/' + name + '.png'
  const png = fs.readFileSync(path)
  assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a')
  assert.ok(png.readUInt32BE(16) > 0 && png.readUInt32BE(20) > 0)
  assert.ok(map.includes(name + '.png'), path)
}
for (const page of ['drives/replay', 'energy/charge-detail']) {
  assert.doesNotMatch(read('subpackages/' + page + '/index.wxml'), /返回/)
}

// Resolve the emitted call relative to its real JS file, even after chunk splitting.
const reader = 'subpackages/drives/model-reader.js'
const model = 'subpackages/drives/model3.br'
let foundReader = false
for (const file of scripts) {
  for (const [, target] of read(file).matchAll(/\brequire\s*\.\s*async\s*\(\s*['"]([^'"]*model-reader\.js)['"]/g)) {
    assert.equal(path.normalize(path.join(path.dirname(file), target)), reader, file + ' -> ' + target)
    foundReader = true
    console.log('model reader:', file, '->', reader)
  }
}
if (!modelBase || foundReader) {
  assert.ok(foundReader, 'Missing bundled model require.async call')
  assert.ok(read(reader).includes(model), 'Model reader points to an unexpected asset')
  assert.match(read(reader), /readCompressedFile/)
  assert.match(read(reader), /compressionAlgorithm:\s*['"]br['"]/)
  const glb = require('node:zlib').brotliDecompressSync(fs.readFileSync(model))
  assert.ok(glb.equals(fs.readFileSync('../../../assets/model3.glb')), 'Model does not round-trip')
  assert.equal(glb.toString('ascii', 0, 4), 'glTF')
  assert.equal(glb.readUInt32LE(4), 2)
  assert.equal(glb.readUInt32LE(8), glb.length)
  console.log('model3.br:', fs.statSync(model).size, 'bytes ->', glb.length, 'bytes')
} else {
  assert.ok(scripts.some(file => read(file).includes(modelBase.replace(/\/$/, '')) && read(file).includes('model3.glb')),
    'Missing remote model URL')
}
