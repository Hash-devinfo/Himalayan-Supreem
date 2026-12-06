export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Returns a message when the file can't be used, otherwise null
export function checkImageFile(file: File, maxMb: number): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Please choose a JPG, PNG or WebP photo.';
  if (file.size > maxMb * 1024 * 1024) return `This photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. The largest allowed is ${maxMb} MB.`;
  return null;
}
