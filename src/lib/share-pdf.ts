"use client";

/**
 * Render a page section to a PDF and share it (WhatsApp, AirDrop, mail…)
 * through the device share sheet. Falls back to downloading the file where
 * sharing files isn't supported (most desktop browsers).
 *
 * The section is captured as an image by the browser itself, so Arabic text,
 * RTL layout and the current theme come out exactly as on screen.
 */
export async function sharePdf(el: HTMLElement, fileName: string, title: string, preparingLabel: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const [{ toPng, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const bg = getComputedStyle(document.body).backgroundColor || "#ffffff";

  // Render a copy at a fixed width, so the PDF looks the same
  // whether it's made on a phone or a laptop.
  const WIDTH = 760;
  const holder = document.createElement("div");
  holder.style.cssText = `width:${WIDTH}px;padding:24px;background:${bg};`;
  // The copy has to be really painted on screen to be captured, so it sits
  // under an opaque "preparing" cover for the second or two this takes.
  const stage = document.createElement("div");
  stage.style.cssText = "position:fixed;top:0;left:0;pointer-events:none;z-index:9998;";
  stage.setAttribute("aria-hidden", "true");
  const cover = document.createElement("div");
  cover.style.cssText = `position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:${bg};color:${getComputedStyle(document.body).color};font:500 16px/1.4 var(--font-sans);`;
  cover.textContent = preparingLabel;
  cover.setAttribute("role", "status");
  holder.dir = document.documentElement.dir;
  holder.className = "pdf-capture"; // freezes entrance animations (see globals.css)
  const clone = el.cloneNode(true) as HTMLElement;
  clone.style.maxWidth = "none";
  clone.style.width = "100%";
  // form fields don't clone their typed values
  const src = el.querySelectorAll("textarea,input");
  clone.querySelectorAll("textarea,input").forEach((n, i) => {
    const v = (src[i] as HTMLInputElement | HTMLTextAreaElement | undefined)?.value ?? "";
    if (n instanceof HTMLTextAreaElement) n.textContent = v;
    else n.setAttribute("value", v);
  });
  clone.querySelectorAll(".no-print").forEach((n) => n.remove());
  holder.appendChild(clone);
  stage.appendChild(holder);
  document.body.appendChild(stage);
  document.body.appendChild(cover);
  let dataUrl: string;
  try {
    await document.fonts.ready;
    // embed the page fonts once (Arabic + Latin faces), not per element
    const fontEmbedCSS = await getFontEmbedCSS(holder);
    dataUrl = await toPng(holder, {
      fontEmbedCSS,
      pixelRatio: 2,
      backgroundColor: bg,
      width: holder.offsetWidth,
      height: holder.offsetHeight,
    });
  } finally {
    stage.remove();
    cover.remove();
  }

  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = dataUrl;
  });

  // A4 portrait; the image is scaled to the page width and split across pages
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgH = (img.height * pageW) / img.width;
  let y = 0;
  pdf.setFillColor(bg);
  while (y < imgH) {
    if (y > 0) pdf.addPage();
    pdf.rect(0, 0, pageW, pageH, "F");
    pdf.addImage(dataUrl, "PNG", 0, -y, pageW, imgH, undefined, "FAST");
    y += pageH;
  }
  pdf.setProperties({ title });

  const file = new File([pdf.output("blob")], fileName, { type: "application/pdf" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
      // e.g. the share sheet needs a fresh tap after a slow render: download instead
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "downloaded";
}
