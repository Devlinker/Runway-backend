'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Database, Save } from 'lucide-react';
import { toast } from 'sonner';
import {
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
} from '@/components/ui/primitives';

export default function SettingsPage() {
  const [databaseName, setDatabaseName] = useState('brisk');
  const [storefrontOrigin, setStorefrontOrigin] = useState('http://localhost:3001');
  const [form, setForm] = useState({
    storeName: 'Runway Lookbook',
    supportEmail: '',
    currency: 'USD',
    defaultBundleDiscount: '10',
    storefrontUrl: 'http://localhost:3001',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/settings', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        databaseName?: string;
        storefrontOrigin?: string;
        settings?: {
          storeName: string;
          supportEmail: string;
          currency: string;
          defaultBundleDiscount: number;
          storefrontUrl: string;
        };
      };
      if (data.databaseName) setDatabaseName(data.databaseName);
      if (data.storefrontOrigin) setStorefrontOrigin(data.storefrontOrigin);
      if (data.settings) {
        setForm({
          storeName: data.settings.storeName,
          supportEmail: data.settings.supportEmail,
          currency: data.settings.currency,
          defaultBundleDiscount: String(data.settings.defaultBundleDiscount),
          storefrontUrl: data.settings.storefrontUrl,
        });
      }
    } catch {
      toast.error('Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          ...form,
          defaultBundleDiscount: Number(form.defaultBundleDiscount) || 0,
        }),
      });
      if (!res.ok) {
        toast.error('Could not save settings.');
        return;
      }
      toast.success('Settings saved to MongoDB.');
    } catch {
      toast.error('Network error while saving settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure defaults and inspect the live REST integration endpoints for your frontend."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="p-6">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded bg-subtle" />
              ))}
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Store Name" htmlFor="stName" required>
                  <Input
                    id="stName"
                    required
                    value={form.storeName}
                    onChange={(e) => setForm((p) => ({ ...p, storeName: e.target.value }))}
                  />
                </Field>
                <Field label="Currency" htmlFor="stCur">
                  <Select
                    id="stCur"
                    value={form.currency}
                    onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </Select>
                </Field>
                <Field label="Support Email" htmlFor="stMail">
                  <Input
                    id="stMail"
                    type="email"
                    value={form.supportEmail}
                    onChange={(e) => setForm((p) => ({ ...p, supportEmail: e.target.value }))}
                  />
                </Field>
                <Field label="Default Bundle Discount (%)" htmlFor="stDisc">
                  <Input
                    id="stDisc"
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={form.defaultBundleDiscount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, defaultBundleDiscount: e.target.value }))
                    }
                  />
                </Field>
              </div>
              <Field label="Frontend Storefront URL" htmlFor="stUrl">
                <Input
                  id="stUrl"
                  value={form.storefrontUrl}
                  onChange={(e) => setForm((p) => ({ ...p, storefrontUrl: e.target.value }))}
                />
              </Field>
              <div className="flex justify-end pt-2">
                <Button type="submit" loading={saving}>
                  <Save className="h-4 w-4" /> Save Settings
                </Button>
              </div>
            </form>
          )}
        </Card>

        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-semibold text-ink">Frontend Integration Endpoints</h2>
          </div>
          <p className="text-xs text-muted">
            Database: <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-ink">{databaseName}</code> ·
            Allowed CORS origin: <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-ink">{storefrontOrigin}</code>
          </p>
          <ul className="space-y-2 font-mono text-xs">
            <li className="rounded-lg border border-border bg-bg px-3 py-2">GET /api/store/lookbook</li>
            <li className="rounded-lg border border-border bg-bg px-3 py-2">GET /api/store/products</li>
            <li className="rounded-lg border border-border bg-bg px-3 py-2">GET /api/store/categories</li>
          </ul>
          <p className="text-xs leading-5 text-muted">
            Every change you make in Lookbook Management, Interactive Pins, Products, or Bundle
            Offers is returned immediately from <code className="font-mono">/api/store/lookbook</code>.
          </p>
        </Card>
      </div>
    </div>
  );
}

