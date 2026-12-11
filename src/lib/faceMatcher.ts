'use client';

export interface MatchedPhoto {
  url: string;
  title: string;
  distance: number;
  confidence: number;
}

type FaceApiModule = typeof import('@vladmandic/face-api');

let modelsPromise: Promise<FaceApiModule> | null = null;

async function ensureFaceApiModels(): Promise<FaceApiModule> {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const faceapi = await import('@vladmandic/face-api');
      const modelUrl = '/models/face-api';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(modelUrl),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(modelUrl),
        faceapi.nets.faceRecognitionNet.loadFromUri(modelUrl),
      ]);
      return faceapi;
    })().catch(err => {
      modelsPromise = null;
      throw err;
    });
  }
  return modelsPromise;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat gambar: ${src}`));
    img.src = src;
  });
}

/**
 * Uses face descriptors extracted from the member's profile photo to find matching faces across event gallery photos.
 * All inference runs locally in the user's browser against local `/models/face-api` weights.
 */
export async function matchMemberPhotos(
  avatarUrl: string,
  photos: { url: string; title: string }[],
  onProgress?: (msg: string) => void
): Promise<MatchedPhoto[]> {
  if (!avatarUrl) throw new Error('Upload foto profil wajah terlebih dahulu.');
  if (!photos.length) return [];

  onProgress?.('Memuat model AI pengenalan wajah…');
  const faceapi = await ensureFaceApiModels();
  const detectorOpts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 });

  onProgress?.('Menganalisis pola wajah profil kamu…');
  const avatarImg = await loadImageElement(avatarUrl);
  const refDetection = await faceapi
    .detectSingleFace(avatarImg, detectorOpts)
    .withFaceLandmarks(true)
    .withFaceDescriptor();

  if (!refDetection) {
    throw new Error(
      'Wajah di foto profil kamu kurang jelas terdeteksi. Ganti foto profil dengan foto wajah menghadap depan dan pencahayaan jelas.'
    );
  }

  const refDescriptor = refDetection.descriptor;
  const matched: MatchedPhoto[] = [];

  for (let i = 0; i < photos.length; i++) {
    const item = photos[i];
    onProgress?.(`Memindai foto ${i + 1} dari ${photos.length}…`);
    try {
      const img = await loadImageElement(item.url);
      const faces = await faceapi
        .detectAllFaces(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.35 }))
        .withFaceLandmarks(true)
        .withFaceDescriptors();

      let bestDist = Infinity;
      for (const f of faces) {
        const dist = faceapi.euclideanDistance(refDescriptor, f.descriptor);
        if (dist < bestDist) bestDist = dist;
      }

      if (bestDist < 0.58) {
        const confidence = Math.max(55, Math.min(99, Math.round((1 - bestDist / 0.85) * 100)));
        matched.push({ url: item.url, title: item.title, distance: bestDist, confidence });
      }
    } catch {
      // Skip unreadable/CORS-blocked external URLs silently
    }
  }

  return matched.sort((a, b) => a.distance - b.distance);
}
