import React from 'react';
import { LandingHero } from './LandingHero';
import { EmptyDashboard } from './EmptyDashboard';
import { FeaturePreviewCards } from './FeaturePreviewCards';
import { SampleReportPreview } from './SampleReportPreview';
import { AnalysisSettings } from '../types';

interface LandingViewProps {
  onStartAnalysis: (url: string, settings: AnalysisSettings) => void;
  isLoading: boolean;
  loadingMessage: string;
  onFocusInput: () => void;
  onOpenAuthPage?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onStartAnalysis,
  isLoading,
  loadingMessage,
  onFocusInput,
  onOpenAuthPage,
}) => {
  return (
    <div id="landing-view-container" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24">
      {/* Hero Section with URL input & Analysis Settings */}
      <LandingHero
        onStartAnalysis={onStartAnalysis}
        isLoading={isLoading}
        loadingMessage={loadingMessage}
        onOpenAuthPage={onOpenAuthPage}
      />

      <SampleReportPreview />

      {/* Empty Dashboard section */}
      <EmptyDashboard onFocusInput={onFocusInput} />

      {/* 6 Feature Preview Cards */}
      <FeaturePreviewCards />
    </div>
  );
};
