const PNG_SIZE_PX = 1024;

const save = (href: string, fileName: string) => {
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  link.click();
};

/** Downloads a QR code: SVG scales to any label size, PNG suits most apps. */
export const downloadQrCode = async (
  url: string,
  name: string,
  format: 'svg' | 'png',
) => {
  const { toDataURL, toString } = await import('qrcode');
  // A lot number can hold characters that are not allowed in file names.
  const fileName = `${name.replace(/[^\p{L}\p{N}._-]+/gu, '-')}.${format}`;

  if (format === 'png') {
    save(await toDataURL(url, { width: PNG_SIZE_PX }), fileName);
    return;
  }
  const svg = await toString(url, { type: 'svg' });
  const objectUrl = URL.createObjectURL(
    new Blob([svg], { type: 'image/svg+xml' }),
  );
  save(objectUrl, fileName);
  URL.revokeObjectURL(objectUrl);
};
