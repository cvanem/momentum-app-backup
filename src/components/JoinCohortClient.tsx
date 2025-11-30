"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, Card, CardContent } from './ui';
import { ArrowLeft } from 'lucide-react';

export default function JoinCohortClient() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const normalizeInput = (val: string) => {
    const s = String(val || '');
    const cleaned = s.toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleaned.length > 3) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
    return cleaned;
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setMessage(null);
    const normalized = normalizeInput(inputValue || code || '');
    setCode(normalized);
    setInputValue(normalized);
    if (!normalized || !normalized.trim()) {
      setMessage({ type: 'error', text: 'Please enter a join code.' });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/cohorts/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ code: normalized.trim() })
      });
      const j = await res.json().catch(() => ({}));
      if (res.status === 201) {
        setMessage({ type: 'success', text: 'Joined cohort successfully. Redirecting...' });
        const cohortId = j?.cohortId;
        setTimeout(() => router.push(cohortId ? `/cohorts/${encodeURIComponent(String(cohortId))}` : `/cohorts/${encodeURIComponent(normalized.trim())}`), 800);
        return;
      }
      if (res.status === 404) {
        setMessage({ type: 'error', text: j?.error || 'Cohort not found.' });
        return;
      }
      if (res.status === 409) {
        setMessage({ type: 'error', text: j?.error || 'You are already a member of this cohort.' });
        return;
      }
      setMessage({ type: 'error', text: j?.error || 'Failed to join cohort.' });
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Network error. Try again.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const jc = new URLSearchParams(window.location.search).get('jc');
        if (jc && jc.trim()) {
          const norm = normalizeInput(jc.trim());
          setInputValue(norm);
          setCode(norm);
        }
      }
    } catch (e) {}
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
      <div className="max-w-md mx-auto space-y-6">
        <div>
          <div>
            <Link href="/dashboard">
              <Button variant="ghost" className="pl-0 text-slate-500 hover:text-slate-900 hover:bg-transparent">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
            </Link>
          </div>
          <h1 className="text-2xl font-bold mt-4 text-center">Join an existing cohort</h1>
        </div>

        <Card>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="pt-4">
                <label className="block text-sm font-medium text-slate-700 mb-2">Join code</label>
                <input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onBlur={() => {
                    const norm = normalizeInput(inputValue);
                    setInputValue(norm);
                    setCode(norm);
                  }}
                  className="w-full rounded-md border border-slate-200 px-3 py-2"
                  placeholder="Enter join code (e.g. ABC-123)"
                  inputMode="text"
                  aria-label="Join code"
                />
              </div>

              {message && (
                <div className={`p-3 rounded ${message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                  {message.text}
                </div>
              )}

              <div className="flex items-center gap-3">
                <Button type="submit" disabled={loading}>
                  Join
                </Button>
                <Button variant="ghost" onClick={() => router.push('/dashboard')}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
