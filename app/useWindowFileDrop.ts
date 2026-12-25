import { useEffect, useEffectEvent } from 'react';

// Without this, a file dropped outside a drop zone makes the browser open it in
// place of the app, and the work on the page is lost.
export function useWindowFileDrop(onFiles: (files: File[]) => void) {
  const handleFiles = useEffectEvent(onFiles);

  useEffect(() => {
    const isFileDrag = (event: DragEvent) => event.dataTransfer?.types.includes('Files');
    const handleDragOver = (event: DragEvent) => {
      if (isFileDrag(event)) event.preventDefault();
    };
    const handleDrop = (event: DragEvent) => {
      // A drop zone that already took the files has called preventDefault.
      if (!isFileDrag(event) || event.defaultPrevented) return;
      event.preventDefault();
      handleFiles(Array.from(event.dataTransfer!.files));
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);
}
