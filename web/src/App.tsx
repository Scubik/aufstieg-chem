import { MembershipProvider } from './Membership';
import React, { useCallback, useState } from 'react';
import { ClassicApp } from './ClassicApp';
import { ModernApp } from './v2/ModernApp';
import './styles/v2.css';

type DesignVersion = 'v2' | 'classic';

const VERSION_STORAGE_KEY = 'aufstieg_design_version';

function resolveInitialDesignVersion(): DesignVersion {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlVer = (params.get('version') || params.get('design') || '').toLowerCase();
    if (urlVer === 'classic' || urlVer === 'v1' || urlVer === 'old') {
      return 'classic';
    }
    if (urlVer === 'v2' || urlVer === 'new' || urlVer === 'modern') {
      return 'v2';
    }
    const saved = localStorage.getItem(VERSION_STORAGE_KEY);
    if (saved === 'classic') return 'classic';
  } catch {
    // ignore storage / URL errors
  }
  return 'v2';
}

export const App: React.FC = () => {
  const [designVersion, setDesignVersion] = useState<DesignVersion>(resolveInitialDesignVersion);

  const switchDesign = useCallback((next: DesignVersion) => {
    setDesignVersion(next);
    try {
      localStorage.setItem(VERSION_STORAGE_KEY, next);
      const url = new URL(window.location.href);
      url.searchParams.delete('design');
      if (next === 'classic') {
        url.searchParams.set('version', 'classic');
      } else {
        url.searchParams.delete('version');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  return (
    <MembershipProvider>
      {designVersion === 'classic'
        ? <ClassicApp onSwitchToModern={() => switchDesign('v2')} />
        : <ModernApp onSwitchToClassic={() => switchDesign('classic')} />}
    </MembershipProvider>
  );
};
