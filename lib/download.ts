export function download(fileName: string, parts: BlobPart[], type: string) {
  const url = URL.createObjectURL(new Blob(parts, { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export const downloadJson = (fileName: string, data: object) =>
  download(fileName, [JSON.stringify(data, null, 2)], "application/json");
