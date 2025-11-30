"use client";
import React, { useEffect, useState } from 'react';
import Toast from '../components/Toast';
import { useRouter } from 'next/navigation';
import { getCohort } from '../lib/db';
import { useUser } from '@clerk/nextjs';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Textarea, Label } from './ui';
import { ArrowLeft, Check, Link as LinkIcon, FileText, Loader2, Image as ImageIcon } from 'lucide-react';
import { CohortDetailData } from '../types';

type Props = { id?: string };

const CheckinClient: React.FC<Props> = ({ id }) => {
  const router = useRouter();
  const { user: clerkUser } = useUser();
  const [user, setUser] = useState<any>(null);

  const [cohortData, setCohortData] = useState<CohortDetailData | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type?: 'info' | 'error' | 'success' } | null>(null);

  useEffect(() => {
    if (id) {
      (async () => {
        const u = clerkUser;
        setUser(u);
        let data: CohortDetailData | null = null;
        try {
          const res = await fetch(`/api/cohorts/${id}`);
          if (res.ok) {
            const json = await res.json();
            data = json?.details || null;
          } else if (res.status === 404) {
            data = null;
          } else {
            data = await getCohort(id, u?.id);
          }
        } catch (e) {
          try {
            data = await getCohort(id, u?.id);
          } catch (e2) {
            data = null;
          }
        }

        if (data) {
          const normalized = {
            ...data,
            cohort: {
              ...data.cohort,
              requiredProofType: data.cohort.requiredProofType || (data.cohort as any).required_proof_type || 'checkbox',
              startDate: data.cohort.startDate || (data.cohort as any).start_date || data.cohort.startDate
            },
            members: (data.members || []).map((m: any) => ({
              ...m,
              displayName: m.displayName || m.name || 'Unknown',
              avatarUrl: m.avatarUrl || m.avatar || ''
            }))
          } as CohortDetailData;
          setCohortData(normalized);
        } else {
          setCohortData(null);
        }
        setIsLoading(false);
      })();
    }
  }, [id, clerkUser]);

  const handleBack = () => {
    try {
      if (typeof window !== 'undefined' && window.history.length > 1) {
        router.back();
        return;
      }
    } catch (e) {}
    if (id) router.push(`/cohorts/${id}`);
    else router.push('/dashboard');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);

      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleSubmit = async () => {
    if (!id || !cohortData) return;

    setIsSubmitting(true);

    const proofType = cohortData.cohort.requiredProofType;

    if (proofType === 'link') {
      const urlPattern = /^https?:\/\/.+/;
      if (!urlPattern.test(linkUrl)) {
        setToast({ message: 'Please enter a valid URL starting with http:// or https://', type: 'error' });
        setIsSubmitting(false);
        return;
      }
    }

    if (proofType === 'file' && !file) {
      setToast({ message: 'Please upload a photo to check in.', type: 'error' });
      setIsSubmitting(false);
      return;
    }

    await new Promise(r => setTimeout(r, 600));

    let proofValue = undefined;
    if (proofType === 'link') proofValue = linkUrl;
    if (proofType === 'file' && file && previewUrl) proofValue = previewUrl;

    try {
      const res = await fetch('/api/checkins', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cohortId: id, proofType, proofValue, note })
      });
      if (!res.ok) {
        let errMsg = 'Failed to submit check-in';
        try {
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const json = await res.json();
            if (json?.error) errMsg = String(json.error);
            else if (json?.message) errMsg = String(json.message);
          } else {
            const txt = await res.text();
            if (txt) errMsg = txt;
          }
        } catch (e) {}

        if (res.status === 409) {
          setToast({ message: errMsg || 'You are already checked in for this period.', type: 'error' });
        } else if (res.status === 403) {
          setToast({ message: errMsg || 'You are not allowed to check in for this cohort.', type: 'error' });
        } else {
          setToast({ message: errMsg, type: 'error' });
        }

        setIsSubmitting(false);
        return;
      }
    } catch (e) {
      setToast({ message: 'Failed to submit check-in', type: 'error' });
      setIsSubmitting(false);
      return;
    }

    if (id) router.push(`/cohorts/${id}`);
  };

  if (isLoading) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <Loader2 className='h-8 w-8 animate-spin text-slate-400' />
      </div>
    );
  }

  if (!cohortData) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <div className='text-center'>
          <p className='text-slate-600 mb-4'>Cohort not found or you don't have access.</p>
          <div className='flex justify-center gap-2'>
            <Button variant='outline' onClick={() => router.push('/dashboard')}>Back to dashboard</Button>
          </div>
        </div>
      </div>
    );
  }

  const requiredType = cohortData.cohort.requiredProofType;

  return (
    <div className='min-h-screen bg-slate-50 p-4 md:p-8 flex justify-center items-start pt-12'>
      <div className='w-full max-w-lg space-y-6'>
        <Button variant='ghost' className='pl-0 hover:bg-transparent' onClick={handleBack}>
          <ArrowLeft className='mr-2 h-4 w-4' /> Cancel
        </Button>

        <Card>
          <CardHeader>
            <CardTitle>Log Activity</CardTitle>
          </CardHeader>
          <CardContent className='pt-0'>
            {requiredType === 'checkbox' && (
              <div className='text-center py-8 space-y-4'>
                <div className='mx-auto bg-slate-100 w-24 h-24 rounded-full flex items-center justify-center mb-4'>
                  <Check className='h-10 w-10 text-slate-400' />
                </div>
                <p className='text-slate-500 mb-4'>Confirm you completed today's commitment.</p>
                <Button size='lg' className='w-full' onClick={handleSubmit} isLoading={isSubmitting}>
                  I Did It
                </Button>
              </div>
            )}

            {requiredType === 'link' && (
              <div className='space-y-4'>
                <div className='space-y-2'>
                  <Label>
                    Link to proof <span className='text-red-500'>*</span>
                  </Label>
                  <div className='relative'>
                    <LinkIcon className='absolute left-3 top-3 h-4 w-4 text-slate-400' />
                    <Input placeholder='https://...' className='pl-9' value={linkUrl} onChange={e => setLinkUrl(e.target.value)} />
                  </div>
                </div>
                <div className='space-y-2'>
                  <Label>Note (Optional)</Label>
                  <Textarea placeholder='How did it go?' className='resize-none' maxLength={255} value={note} onChange={e => setNote(e.target.value)} />
                </div>
                <Button className='w-full' onClick={handleSubmit} isLoading={isSubmitting}>
                  Submit Check-in
                </Button>
              </div>
            )}

            {requiredType === 'file' && (
              <div className='space-y-4'>
                <div className='space-y-2'>
                  <Label>
                    Upload Photo <span className='text-red-500'>*</span>
                  </Label>

                  {!previewUrl ? (
                    <div className='border-2 border-dashed border-slate-200 rounded-lg p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer relative'>
                      <Input type='file' accept='image/*' className='absolute inset-0 opacity-0 cursor-pointer w-full h-full' onChange={handleFileChange} />
                      <div className='flex flex-col items-center gap-2 pointer-events-none'>
                        <ImageIcon className='h-8 w-8 text-slate-400' />
                        <span className='text-sm font-medium text-slate-600'>Tap to take photo or upload</span>
                      </div>
                    </div>
                  ) : (
                    <div className='relative rounded-lg overflow-hidden border border-slate-200'>
                      <img src={previewUrl} alt='Preview' className='w-full h-48 object-cover' />
                      <button
                        onClick={() => {
                          setFile(null);
                          setPreviewUrl(null);
                        }}
                        className='absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white text-xs px-2 py-1 rounded'
                      >
                        Change
                      </button>
                    </div>
                  )}
                </div>
                <div className='space-y-2'>
                  <Label>Note (Optional)</Label>
                  <Textarea placeholder='How did it go?' className='resize-none' maxLength={255} value={note} onChange={e => setNote(e.target.value)} />
                </div>
                <Button className='w-full' onClick={handleSubmit} isLoading={isSubmitting}>
                  Submit Check-in
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default CheckinClient;
