import React from 'react';

interface DynamicDashboardSectionProps {
  id: string;
  badge: string;
  badgeColorClass?: string;
  title: string;
  icon: React.ReactNode;
  iconBgClass?: string;
  actionButton?: React.ReactNode;
  children: React.ReactNode;
}

export const DynamicDashboardSection: React.FC<DynamicDashboardSectionProps> = ({
  id,
  badge,
  badgeColorClass = 'text-[#A84F70] bg-[#F8E8ED] border-[#D58AA0]/30',
  title,
  icon,
  iconBgClass = 'bg-[#F8E8ED] text-[#A84F70] border-[#D58AA0]/30',
  actionButton,
  children,
}) => {
  return (
    <section id={id} className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold border shrink-0 ${iconBgClass}`}>
            {icon}
          </div>
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border inline-block ${badgeColorClass}`}>
              {badge}
            </span>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#243B5A] mt-0.5">
              {title}
            </h3>
          </div>
        </div>
        {actionButton && <div className="flex items-center gap-2 shrink-0">{actionButton}</div>}
      </div>
      {children}
    </section>
  );
};
