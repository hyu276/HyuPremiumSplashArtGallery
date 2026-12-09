'use client';

import { useState, type MouseEvent, type RefObject } from 'react';
import type { Artwork } from '@/lib/catalogue';
import { downloadExpandedArtwork } from '@/lib/expanded-artwork-download';

type ExpandedDownloadButtonProps = {
  cardRef: RefObject<HTMLElement | null>;
  item: Artwork;
  expandedSrc: string;
  pending: boolean;
};

export default function ExpandedDownloadButton({
  cardRef,
  item,
  expandedSrc,
  pending
}: ExpandedDownloadButtonProps) {
  const [downloading, setDownloading] = useState(false);

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (pending || downloading || !cardRef.current) return;
    setDownloading(true);
    try {
      await downloadExpandedArtwork(cardRef.current, item, expandedSrc);
    } catch {
      // Fallback: avoid breaking card UI if browser blocks canvas export
    } finally {
      setDownloading(false);
    }
  };

  const disabled = pending || downloading;
  const label = downloading
    ? 'Đang tạo ảnh tải xuống'
    : pending
      ? 'Đang tải ảnh lớn'
      : `Tải ảnh ${item.name}`;

  return (
    <button
      type="button"
      className={`art-download-btn${downloading ? ' is-downloading' : ''}`}
      aria-label={label}
      title={pending ? 'Đang tải ảnh lớn...' : 'Tải ảnh expanded artwork'}
      disabled={disabled}
      onClick={handleClick}
    >
      <svg
        className="art-download-icon"
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M4 19h16" />
      </svg>
      <span className="art-download-label">{downloading ? 'Đang tải…' : 'Tải ảnh'}</span>
    </button>
  );
}
