import React, { useState } from 'react';
import { ProfileWizard } from '../components/ProfileWizard';
import { updateProfile, type ProfileUpdateInput } from '../api/profile';
import { useAuth } from '../context/AuthContext';

export default function OnboardingScreen() {
  const { setProfileState } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (data: ProfileUpdateInput) => {
    setSaving(true);
    setError(null);
    try {
      const saved = await updateProfile(data);
      setProfileState(saved);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  return <ProfileWizard saving={saving} error={error} onComplete={handleSave} />;
}
