import React from 'react';
import { MembershipProvider } from './Membership';
import { ModernApp } from './v2/ModernApp';
import './styles/v2.css';

export const App: React.FC = () => (
  <MembershipProvider>
    <ModernApp />
  </MembershipProvider>
);
