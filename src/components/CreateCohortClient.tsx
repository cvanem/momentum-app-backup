"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getDurationDays } from '../lib/dates';
import { Button, Input, Select, Card, CardContent, CardHeader, CardTitle, Label } from './ui';
import { ArrowLeft } from 'lucide-react';

const CreateCohortClient: React.FC = () => {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('7 days');
  const [cadence, setCadence] = useState<'daily' | 'weekly'>('daily');
  const [proofType, setProofType] = useState<'checkbox' | 'link' | 'file'>('checkbox');
  
  const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = getTodayStr();
  const [startDate, setStartDate] = useState(todayStr);

  const calculateEndDate = () => {
      if (!startDate) return '';
      const start = new Date(startDate);
      const daysToAdd = getDurationDays(duration);
      const end = new Date(start);
      end.setDate(end.getDate() + daysToAdd);
      return isNaN(end.getTime()) ? '' : end.toISOString().split('T')[0];
  };

  const endDate = calculateEndDate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/cohorts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, duration, cadence, requiredProofType: proofType, startDate })
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Failed to create cohort');
      router.push(`/cohorts/${j.id}`);
    } catch (err: any) {
      console.error('Create cohort failed', err);
      alert(err?.message || String(err));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 flex justify-center">
      <div className="w-full max-w-md space-y-6">
        <Button variant="ghost" className="pl-0 hover:bg-transparent" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>

        <Card>
          <CardHeader>
            <CardTitle>Create New Cohort</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Cohort Title</Label>
                <Input 
                  id="title"
                  value={title} 
                  onChange={(e) => setTitle(e.target.value)} 
                  required 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                 <div className="space-y-2">
                    <Label htmlFor="startDate">Start Date</Label>
                    <Input 
                        id="startDate"
                        type="date"
                        value={startDate}
                        min={todayStr}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                    />
                 </div>
                 <div className="space-y-2">
                    <Label htmlFor="endDate">End Date</Label>
                    <Input 
                        id="endDate"
                        type="date"
                        value={endDate}
                        readOnly
                        disabled
                        className="bg-slate-100 text-slate-500"
                    />
                 </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="duration">Duration</Label>
                <Select 
                    id="duration"
                    value={duration} 
                    onChange={(e) => setDuration(e.target.value)}
                >
                  <option value="7 days">7 days</option>
                  <option value="2 weeks">2 weeks</option>
                  <option value="1 month">1 month</option>
                  <option value="3 months">3 months</option>
                  <option value="6 months">6 months</option>
                  <option value="1 year">1 year</option>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cadence">Check-in Cadence</Label>
                <Select 
                    id="cadence"
                    value={cadence} 
                    onChange={(e) => setCadence(e.target.value as 'daily' | 'weekly')}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="proofType">Required Proof Type</Label>
                <Select 
                    id="proofType"
                    value={proofType} 
                    onChange={(e) => setProofType(e.target.value as 'checkbox' | 'link' | 'file')}
                >
                  <option value="checkbox">Simple Check-in ("I did it")</option>
                  <option value="link">Link URL (Required)</option>
                  <option value="file">File Upload (Required)</option>
                </Select>
                <p className="text-xs text-slate-500">Members must provide this specific proof to complete a check-in.</p>
              </div>

              <Button type="submit" className="w-full">Create & Join</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CreateCohortClient;
