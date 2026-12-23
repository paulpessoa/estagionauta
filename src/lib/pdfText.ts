// Extrai o texto do PDF no navegador: a IA recebe o texto, e o arquivo não sai do aparelho.
// pdfjs-dist é carregado só quando alguém envia um currículo (build legacy, por causa de celular antigo).
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

const MIN_CHARS = 100

export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  let text = ''
  try {
    const pdf = await task.promise
    for (let number = 1; number <= pdf.numPages; number++) {
      const { items } = await (await pdf.getPage(number)).getTextContent()
      for (const item of items) {
        if ('str' in item) text += item.str + (item.hasEOL ? '\n' : '')
      }
      text += '\n'
    }
  } catch (error) {
    if ((error as Error).name === 'PasswordException') {
      throw new Error('Este PDF tem senha. Salve uma cópia sem senha e envie de novo.')
    }
    throw new Error('Não conseguimos abrir este PDF. Exporte o currículo de novo e tente outra vez.')
  } finally {
    await task.destroy()
  }

  text = text.trim()
  if (text.replace(/\s/g, '').length < MIN_CHARS) {
    throw new Error(
      'Não encontramos texto neste PDF. Se ele é uma imagem ou foto escaneada, exporte o currículo como PDF com texto selecionável.'
    )
  }
  return text
}
