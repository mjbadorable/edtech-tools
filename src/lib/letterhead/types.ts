export interface Letterhead {
  /** Full-page A4 portrait background as a PNG or JPEG data URL. */
  dataUrl: string;
  name: string;
  source: 'default' | 'upload';
  width: number;
  height: number;
  updatedAt: string;
}
