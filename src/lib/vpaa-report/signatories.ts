/** Kept free of jsPDF so the page can load and edit signatories without pulling the PDF library in. */
export interface SignatoryInfo {
  name: string;
  title: string;
  /** Optional transparent PNG/JPEG data URL stamped above the signature line on Page 1. */
  signatureDataUrl?: string;
}

export interface ReportSignatories {
  preparedBy: SignatoryInfo;
  notedBy: SignatoryInfo;
}

export const DEFAULT_SIGNATORIES: ReportSignatories = {
  preparedBy: { name: 'MR. MARVIN JHAY B. ADORABLE', title: 'EdTecheSS Support' },
  notedBy: { name: 'MARY MICCA F BARTONICO, MBM', title: 'Supervisor, Laboratories & Educational Technology' },
};

export const SIGNATORIES_STORAGE_KEY = 'vpaa-report-signatories';
const MAX_LEN = 120;
const MAX_SIG_LEN = 400_000;
// PNG/JPEG only: the two formats the PDF renderer stamps (uploads are always normalized to PNG).
const SIG_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/;

function clean(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const t = v.replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
  return t || fallback; // a blank field falls back to the default instead of printing an empty signature
}

function cleanSignature(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  if (!trimmed || trimmed.length > MAX_SIG_LEN) return undefined;
  return SIG_DATA_URL_RE.test(trimmed) ? trimmed : undefined;
}

/** Accepts anything (stored JSON may be stale or hand-edited) and returns a complete, trimmed value. */
export function normalizeSignatories(raw: unknown): ReportSignatories {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, Record<string, unknown> | undefined>;
  const d = DEFAULT_SIGNATORIES;
  const prepSig = cleanSignature(r.preparedBy?.signatureDataUrl);
  const notedSig = cleanSignature(r.notedBy?.signatureDataUrl);
  return {
    preparedBy: {
      name: clean(r.preparedBy?.name, d.preparedBy.name),
      title: clean(r.preparedBy?.title, d.preparedBy.title),
      ...(prepSig ? { signatureDataUrl: prepSig } : {}),
    },
    notedBy: {
      name: clean(r.notedBy?.name, d.notedBy.name),
      title: clean(r.notedBy?.title, d.notedBy.title),
      ...(notedSig ? { signatureDataUrl: notedSig } : {}),
    },
  };
}

export function loadSignatories(): ReportSignatories {
  try {
    const s = localStorage.getItem(SIGNATORIES_STORAGE_KEY);
    return normalizeSignatories(s ? JSON.parse(s) : null);
  } catch {
    return DEFAULT_SIGNATORIES; // storage blocked or corrupt JSON
  }
}

/** Returns false when the browser refused the write (private mode, quota). */
export function saveSignatories(value: ReportSignatories): boolean {
  try {
    localStorage.setItem(SIGNATORIES_STORAGE_KEY, JSON.stringify(normalizeSignatories(value)));
    return true;
  } catch {
    return false;
  }
}

export function resetSignatories(): void {
  try {
    localStorage.removeItem(SIGNATORIES_STORAGE_KEY);
  } catch {
    /* nothing stored, nothing to reset */
  }
}
