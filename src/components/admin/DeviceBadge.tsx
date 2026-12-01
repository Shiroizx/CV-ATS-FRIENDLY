import { Monitor, Smartphone, Tablet } from 'lucide-react';

interface DeviceBadgeProps {
  model?: string;
  os?: string;
  browser?: string;
  type?: string;
}

export default function DeviceBadge({ model, os, browser, type }: DeviceBadgeProps) {
  if (!model && !os && !browser) {
    return <span className="text-xs text-[#A3AED0] italic">Belum tercatat</span>;
  }

  const Icon = type === 'mobile' ? Smartphone : type === 'tablet' ? Tablet : Monitor;
  const sub = [os, browser].filter(Boolean).join(' · ');

  return (
    <div className="flex items-start gap-2.5 max-w-[230px]">
      <div className="w-7 h-7 rounded-lg bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div className="min-w-0">
        <div className="text-xs font-bold text-[#1B2559] truncate" title={model || 'Unknown'}>
          {model || 'Perangkat Tidak Diketahui'}
        </div>
        {sub && (
          <div className="text-[11px] font-medium text-[#A3AED0] truncate" title={sub}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}
