'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  SERVICE_AVAILABILITY_NOTE_MAX,
  SERVICE_TITLES,
  SHOP_TIME_ZONE,
  type ServiceAvailability,
} from '@crimson-copies/shared';
import { BASE_PATH } from '../lib/base-path';

interface AvailabilityTableProps {
  items: ServiceAvailability[];
}

/** One row per service: in/out-of-stock toggle plus an optional customer-facing note. */
export function AvailabilityTable({ items }: AvailabilityTableProps) {
  return (
    <ul className="availability-list">
      {items.map((item) => (
        <AvailabilityRow key={item.serviceType} item={item} />
      ))}
    </ul>
  );
}

function AvailabilityRow({ item }: { item: ServiceAvailability }) {
  const router = useRouter();
  const [inStock, setInStock] = useState(item.inStock);
  const [note, setNote] = useState(item.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const dirty = inStock !== item.inStock || note.trim() !== (item.note ?? '');
  const title = SERVICE_TITLES[item.serviceType];

  async function save(): Promise<void> {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      // Client fetch() is not basePath-aware -- prefix so this hits /staff/api/...
      const response = await fetch(`${BASE_PATH}/api/availability/${item.serviceType}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inStock, note: note.trim() || null }),
      });
      if (!response.ok) {
        setError(`Couldn't save (${response.status}). Try again.`);
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError('Network error -- try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className={inStock ? 'availability-row' : 'availability-row availability-row--out'}>
      <div className="availability-head">
        <h2>{title}</h2>
        <span className={inStock ? 'availability-pill' : 'availability-pill availability-pill--out'}>
          {item.inStock ? 'In stock' : 'Out of stock'}
        </span>
      </div>

      <label className="availability-toggle">
        <input
          type="checkbox"
          checked={inStock}
          onChange={(event) => {
            setInStock(event.target.checked);
            setSaved(false);
          }}
        />
        <span>In stock</span>
      </label>

      <label className="availability-note">
        <span>Note for customers (optional)</span>
        <input
          type="text"
          value={note}
          maxLength={SERVICE_AVAILABILITY_NOTE_MAX}
          placeholder="e.g. Back Monday"
          onChange={(event) => {
            setNote(event.target.value);
            setSaved(false);
          }}
        />
      </label>

      <div className="availability-actions">
        <button type="button" onClick={save} disabled={!dirty || saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        {saved && !dirty && <span className="muted">Saved.</span>}
        {item.updatedAt && (
          <span className="muted">
            Updated{' '}
            {/* Fixed locale and zone so server and browser render the same text (no hydration
                mismatch). */}
            {new Date(item.updatedAt).toLocaleString('en-US', {
              timeZone: SHOP_TIME_ZONE,
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </span>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
