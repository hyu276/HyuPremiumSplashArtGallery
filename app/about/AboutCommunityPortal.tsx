'use client';

import type { PointerEvent as ReactPointerEvent } from 'react';
import { useRef } from 'react';

export type PortalAvatar = {
  id: number;
  name: string;
  src: string;
};

type SecondaryActionRow = {
  key: string;
  href: string;
  label: string;
  tag: string;
  ariaLabel: string;
  tone: 'gold' | 'live';
};

type AboutCommunityPortalProps = {
  avatars: PortalAvatar[];
  totalMembers: number;
  zaloUrl: string;
  perksUrl: string;
  activityUrl: string;
};

function canUseFinePointerMotion(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return window.matchMedia('(pointer: fine)').matches;
}

function ExternalArrowIcon({ className, size }: { className: string; size: number }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={size >= 18 ? '2.6' : '2.2'}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={true}
    >
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>
  );
}

export function AboutCommunityPortal({
  avatars,
  totalMembers,
  zaloUrl,
  perksUrl,
  activityUrl
}: AboutCommunityPortalProps) {
  const portalRef = useRef<HTMLDivElement>(null);
  const joinRef = useRef<HTMLAnchorElement>(null);
  const extraCount = Math.max(0, totalMembers - avatars.length);

  const secondaryRows: SecondaryActionRow[] = [
    {
      key: 'perks',
      href: perksUrl,
      label: 'Đặc quyền khi gia nhập',
      tag: 'Quyền lợi thành viên',
      ariaLabel: 'Xem đặc quyền khi gia nhập đội ngũ Hyu Premium (mở tab mới)',
      tone: 'gold'
    },
    {
      key: 'activity',
      href: activityUrl,
      label: 'Xem hoạt động của chúng tôi',
      tag: 'Tiến độ & Thử thách',
      ariaLabel: 'Xem hoạt động của chúng tôi trên trang theo dõi nhiệm vụ (mở tab mới)',
      tone: 'live'
    }
  ];

  const handlePortalPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const node = portalRef.current;
    if (!node || !canUseFinePointerMotion()) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty('--px', `${Math.round(event.clientX - rect.left)}px`);
    node.style.setProperty('--py', `${Math.round(event.clientY - rect.top)}px`);
  };

  const handleJoinPointerMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    const node = joinRef.current;
    if (!node || !canUseFinePointerMotion()) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty('--bx', `${Math.round(event.clientX - rect.left)}px`);
    node.style.setProperty('--by', `${Math.round(event.clientY - rect.top)}px`);
  };

  return (
    <div
      ref={portalRef}
      className="about-portal"
      role="region"
      aria-label="Gia nhập cộng đồng, xem đặc quyền và theo dõi hoạt động Hyu Premium"
      onPointerMove={handlePortalPointerMove}
    >
      <div className="about-portal-top">
        {avatars.length ? (
          <div className="about-portal-avatars" aria-hidden={true}>
            {avatars.map((member) => (
              <img
                key={member.id}
                className="about-portal-avatar"
                src={member.src}
                width={34}
                height={34}
                alt=""
                decoding="async"
              />
            ))}
            {extraCount > 0 ? (
              <span className="about-portal-more">+{extraCount}</span>
            ) : null}
          </div>
        ) : null}
        <div className="about-portal-heading">
          <span className="about-portal-eyebrow">Cộng đồng Hyu · Mở cửa</span>
          <p className="about-portal-stat">
            Cùng đội ngũ sáng tạo, học hỏi và phát triển
          </p>
        </div>
      </div>

      <a
        ref={joinRef}
        className="about-join-hero"
        href={zaloUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Gia nhập cùng chúng tôi qua nhóm Zalo cộng đồng (mở tab mới)"
        onPointerMove={handleJoinPointerMove}
      >
        <span className="about-join-copy">
          <span className="about-join-title">Gia nhập cùng chúng tôi</span>
          <span className="about-join-sub">
            Vô vàn quyền lợi đặc biệt và Kiến thức độc quyền
          </span>
        </span>
        <span className="about-join-launch">
          <ExternalArrowIcon className="about-join-arrow is-primary" size={18} />
          <ExternalArrowIcon className="about-join-arrow is-clone" size={18} />
        </span>
      </a>

      <div className="about-portal-links">
        {secondaryRows.map((row) => (
          <a
            key={row.key}
            className="about-activity-row"
            href={row.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={row.ariaLabel}
          >
            <span className="about-activity-left">
              <span className={`about-activity-dot-ring${row.tone === 'gold' ? ' is-gold' : ''}`}>
                <span className="about-activity-dot" />
              </span>
              <span className="about-activity-label">{row.label}</span>
            </span>
            <span className="about-activity-right">
              <span className={`about-activity-tag${row.tone === 'gold' ? ' is-gold' : ''}`}>
                {row.tag}
              </span>
              <ExternalArrowIcon className="about-activity-arrow" size={15} />
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}