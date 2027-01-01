/** Finds the file in a Google Drive link. Gives nothing for a folder or a link without a file. */
export function driveFile(link: string): { image: string; pages: string } | null {
  let u: URL; try { u = new URL(link.trim()); } catch { return null; } if (!/^(drive|docs)\.google\.com$/.test(u.hostname) || isFolder(link)) return null;
  const id = /\/d\/([\w-]{15,})/.exec(u.pathname)?.[1] || (/^[\w-]{15,}$/.test(u.searchParams.get("id") || "") ? u.searchParams.get("id") : ""); if (!id) return null;
  const k = u.searchParams.get("resourcekey"); const key = k && /^[\w-]+$/.test(k) ? "resourcekey=" + k : "";
  return { image: `https://drive.google.com/thumbnail?id=${id}&sz=w1600${key && "&" + key}`, pages: `https://drive.google.com/file/d/${id}/preview${key && "?" + key}` };
}
export const isFolder = (link: string) => /^https?:\/\/drive\.google\.com\/.*folders?\//.test(link.trim()) || /\/folderview/.test(link);
