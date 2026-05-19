// lib/card-pdf-generator.ts
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

export async function generateCardPdf(
  htmlContent: string,
  options: { pageWidthMm?: number; pageHeightMm?: number } = {}
): Promise<Uint8Array> {
  const pageW = options.pageWidthMm ?? 85;
  const pageH = options.pageHeightMm ?? 130;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "0";
  iframe.style.width = `${pageW}mm`;
  iframe.style.height = `${pageH * 5}mm`;
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(htmlContent);
    doc.close();

    await new Promise<void>((resolve) => {
      if (doc.readyState === "complete") return resolve();
      iframe.onload = () => resolve();
      setTimeout(resolve, 2000);
    });

    const imgs = Array.from(doc.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) => {
        if ((img as HTMLImageElement).complete) return Promise.resolve();
        return new Promise<void>((res) => {
          (img as HTMLImageElement).onload = () => res();
          (img as HTMLImageElement).onerror = () => res();
          setTimeout(res, 3000);
        });
      })
    );

    if (doc.fonts && doc.fonts.ready) await doc.fonts.ready;

    // If the template contains auto-fit text elements, wait for the fit script
    // to complete (it runs after fonts.ready and sets data-fit-done on body).
    if (doc.querySelector('[data-fit-mode]')) {
      await new Promise<void>((resolve) => {
        if (doc.body.getAttribute('data-fit-done') === '1') return resolve();
        const interval = setInterval(() => {
          if (doc.body.getAttribute('data-fit-done') === '1') {
            clearInterval(interval);
            resolve();
          }
        }, 50);
        setTimeout(() => { clearInterval(interval); resolve(); }, 3000);
      });
    }

    const pages = Array.from(doc.querySelectorAll<HTMLElement>("section.page"));
    if (pages.length === 0) {
      throw new Error('Aucune <section class="page"> trouvée dans le template.');
    }

    const pdf = new jsPDF({
      unit: "mm",
      format: [pageW, pageH],
      orientation: pageH >= pageW ? "p" : "l",
    });

    for (let i = 0; i < pages.length; i++) {
      const el = pages[i];
      const canvas = await html2canvas(el, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
      });
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      if (i > 0) pdf.addPage([pageW, pageH], pageH >= pageW ? "p" : "l");
      pdf.addImage(imgData, "JPEG", 0, 0, pageW, pageH);
    }

    return pdf.output("arraybuffer") as unknown as Uint8Array;
  } finally {
    document.body.removeChild(iframe);
  }
}

export function downloadPdf(bytes: Uint8Array | ArrayBuffer, filename: string): void {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
