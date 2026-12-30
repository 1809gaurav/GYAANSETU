import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const noteFiles = [
  "content/notes/general-awareness/general-knowledge.pdf",
  "content/notes/quant/maths.pdf",
  "content/notes/reasoning/reasoning.pdf",
  "content/notes/english/english.pdf",
];

for (const filePath of noteFiles) {
  test(`${filePath} has selectable text`, async () => {
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(await readFile(filePath)),
    });

    try {
      const document = await loadingTask.promise;
      const pageTexts = await Promise.all(
        Array.from({ length: document.numPages }, async (_, index) => {
          const page = await document.getPage(index + 1);
          const content = await page.getTextContent();
          return content.items
            .map((item) => ("str" in item ? item.str : ""))
            .join(" ");
        }),
      );

      assert.ok(document.numPages > 0);
      assert.ok(pageTexts.join(" ").trim().length > 0);
    } finally {
      await loadingTask.destroy();
    }
  });
}
