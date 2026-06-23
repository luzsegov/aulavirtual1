import http from 'http'
import fs from 'fs'
import path from 'path'
import url from 'url'

const PORT = process.env.PORT || 5174
const PUBLIC_DIR = path.join(process.cwd(), 'legacy')

const mimeTypes = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
}

function getFilePath(requestUrl) {
  const parsedUrl = url.parse(requestUrl)
  let pathname = decodeURIComponent(parsedUrl.pathname || '/')

  if (pathname === '/') {
    return path.join(PUBLIC_DIR, 'Index.html')
  }

  const candidate = path.resolve(PUBLIC_DIR, `.${pathname}`)
  if (candidate !== PUBLIC_DIR && !candidate.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    return null
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate
  }

  if (pathname.endsWith('/')) {
    const indexCandidate = path.join(candidate, 'Index.html')
    if (fs.existsSync(indexCandidate)) {
      return indexCandidate
    }
  }

  return null
}

const server = http.createServer((req, res) => {
  const filePath = getFilePath(req.url || '/')

  if (!filePath) {
    res.statusCode = 404
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end('404 - Archivo no encontrado')
    return
  }

  const ext = path.extname(filePath).toLowerCase()
  const contentType = mimeTypes[ext] || 'application/octet-stream'

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.statusCode = 500
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('500 - Error interno del servidor')
      return
    }

    res.statusCode = 200
    res.setHeader('Content-Type', `${contentType}; charset=utf-8`)
    res.end(data)
  })
})

server.listen(PORT, () => {
  console.log(`Servidor estático de diseño antiguo iniciado en http://localhost:${PORT}`)
})
