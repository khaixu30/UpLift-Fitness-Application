import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { ProfileWizard } from '../components/ProfileWizard';
import { updateProfile, type ProfileUpdateInput } from '../api/profile';
import { useAuth } from '../context/AuthContext';

export default function ProfileEditScreen() {
  const router = useRouter();
  const { profile, setProfileState } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (data: ProfileUpdateInput) => {
    setSaving(true);
    setError(null);
    try {
      const saved = await updateProfile(data);
      setProfileState(saved);
      router.back();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProfileWizard
      initial={profile}
      saving={saving}
      error={error}
      onCancel={() => router.back()}
      onComplete={handleSave}
    />
  );
}
