import React from 'react';
import { PregnancyHealthcareVisitsPage } from './PregnancyHealthcareVisitsPage';

interface AppointmentsPageProps {
  onNavigate: (tab: string) => void;
}

export const AppointmentsPage: React.FC<AppointmentsPageProps> = ({ onNavigate }) => {
  return <PregnancyHealthcareVisitsPage onNavigate={onNavigate} viewMode="appointments" />;
};
