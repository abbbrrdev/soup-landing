import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface PictureSource {
  srcSet: string;
  type?: string | undefined;
  media?: string | undefined;
  sizes?: string | undefined;
}

export interface PictureImage {
  src: string;
  srcSet?: string | undefined;
  sizes?: string | undefined;
}

/**
 * Loads and decodes a picture off the page — the same <source>s and <img>,
 * so the browser picks the same file the page will — and resolves when it can
 * be painted at once (or when it cannot be loaded: the page then shows what it
 * would anyway).
 */
export function preloadPicture(sources: PictureSource[], image: PictureImage): Promise<void> {
  const picture = document.createElement('picture');
  for (const s of sources) {
    const source = document.createElement('source');
    source.srcset = s.srcSet;
    if (s.type) source.type = s.type;
    if (s.media) source.media = s.media;
    if (s.sizes) source.sizes = s.sizes;
    picture.appendChild(source);
  }
  const img = document.createElement('img');
  img.decoding = 'async';
  if (image.sizes) img.sizes = image.sizes;
  if (image.srcSet) img.srcset = image.srcSet;
  img.src = image.src;
  picture.appendChild(img);
  if (typeof img.decode !== 'function') {
    return new Promise((resolve) => {
      if (img.complete) resolve();
      img.onload = img.onerror = () => resolve();
    });
  }
  return img.decode().catch(() => undefined);
}

/**
 * True once the picture, asked for when `active` turns true, is loaded and
 * decoded: swap the preview for it only then, so the preview never gives way
 * to an empty or half-drawn frame.
 */
export function usePreloadedPicture(
  active: boolean,
  sources: PictureSource[],
  image: PictureImage,
): boolean {
  const [ready, setReady] = useState(false);
  // Callers pass fresh arrays and objects on every render: the effect depends
  // on their content, so the latest values sit in a ref and `key` says when
  // the content changed.
  const key = JSON.stringify([sources, image]);
  const latest = useRef({ sources, image });
  useLayoutEffect(() => {
    latest.current = { sources, image };
  });
  useEffect(() => {
    if (!active || ready) return;
    let cancelled = false;
    const { sources, image } = latest.current;
    void preloadPicture(sources, image).then(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
  }, [active, ready, key]);
  return ready;
}
