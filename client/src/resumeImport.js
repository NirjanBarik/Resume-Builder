import { parseResumeText } from "./resumeParser.js";

export async function extractResumeDetails(file) {
  if (!file || file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Choose a PDF resume to import.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("PDF files must be 10 MB or smaller.");
  }

  const [{ default: pdfjsLib }, { default: pdfWorker }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
  const document = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  if (document.numPages > 20) {
    await document.destroy();
    throw new Error("PDF resumes must have 20 pages or fewer.");
  }

  try {
    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => `${item.str}${item.hasEOL ? "\n" : " "}`).join(""));
    }

    const text = pages.join("\n").trim();
    if (!text) {
      throw new Error("No selectable text was found. Scanned PDFs need OCR before they can be imported.");
    }
    if (text.length > 100_000) {
      throw new Error("The PDF contains too much text to import safely.");
    }
    return parseResumeText(text);
  } finally {
    await document.destroy();
  }
}
