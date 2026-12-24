import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

// Exercise the production files without a dev server or an HTML fallback.
const mount = '/bee-flyer/'
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
}
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname
  const file = path.slice(mount.length) || 'index.html'
  const type = types[extname(file)]
  if (path.startsWith(mount) && type && !file.includes('..') && /^[\w./-]+$/.test(file)) {
    try {
      const data = await readFile('dist/' + file)
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length })
      res.end(data)
      return
    } catch (error) {
      if (error.code !== 'ENOENT') console.error(error)
    }
  }
  res.writeHead(404)
  res.end()
}).listen(4186, '127.0.0.1')
