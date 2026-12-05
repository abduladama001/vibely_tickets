import React from 'react';
import { AuthForm } from '../components/AuthForm';

interface AuthPageProps {
  onNavigate: (path: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-[520px] mx-auto px-4 py-12 sm:py-16">
      <div className="rounded-[24px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 sm:p-8">
        <AuthForm variant="page" onNavigate={onNavigate} />
      </div>
    </div>
  );
};
