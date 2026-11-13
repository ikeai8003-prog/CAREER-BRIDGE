import React, { useState } from 'react';
import { UserProfileView } from '../components/profile/UserProfileView';
import { RaiseTicketModal } from '../components/tickets/RaiseTicketModal';
import { ReportPlacementModal } from '../components/profile/ReportPlacementModal';

interface ProfilePageProps {
  onNavigate: (tab: string) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate }) => {
  const [isRaiseTicketOpen, setIsRaiseTicketOpen] = useState(false);
  const [isReportPlacementOpen, setIsReportPlacementOpen] = useState(false);

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <UserProfileView
        onOpenRaiseTicket={() => setIsRaiseTicketOpen(true)}
        onOpenReportPlacement={() => setIsReportPlacementOpen(true)}
      />

      <RaiseTicketModal
        isOpen={isRaiseTicketOpen}
        onClose={() => setIsRaiseTicketOpen(false)}
        onTicketCreated={() => onNavigate('tickets')}
      />

      <ReportPlacementModal
        isOpen={isReportPlacementOpen}
        onClose={() => setIsReportPlacementOpen(false)}
        onSuccess={() => onNavigate('tickets')}
      />
    </div>
  );
};

