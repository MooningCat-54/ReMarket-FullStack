import { useCallback, useEffect, useState } from 'react';
import {
  getProfileRating,
  submitProfileRating,
  type StoreRatingSummary,
} from '../../services/api';

interface ProfileRatingResult {
  profileId: number;
  summary?: StoreRatingSummary;
  error?: string;
}

export function useProfileRating(
  profileId: number,
  raterId: number | undefined,
  onSummaryChange?: (summary: StoreRatingSummary | null, error?: string) => void,
) {
  const [result, setResult] = useState<ProfileRatingResult | null>(null);
  const [selectedRating, setSelectedRating] = useState(0);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getProfileRating(profileId)
      .then((summary) => {
        if (!active) return;
        setResult({ profileId, summary });
        setSelectedRating(summary.user_rating ?? 0);
        onSummaryChange?.(summary);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Profil puanları yüklenemedi.';
        setResult({ profileId, error: message });
        onSummaryChange?.(null, message);
      });

    return () => {
      active = false;
    };
  }, [onSummaryChange, profileId, raterId]);

  const submitRating = useCallback(async () => {
    if (!raterId || selectedRating < 1) return;

    setSaving(true);
    setSuccess(null);
    try {
      const summary = await submitProfileRating(profileId, selectedRating);
      setResult({ profileId, summary });
      onSummaryChange?.(summary);
      setSuccess('Puanın kaydedildi.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Profil puanlanamadı.';
      setResult((current) => ({
        profileId,
        summary: current?.profileId === profileId ? current.summary : undefined,
        error: message,
      }));
      onSummaryChange?.(null, message);
    } finally {
      setSaving(false);
    }
  }, [onSummaryChange, profileId, raterId, selectedRating]);

  const currentResult = result?.profileId === profileId ? result : null;
  return {
    summary: currentResult?.summary ?? null,
    loading: currentResult === null,
    error: currentResult?.error ?? null,
    selectedRating,
    setSelectedRating: (value: number) => {
      setSelectedRating(value);
      setSuccess(null);
    },
    saving,
    success,
    submitRating,
  };
}
