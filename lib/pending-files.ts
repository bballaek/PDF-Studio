// Hands files picked on the home page to the tool page. They stay in browser
// memory, so this only survives client-side navigation, not a reload.
let pendingFiles: File[] = [];

export function setPendingFiles(files: File[]) {
  pendingFiles = files;
}

export function takePendingFiles() {
  const files = pendingFiles;
  pendingFiles = [];
  return files;
}
