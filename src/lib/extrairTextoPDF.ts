import * as pdfjsLib from "pdfjs-dist";
import type { TextItem } from "pdfjs-dist/types/src/display/api";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

interface ItemPosicionado {
  x: number;
  y: number;
  str: string;
}

/**
 * Extrai o texto de um PDF reconstruindo a ordem de leitura visual
 * (linha por linha, de cima para baixo; dentro da linha, da esquerda
 * para a direita). A ordem natural dos itens retornados pelo pdf.js
 * NÃO corresponde necessariamente à ordem de leitura em documentos com
 * layout em colunas/tabelas (ex: extratos de folha de pagamento) —
 * sem essa reconstrução, valores de colunas diferentes ficam
 * intercalados e quebram a extração automática de dados.
 */
export async function extrairTextoPDF(file: File): Promise<string> {
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const paginas: string[] = [];

  const TOLERANCIA_Y = 2;

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    const itens: ItemPosicionado[] = content.items
      .filter((item): item is TextItem => "transform" in item)
      .map((item) => ({ x: item.transform[4], y: item.transform[5], str: item.str }));

    const linhas: ItemPosicionado[][] = [];
    for (const item of itens) {
      const linha = linhas.find((l) => Math.abs(l[0].y - item.y) <= TOLERANCIA_Y);
      if (linha) {
        linha.push(item);
      } else {
        linhas.push([item]);
      }
    }

    linhas.sort((a, b) => b[0].y - a[0].y);
    const textoPagina = linhas
      .map((linha) => linha.sort((a, b) => a.x - b.x).map((i) => i.str).join(" "))
      .join("\n");

    paginas.push(textoPagina);
  }

  return paginas.join("\n");
}
