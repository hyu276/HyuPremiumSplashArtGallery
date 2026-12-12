'use client';

import { memo, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import ExpandedDownloadButton from '@/components/ExpandedDownloadButton';
import SkinRankBadge from '@/components/SkinRankBadge';
import { formatArtworkMetadata } from '@/lib/gallery-labels';
import { supportsCrossOriginImage } from '@/lib/expanded-artwork-download';
import {
  artworkExpandedUrl,
  artworkPreview,
  artworkSrcSet,
  type Artwork
} from '@/lib/catalogue';

const INITIAL_EAGER_COUNT = 6;

type PreviewHold = { width: number; height: number };

function titleFitBucket(value: string) {
  const length = Array.from(String(value || '').trim()).length;
  if (length >= 52) return 'xxlong';
  if (length >= 38) return 'xlong';
  if (length >= 28) return 'long';
  if (length >= 19) return 'medium';
  return 'short';
}

const ViewportPreview = memo(function ViewportPreview({
  src,
  srcSet,
  sizes,
  alt,
  eager,
  suspendLoad,
  holdSize
}: {
  src: string;
  srcSet: string;
  sizes: string;
  alt: string;
  eager: boolean;
  suspendLoad: boolean;
  holdSize: PreviewHold | null;
}) {
  const node = useRef<HTMLImageElement>(null);
  const [armed, setArmed] = useState(eager);
  const holdStyle: CSSProperties | undefined = holdSize
    ? {
        left: '50%',
        top: '50%',
        right: 'auto',
        bottom: 'auto',
        width: `min(${Math.max(1, Math.round(holdSize.width))}px, calc(100% - 24px))`,
        height: 'auto',
        aspectRatio: `${Math.max(1, Math.round(holdSize.width))} / ${Math.max(1, Math.round(holdSize.height))}`,
        transform: 'translate(-50%,-50%)',
        filter: 'none',
        opacity: 1,
        transition: 'none',
        boxShadow: '0 18px 54px rgba(0,0,0,.28)'
      }
    : undefined;

  useEffect(() => {
    if (armed || suspendLoad) return;
    const image = node.current;
    if (!image) return;
    if (typeof IntersectionObserver === 'undefined') {
      setArmed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setArmed(true);
          observer.disconnect();
        }
      },
      { rootMargin: '320px 0px' }
    );
    observer.observe(image);
    return () => observer.disconnect();
  }, [armed, suspendLoad]);

  useEffect(() => {
    if (eager && !armed && !suspendLoad) setArmed(true);
  }, [eager, armed, suspendLoad]);

  return (
    <img
      ref={node}
      className="preview"
      style={holdStyle}
      src={armed ? src : undefined}
      srcSet={armed && srcSet ? srcSet : undefined}
      sizes={armed ? sizes : undefined}
      data-src={armed ? undefined : src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'low'}
    />
  );
});

const ExpandedArtwork = memo(function ExpandedArtwork({
  src,
  onReady
}: {
  src: string;
  onReady: () => void;
}) {
  const [ready, setReady] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    setReady(false);
    return () => {
      alive.current = false;
    };
  }, [src]);

  return (
    <img
      className={`full${ready ? ' ready' : ''}`}
      style={{ transition: 'none' }}
      src={src}
      crossOrigin={supportsCrossOriginImage(src) ? 'anonymous' : undefined}
      alt=""
      aria-hidden="true"
      loading="eager"
      decoding="async"
      fetchPriority="high"
      onLoad={() => {
        if (!alive.current) return;
        setReady(true);
        onReady();
      }}
    />
  );
});

export type ArtworkCardProps = {
  item: Artwork;
  index: number;
  expanded: boolean;
  pending: boolean;
  showSkinlineTag?: boolean;
  expandedUrl?: string;
  onToggle: (item: Artwork) => void;
  onOriginalReady: (itemId: string) => void;
};

const ArtworkCard = memo(function ArtworkCard({
  item,
  index,
  expanded,
  pending,
  showSkinlineTag = false,
  expandedUrl,
  onToggle,
  onOriginalReady
}: ArtworkCardProps) {
  const cardNode = useRef<HTMLDivElement>(null);
  const [previewHold, setPreviewHold] = useState<PreviewHold | null>(null);
  const imageAlt = `${item.name} - ${item.category}, splash art game, hạng skin ${item.rank}`;
  const motionStyle = { '--art-motion-delay': `${Math.min(index, 12) * 18}ms` } as CSSProperties;
  const expandedSrc = expandedUrl || artworkExpandedUrl(item);
  const primarySkinline = showSkinlineTag ? item.skinlines?.[0] || '' : '';
  const previewSrc = artworkPreview(item, 960);
  const previewSrcSet = artworkSrcSet(item);
  const previewSizes = '(max-width: 760px) 50vw, (max-width: 1200px) 50vw, 33vw';
  const actionLabel = pending ? 'Đang tải ảnh lớn' : expanded ? 'Thu gọn' : 'Mở rộng';
  const loadingLayerStyle: CSSProperties | undefined =
    expanded && pending
      ? {
          background:
            'radial-gradient(circle at 50% 42%,rgba(67,220,255,.10),transparent 34%),linear-gradient(135deg,#12191a 0%,#0b0e0e 55%,#080908 100%)'
        }
      : undefined;

  const toggleCard = () => {
    if (!expanded) {
      const rect = cardNode.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        setPreviewHold({ width: rect.width, height: rect.height });
      }
    }
    onToggle(item);
  };

  const handleCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleCard();
    }
  };

  return (
    <div
      ref={cardNode}
      role="button"
      tabIndex={0}
      style={motionStyle}
      className={`art-card${expanded ? ' expanded' : ''}${pending ? ' pending-expand' : ''}`}
      data-id={item.id}
      aria-expanded={expanded}
      aria-busy={pending}
      aria-label={`${actionLabel} ${item.name}`}
      onClick={toggleCard}
      onKeyDown={handleCardKeyDown}
    >
      {expanded ? (
        <>
          <span className="art-expanded-top">
            <span className="card-number">{String(index + 1).padStart(2, '0')}</span>
            <span className="art-expanded-badges">
              {item.isVietnameseSkin ? (
                <span className="vn-skin-badge" title="Skin Việt Nam">
                  <img
                    src="/brand/vietnam-skin-badge.webp"
                    alt="Skin Việt Nam"
                    loading="eager"
                    decoding="async"
                  />
                </span>
              ) : null}
              <SkinRankBadge rank={item.rank} imageUrl={item.rankBadge} centered />
            </span>
          </span>
          <span className="art-image-layer" style={loadingLayerStyle}>
            <ViewportPreview
              src={previewSrc}
              srcSet={previewSrcSet}
              sizes={previewSizes}
              alt={imageAlt}
              eager={false}
              suspendLoad={true}
              holdSize={previewHold}
            />
            <ExpandedArtwork src={expandedSrc} onReady={() => onOriginalReady(item.id)} />
          </span>
          <span className="art-expanded-bottom">
            <span className="card-copy">
              <span className="card-meta-line">
                <span className="card-meta">{formatArtworkMetadata(item.category)}</span>
                <span className="card-meta-divider" aria-hidden="true">
                  |
                </span>
                <span className="card-credit" title={`Credit: ${item.credit}`}>
                  CREDIT: {formatArtworkMetadata(item.credit)}
                </span>
                {primarySkinline ? (
                  <>
                    <span className="card-meta-divider" aria-hidden="true">
                      |
                    </span>
                    <span className="card-skinline-tag is-expanded">{primarySkinline}</span>
                  </>
                ) : null}
              </span>
              <strong className="card-title" data-title-fit={titleFitBucket(item.name)}>
                {item.name}
              </strong>
              {item.description ? <span className="card-description">{item.description}</span> : null}
            </span>
            <span className="art-expanded-actions">
              <ExpandedDownloadButton
                cardRef={cardNode}
                item={item}
                expandedSrc={expandedSrc}
                pending={pending}
              />
              <span className="expand-mark" aria-hidden="true">
                {pending ? '…' : '−'}
              </span>
            </span>
          </span>
        </>
      ) : (
        <>
          <span className="art-image-layer" style={loadingLayerStyle}>
            <ViewportPreview
              src={previewSrc}
              srcSet={previewSrcSet}
              sizes={previewSizes}
              alt={imageAlt}
              eager={index < INITIAL_EAGER_COUNT}
              suspendLoad={false}
              holdSize={null}
            />
          </span>
          <span className="shade" aria-hidden="true"></span>
          <span className="card-number">{String(index + 1).padStart(2, '0')}</span>
          <SkinRankBadge rank={item.rank} imageUrl={item.rankBadge} />
          <span className="expand-mark" aria-hidden="true">
            {pending ? '…' : '+'}
          </span>
          <span className="card-copy">
            {primarySkinline ? (
              <span className="card-meta-row">
                <span className="card-meta">{item.category}</span>
                <span className="card-skinline-tag">{primarySkinline}</span>
              </span>
            ) : (
              <span className="card-meta">{item.category}</span>
            )}
            <strong className="card-title" data-title-fit={titleFitBucket(item.name)}>
              {item.name}
            </strong>
            {item.description ? <span className="card-description">{item.description}</span> : null}
            <span className="card-bottom">
              <span className="credit">CREDIT ẢNH · {item.credit}</span>
            </span>
          </span>
        </>
      )}
    </div>
  );
});

export default ArtworkCard;
