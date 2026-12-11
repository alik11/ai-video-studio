export const STYLES = ['Gerçekçi', 'Sinematik', 'Anime', '3D animasyon', 'Çizgi film', 'Reklam filmi', 'Belgesel'];
export const CAMERAS = ['Yok', 'Yavaş yakınlaşma', 'Yavaş uzaklaşma', 'Sağa pan', 'Sola pan', 'Orbit', 'El kamerası'];
export const RESOLUTIONS = ['480p', '720p', '1080p'];
export const ASPECTS = ['16:9', '9:16', '1:1'];

export const CAMERA_PROMPTS: Record<string, string> = {
  'Yavaş yakınlaşma': 'kamera yavaşça yakınlaşır',
  'Yavaş uzaklaşma': 'kamera yavaşça uzaklaşır',
  'Sağa pan': 'kamera sağa doğru kayar',
  'Sola pan': 'kamera sola doğru kayar',
  'Orbit': 'kamera nesnenin etrafında döner',
  'El kamerası': 'hafif el kamerası hareketi',
};

export function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Yalnızca JPG, PNG veya WEBP yükleyin.'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Görsel en fazla 8 MB olabilir.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.readAsDataURL(file);
  });
}
