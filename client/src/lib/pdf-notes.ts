import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export async function extractPdfText(fileUrl: string): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const loadingTask = pdfjs.getDocument({ url: fileUrl });

  try {
    const document = await loadingTask.promise;
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .flatMap((item) => ("str" in item ? [item.str] : []))
        .join(" ");
      pages.push(pageText);
    }

    return pages.join("\n\n").trim();
  } finally {
    await loadingTask.destroy();
  }
}
