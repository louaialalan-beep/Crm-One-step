import React from 'react';
import { PhoneCall } from 'lucide-react';
import { useTelephony } from '../../context/TelephonyContext';
import type { CallRecordType } from '../../types/crm';

export interface ClickToCallButtonProps {
  phone?: string;
  recordId?: string;
  recordType?: CallRecordType;
  recordName?: string;
  leadUniqueId?: string;
  companyName?: string;
  variant?: 'inline' | 'icon' | 'button';
  label?: string;
  className?: string;
}

export const ClickToCallButton: React.FC<ClickToCallButtonProps> = ({
  phone,
  recordId,
  recordType,
  recordName,
  leadUniqueId,
  companyName,
  variant = 'inline',
  label,
  className = '',
}) => {
  const { startOutboundCall } = useTelephony();
  const cleanPhone = (phone || '').trim();

  if (!cleanPhone) {
    return variant === 'inline' ? (
      <span className="text-[#94A3B8]">—</span>
    ) : null;
  }

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    startOutboundCall({
      phone: cleanPhone,
      recordId,
      recordType,
      recordName,
      leadUniqueId,
      companyName,
    });
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleClick}
        title={`اتصال مباشر عبر الهاتف السحابي: ${cleanPhone}`}
        aria-label={`اتصال بـ ${recordName || cleanPhone}`}
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#10B981] hover:border-[#A7F3D0] hover:bg-[#ECFDF5] transition-colors cursor-pointer ${className}`}
      >
        <PhoneCall className="h-3.5 w-3.5" />
      </button>
    );
  }

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 text-[12px] font-bold text-[#047857] hover:bg-[#D1FAE5] transition-colors whitespace-nowrap cursor-pointer ${className}`}
      >
        <PhoneCall className="h-3.5 w-3.5 shrink-0" />
        <span>{label || 'اتصال هاتفي'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`اتصال فوري عبر الهاتف السحابي (${cleanPhone})`}
      className={`group inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#ECFDF5] hover:text-[#047857] transition-colors cursor-pointer max-w-full ${className}`}
    >
      <PhoneCall className="h-3.5 w-3.5 shrink-0 text-[#10B981] group-hover:scale-105 transition-transform" />
      <span dir="ltr" className="font-mono tabular-nums truncate">
        {cleanPhone}
      </span>
    </button>
  );
};
