import type { DecorImage } from '../lib/decor';
import { useLoadWhenNear } from '../lib/useLoadWhenNear';

interface DecorPictureProps {
  image: DecorImage;
  className?: string | undefined;
}

/**
 * A decorative picture from public/decor: AVIF when there is one, WebP
 * otherwise; empty alt, fixed ratio. The <img> always has a real src, so the
 * page never shows a broken-image icon or an empty frame (print and screenshot
 * tools included):
 * - with a preview (lqip) in the manifest, the preview is the src until the
 *   page has loaded, gone idle and the picture is near the viewport; then the
 *   full picture replaces it (the preview stays as background meanwhile);
 * - small decor without a preview (seals, the shanyrak) is not an <img> at
 *   all until then: an empty box of the same size stands in for it.
 */
export function DecorPicture({ image, className }: DecorPictureProps) {
  const [ref, near] = useLoadWhenNear<HTMLElement>();
  if (!near && !image.lqip) {
    return <span ref={ref} className={className} data-decor={image.name} aria-hidden="true" />;
  }
  const full = near;
  return (
    <picture>
      {full && image.avif ? <source type="image/avif" srcSet={image.avif} /> : null}
      <img
        ref={ref}
        className={className}
        data-decor={image.name}
        src={full ? image.webp : image.lqip}
        width={image.width}
        height={image.height}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        style={
          image.lqip
            ? {
                backgroundImage: `url("${image.lqip}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : undefined
        }
      />
    </picture>
  );
}
