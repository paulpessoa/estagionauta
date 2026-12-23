// Gera dist/estagio/<slug>/index.html com título, descrição, canonical e imagem próprios.
// WhatsApp e LinkedIn não rodam JavaScript, então a prévia do link precisa das tags no HTML.
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { landings } from '../src/data/landings'

const SITE = 'https://www.estagionauta.com.br'
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

function setMeta(html: string, attr: 'name' | 'property', key: string, value: string) {
  const re = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`)
  if (!re.test(html)) throw new Error(`index.html sem a tag ${attr}="${key}"`)
  return html.replace(re, (_, a, b) => a + escape(value) + b)
}

export function landingMeta(): Plugin {
  let outDir = 'dist'
  return {
    name: 'landing-meta',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const base = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
      for (const l of landings) {
        const url = SITE + l.path
        const image = `${SITE}/landing/og-${l.slug}.jpg`
        let html = base.replace(/<title>[^<]*<\/title>/, `<title>${escape(l.title)}</title>`)
        html = setMeta(html, 'name', 'description', l.description)
        html = setMeta(html, 'property', 'og:title', l.title)
        html = setMeta(html, 'property', 'og:description', l.description)
        html = setMeta(html, 'property', 'og:image', image)
        html = setMeta(html, 'property', 'og:image:alt', l.h1)
        html = setMeta(html, 'name', 'twitter:title', l.title)
        html = setMeta(html, 'name', 'twitter:description', l.description)
        html = setMeta(html, 'name', 'twitter:image', image)
        html = setMeta(html, 'name', 'twitter:image:alt', l.h1)
        // O index.html não tem estas: um canonical lá valeria para todas as rotas.
        // data-rh deixa o react-helmet substituir em vez de duplicar.
        html = html.replace(
          '</head>',
          `  <link data-rh="true" rel="canonical" href="${url}" />\n` +
            `  <meta property="og:url" content="${url}" />\n` +
            `  <meta property="og:locale" content="pt_BR" />\n</head>`,
        )
        const dir = path.join(outDir, l.path)
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(path.join(dir, 'index.html'), html)
      }
    },
  }
}
