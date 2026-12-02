import type { DecorImage } from '../lib/decor';
import { useLoadWhenNear } from '../lib/useLoadWhenNear';
import { usePreloadedPicture } from '../lib/usePreloadedPicture';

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
 *   first screen is up and the picture is within 1.5 screens of the viewport
 *   (lib/useLoadWhenNear); the full picture is then loaded and decoded off the
 *   page and replaces the preview only when it can be painted at once;
 * - small decor without a preview (seals, the shanyrak) is not an <img> at
 *   all until then: an empty box of the same size stands in for it.
 */
export function DecorPicture({ image, className }: DecorPictureProps) {
  const [ref, near] = useLoadWhenNear<HTMLElement>();
  const sources = image.avif ? [{ type: 'image/avif', srcSet: image.avif }] : [];
  const full = usePreloadedPicture(near, sources, { src: image.webp });
  if (!full && !image.lqip) {
    return <span ref={ref} className={className} data-decor={image.name} aria-hidden="true" />;
  }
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
        // Already loaded and decoded when it becomes the src (see above).
        loading="eager"
        decoding={full ? 'sync' : 'async'}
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
