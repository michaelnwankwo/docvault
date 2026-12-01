import type { Category, Level } from "@/lib/types";

/**
 * Procedural renderer for realistic Nigerian academic documents.
 * Draws crisp "official" documents on canvas, then distorts the ORIGINAL
 * copy (rotation, shadow, noise, low contrast) to simulate a phone photo —
 * the CLEANED copy stays crisp. Zero external image assets required.
 */

export interface SeedCourse {
  code: string;
  title: string;
  units: number;
  grade: string;
}

export interface SeedDocSpec {
  key: string;
  title: string;
  level: Level;
  semester: "general" | "first" | "second";
  category: Category;
  session: string | null;
  matricNo: string | null;
  tags: string[];
  ocrText: string;
  issuedOn: string;
  kind:
    | "result-slip"
    | "fee-receipt"
    | "admission-letter"
    | "clearance-form"
    | "waec-result"
    | "dues-receipt"
    | "transcript";
  org: string;
  heading: string;
  subheading: string;
  rows: [string, string][];
  courses?: SeedCourse[];
  amount?: string;
  stamp: string | null;
  footerNote: string;
}

const PAGE_W = 1240;
const PAGE_H = 1754; // A4 @ 150dpi
const M = 110;

function drawPaperBase(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "#FBFAF6"; // warm paper white
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.strokeStyle = "#D8D3C8";
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, PAGE_W - 56, PAGE_H - 56);
}

function drawHeader(ctx: CanvasRenderingContext2D, org: string, heading: string, subheading: string): number {
  // Coat-of-arms-ish crest placeholder (drawn shapes, not an asset)
  const cx = PAGE_W / 2;
  ctx.beginPath();
  ctx.arc(cx, 168, 52, 0, Math.PI * 2);
  ctx.fillStyle = "#0F2A4A";
  ctx.fill();
  ctx.fillStyle = "#F6C445";
  ctx.font = "bold 42px serif";
  ctx.textAlign = "center";
  ctx.fillText("◆", cx, 184);

  ctx.fillStyle = "#0F2A4A";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText(org, cx, 268);

  ctx.strokeStyle = "#B9A86B";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(M, 300);
  ctx.lineTo(PAGE_W - M, 300);
  ctx.stroke();

  ctx.fillStyle = "#12324F";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(heading, cx, 368);

  ctx.fillStyle = "#4A5A6A";
  ctx.font = "italic 24px Georgia, serif";
  ctx.fillText(subheading, cx, 412);
  return 480;
}

function drawRows(ctx: CanvasRenderingContext2D, rows: [string, string][], startY: number): number {
  let y = startY;
  ctx.textAlign = "left";
  for (const [label, value] of rows) {
    ctx.fillStyle = "#5A6B7C";
    ctx.font = "24px Helvetica, Arial, sans-serif";
    ctx.fillText(label.toUpperCase(), M, y);
    ctx.fillStyle = "#12263A";
    ctx.font = "bold 28px Helvetica, Arial, sans-serif";
    ctx.fillText(value, M + 320, y);
    y += 58;
  }
  return y + 12;
}

function drawCourses(ctx: CanvasRenderingContext2D, courses: SeedCourse[], startY: number): number {
  let y = startY;
  ctx.fillStyle = "#0F2A4A";
  ctx.fillRect(M, y - 38, PAGE_W - 2 * M, 52);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 24px Helvetica, Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("COURSE CODE", M + 16, y);
  ctx.fillText("COURSE TITLE", M + 260, y);
  ctx.fillText("UNITS", M + 780, y);
  ctx.fillText("GRADE", M + 920, y);
  y += 26;
  for (const c of courses) {
    y += 48;
    ctx.fillStyle = "#1B2A3A";
    ctx.font = "26px Helvetica, Arial, sans-serif";
    ctx.fillText(c.code, M + 16, y);
    ctx.fillText(c.title, M + 260, y);
    ctx.fillText(String(c.units || "—"), M + 800, y);
    ctx.font = "bold 26px Helvetica, Arial, sans-serif";
    ctx.fillText(c.grade, M + 935, y);
    ctx.strokeStyle = "#E3DFD6";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, y + 14);
    ctx.lineTo(PAGE_W - M, y + 14);
    ctx.stroke();
  }
  return y + 40;
}

function drawAmount(ctx: CanvasRenderingContext2D, amount: string, y: number): number {
  ctx.fillStyle = "#0F2A4A";
  ctx.fillRect(M, y, 520, 96);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 52px Helvetica, Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(amount, M + 28, y + 64);
  return y + 130;
}

function drawStamp(ctx: CanvasRenderingContext2D, label: string): void {
  const x = PAGE_W - 400;
  const y = PAGE_H - 460;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.22);
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = "#C0392B";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 190, 88, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#C0392B";
  ctx.font = "bold 44px Helvetica, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, 0, 16);
  ctx.font = "20px Helvetica, Arial, sans-serif";
  ctx.fillText("★ UNIVERSITY OF LAGOS ★", 0, 52);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawFooter(ctx: CanvasRenderingContext2D, note: string): void {
  ctx.fillStyle = "#6B7A8A";
  ctx.font = "22px Helvetica, Arial, sans-serif";
  ctx.textAlign = "left";
  const wrapped = note.length > 80 ? `${note.slice(0, 78)}…` : note;
  ctx.fillText(wrapped, M, PAGE_H - 170);
  ctx.strokeStyle = "#9AA7B4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, PAGE_H - 130);
  ctx.lineTo(M + 380, PAGE_H - 130);
  ctx.stroke();
  ctx.fillStyle = "#12263A";
  ctx.font = "22px Helvetica, Arial, sans-serif";
  ctx.fillText("Authorised Signature", M, PAGE_H - 104);
  ctx.fillStyle = "#6B7A8A";
  ctx.font = "20px Helvetica, Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("DOCvault archival copy", PAGE_W - M, PAGE_H - 104);
}

/** Draw the clean "official" document. */
export function renderSeedDocument(spec: SeedDocSpec): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");

  drawPaperBase(ctx);
  let y = drawHeader(ctx, spec.org, spec.heading, spec.subheading);
  y = drawRows(ctx, spec.rows, y);
  if (spec.courses && spec.courses.length > 0) {
    y = drawCourses(ctx, spec.courses, y);
  }
  if (spec.amount) {
    y = drawAmount(ctx, spec.amount, y);
  }
  if (spec.stamp) drawStamp(ctx, spec.stamp);
  drawFooter(ctx, spec.footerNote);
  return canvas;
}

/** Simulate a sloppy phone capture: tilt, shadow, noise, weak contrast. */
export function distortForCamera(clean: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = PAGE_W + 120;
  out.height = PAGE_H + 120;
  const ctx = out.getContext("2d");
  if (!ctx) return clean;

  // Dark table background
  ctx.fillStyle = "#2E2A24";
  ctx.fillRect(0, 0, out.width, out.height);

  ctx.save();
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate(((Math.random() * 2.4 - 1.2) * Math.PI) / 180);
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = 14;
  ctx.shadowOffsetY = 18;
  ctx.drawImage(clean, -PAGE_W / 2, -PAGE_H / 2);
  ctx.restore();

  // Low-contrast wash + diagonal shadow band
  ctx.fillStyle = "rgba(60,50,35,0.16)";
  ctx.fillRect(0, 0, out.width, out.height);
  const grad = ctx.createLinearGradient(0, 0, out.width, out.height);
  grad.addColorStop(0, "rgba(0,0,0,0.28)");
  grad.addColorStop(0.45, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, out.width, out.height);

  // Sensor noise
  const noise = ctx.getImageData(0, 0, out.width, out.height);
  const nd = noise.data;
  for (let i = 0; i < nd.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    nd[i] = Math.min(255, Math.max(0, nd[i] + n));
    nd[i + 1] = Math.min(255, Math.max(0, nd[i + 1] + n));
    nd[i + 2] = Math.min(255, Math.max(0, nd[i + 2] + n));
  }
  ctx.putImageData(noise, 0, 0);
  return out;
}
