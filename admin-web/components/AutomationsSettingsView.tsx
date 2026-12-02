'use client';

import React, { useState, useEffect } from 'react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { OperationalSettings } from '@/lib/types';
import { AdminToastType } from './Toast';
import { Workflow, Settings, Save, LogOut, ShieldCheck } from 'lucide-react';

interface AutomationsSettingsViewProps {
  mode: 'automations' | 'settings';
  settings: OperationalSettings;
  adminEmail?: string;
  onNotify: (type: AdminToastType, title: string, message?: string) => void;
}

export default function AutomationsSettingsView({
  mode,
  settings,
  adminEmail,
  onNotify,
}: AutomationsSettingsViewProps) {
  const router = useRouter();
  const [form, setForm] = useState<OperationalSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const saveSettings = async (next: OperationalSettings, successMsg: string) => {
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'settings', 'operations'),
        {
          ...next,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      onNotify('success', 'Settings Saved', successMsg);
    } catch (err: any) {
      onNotify('error', 'Save Failed', err?.message || 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAutomation = (
    key: 'autoOrderEmailReceipts' | 'autoOrderSmsUpdates' | 'autoServiceSmsAlerts'
  ) => {
    const next = { ...form, [key]: !form[key] };
    setForm(next);
    saveSettings(next, 'Automation workflow preference updated.');
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTarget = Math.max(10000, Number(form.monthlyRevenueTarget || 500000));
    const cleanedThreshold = Math.max(1, Number(form.lowStockThreshold || 10));
    const next: OperationalSettings = {
      ...form,
      monthlyRevenueTarget: cleanedTarget,
      lowStockThreshold: cleanedThreshold,
      supportPhone: form.supportPhone.trim() || '1800-425-92837',
      supportEmail: form.supportEmail.trim() || 'care@califnco.com',
    };
    setForm(next);
    saveSettings(next, 'Operational targets and support settings updated.');
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    router.push('/');
  };

  if (mode === 'automations') {
    const rules: Array<{
      key: 'autoOrderEmailReceipts' | 'autoOrderSmsUpdates' | 'autoServiceSmsAlerts';
      title: string;
      desc: string;
      channel: string;
    }> = [
      {
        key: 'autoOrderEmailReceipts',
        title: 'Automated Order Email Receipts',
        desc: 'Send itemized order confirmations automatically after verified payment checkout.',
        channel: 'Customer Email',
      },
      {
        key: 'autoOrderSmsUpdates',
        title: 'Order Dispatch & Status SMS Alerts',
        desc: 'Trigger instant SMS notifications when orders move across Processing, Shipped, and Delivered.',
        channel: 'Order SMS',
      },
      {
        key: 'autoServiceSmsAlerts',
        title: 'Service Ticket Confirmation SMS',
        desc: 'Notify customers automatically when maintenance tickets are scheduled or completed.',
        channel: 'Service SMS',
      },
    ];

    return (
      <div className="space-y-4">
        <div className="bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#E3ECE9] text-[#53746D] flex items-center justify-center border border-[#C5D8D2]">
              <Workflow className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#1F2724]">
              Operational Workflow Automations
            </h2>
          </div>
          <p className="text-xs text-[#5E6B65]">
            Control automated customer notifications triggered by order fulfillment and service desk actions.
          </p>

          <div className="mt-5 space-y-3">
            {rules.map((rule) => {
              const enabled = form[rule.key];
              return (
                <div
                  key={rule.key}
                  className="bg-[#F4F5F0] border border-[#DCDFD6] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-[#1F2724]">{rule.title}</p>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EAEDE6] text-[#55625D] border border-[#D4D9CE]">
                        {rule.channel}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6B65] mt-1">{rule.desc}</p>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleAutomation(rule.key)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                      enabled
                        ? 'bg-[#668B83] text-white border-[#668B83]'
                        : 'bg-white text-[#55625D] border-[#D4D9CE] hover:bg-[#EAEDE6]'
                    }`}
                  >
                    {enabled ? 'Enabled' : 'Paused'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <form
        onSubmit={handleSaveGeneral}
        className="lg:col-span-2 bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-[#DCDFD6] pb-3">
          <div className="w-8 h-8 rounded-lg bg-[#E3ECE9] text-[#53746D] flex items-center justify-center border border-[#C5D8D2]">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1F2724]">
              Targets &amp; Support Settings
            </h2>
            <p className="text-xs text-[#5E6B65]">
              Configure live dashboard monthly revenue goals and inventory thresholds.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#1F2724] mb-1.5">
              Monthly Revenue Target (₹)
            </label>
            <input
              type="number"
              min={10000}
              step={5000}
              value={form.monthlyRevenueTarget}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  monthlyRevenueTarget: Number(e.target.value || 0),
                }))
              }
              className="w-full h-10 px-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs font-semibold text-[#1F2724] focus:outline-none focus:bg-white focus:border-[#668B83] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1F2724] mb-1.5">
              Low-Stock Alert Threshold (Units)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={form.lowStockThreshold}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  lowStockThreshold: Number(e.target.value || 10),
                }))
              }
              className="w-full h-10 px-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs font-semibold text-[#1F2724] focus:outline-none focus:bg-white focus:border-[#668B83] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1F2724] mb-1.5">
              Customer Care Phone
            </label>
            <input
              type="text"
              value={form.supportPhone}
              onChange={(e) => setForm((prev) => ({ ...prev, supportPhone: e.target.value }))}
              className="w-full h-10 px-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs font-semibold text-[#1F2724] focus:outline-none focus:bg-white focus:border-[#668B83]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1F2724] mb-1.5">
              Support Email
            </label>
            <input
              type="email"
              value={form.supportEmail}
              onChange={(e) => setForm((prev) => ({ ...prev, supportEmail: e.target.value }))}
              className="w-full h-10 px-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs font-semibold text-[#1F2724] focus:outline-none focus:bg-white focus:border-[#668B83]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#668B83] hover:bg-[#53746D] text-white text-xs font-bold shadow-card cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>

      <div className="bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card flex flex-col justify-between">
        <div>
          <div className="w-10 h-10 rounded-xl bg-[#668B83] text-white flex items-center justify-center mb-3">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-[#1F2724]">Administrator Session</h3>
          <p className="text-xs text-[#5E6B65] mt-1">
            Signed in with full operations authority for orders, B2B dealer verification, catalog SKUs, and customer service dispatch.
          </p>
          <div className="mt-4 p-3 rounded-xl bg-[#F4F5F0] border border-[#DCDFD6]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C8882] block">
              Active Account
            </span>
            <span className="text-xs font-bold text-[#1F2724] mt-0.5 block truncate">
              {adminEmail || 'admin@califnco.com'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F7E8E8] hover:bg-[#F1D8D8] border border-[#E8C8C8] text-[#9B4242] text-xs font-bold cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
