import type { NamedPhoto } from '../types/sensor';

export interface ShareableFile {
  fileName: string;
  blob: Blob;
  mimeType: string;
}

// O Chrome do Android descarta downloads disparados em sequência muito rápida,
// então espaçamos cada arquivo um pouco.
const DOWNLOAD_INTERVAL_MS = 400;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Baixa cada arquivo para a pasta Downloads do aparelho.
 * Usado no lugar do compartilhamento porque o OneDrive corporativo (Intune)
 * bloqueia arquivos recebidos de apps não gerenciados como o Chrome; o usuário
 * carrega os arquivos baixados pelo próprio app do OneDrive.
 */
export async function downloadFiles(files: ShareableFile[]): Promise<void> {
  for (const [index, file] of files.entries()) {
    if (index > 0) await wait(DOWNLOAD_INTERVAL_MS);
    const url = URL.createObjectURL(new Blob([file.blob], { type: file.mimeType }));
    const link = document.createElement('a');
    link.href = url;
    link.download = file.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export function photosToFiles(photos: NamedPhoto[]): ShareableFile[] {
  return photos.map((p) => ({ fileName: p.fileName, blob: p.blob, mimeType: 'image/jpeg' }));
}
