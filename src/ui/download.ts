/** Saves text or bytes as a file in the browser. Nothing is sent anywhere. */
export function download(name: string, data: string | Uint8Array, type = "text/plain;charset=utf-8") {
  const part = typeof data === "string" ? data : new Uint8Array(data).buffer;
  const url = URL.createObjectURL(new Blob([part], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
