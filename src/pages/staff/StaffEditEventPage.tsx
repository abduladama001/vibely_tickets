import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { EventCategory, PromoCode, TicketTier } from '../../types/vibely';
import { makeUuid, rowLabel, toDateTimeLocalValue } from '../../lib/format';
import { PRESET_POSTERS } from '../../lib/seed';
import { useVibely } from '../../lib/store';
import { DropdownSelect } from '../../components/DropdownSelect';

interface StaffEditEventPageProps {
  eventId: string;
  onNavigate: (path: string) => void;
}

const CATEGORIES: EventCategory[] = [
  'Music & Nightlife',
  'Tech & Founders',
  'Food & Culture',
  'Comedy & Stage',
  'Worship & Choir',
  'Art & Markets',
];

export const StaffEditEventPage: React.FC<StaffEditEventPageProps> = ({
  eventId,
  onNavigate,
}) => {
  const { getEventById, getEventHeldCount, updateEvent } = useVibely();
  const event = getEventById(eventId);

  const [name, setName] = useState(event?.name ?? '');
  const [category, setCategory] = useState<EventCategory>(event?.category ?? 'Music & Nightlife');
  const [description, setDescription] = useState(event?.description ?? '');
  const [eventDate, setEventDate] = useState(
    event ? toDateTimeLocalValue(event.eventDate) : ''
  );
  const [venue, setVenue] = useState(event?.venue ?? '');
  const [price, setPrice] = useState(event?.price ?? 0);
  const [capacity, setCapacity] = useState(event?.capacity ?? 100);
  const [imagePath, setImagePath] = useState(event?.imagePath ?? PRESET_POSTERS[0].path);
  const [doorsTime, setDoorsTime] = useState(event?.doorsTime ?? '');
  const [headlinerTime, setHeadlinerTime] = useState(event?.headlinerTime ?? '');
  const [vibeTagsInput, setVibeTagsInput] = useState((event?.vibeTags ?? []).join(', '));
  const [hostNote, setHostNote] = useState(event?.hostNote ?? '');
  const [featured, setFeatured] = useState(Boolean(event?.featured));
  const [trending, setTrending] = useState(Boolean(event?.trending));
  const [tiers, setTiers] = useState<TicketTier[]>(event?.tiers ?? []);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>(event?.promoCodes ?? []);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!event) return;
    setName(event.name);
    setCategory(event.category);
    setDescription(event.description ?? '');
    setEventDate(toDateTimeLocalValue(event.eventDate));
    setVenue(event.venue);
    setPrice(event.price);
    setCapacity(event.capacity);
    setImagePath(event.imagePath || PRESET_POSTERS[0].path);
    setDoorsTime(event.doorsTime ?? '');
    setHeadlinerTime(event.headlinerTime ?? '');
    setVibeTagsInput((event.vibeTags ?? []).join(', '));
    setHostNote(event.hostNote ?? '');
    setFeatured(Boolean(event.featured));
    setTrending(Boolean(event.trending));
    setTiers(event.tiers ?? []);
    setPromoCodes(event.promoCodes ?? []);
    setError('');
  }, [event]);

  if (!event) {
    return (
      <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-10 text-center max-w-lg mx-auto">
        <h1 className="font-display text-xl font-bold text-[#14181F]">Event not found</h1>
        <button
          type="button"
          onClick={() => onNavigate('/staff')}
          className="mt-4 px-5 py-2.5 rounded-xl bg-[#14181F] text-white text-xs font-bold cursor-pointer"
        >
          Back to overview
        </button>
      </div>
    );
  }

  const heldCount = getEventHeldCount(event.id);
  const isSeated = Boolean(event.rows && event.seatsPerRow);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Upload a JPEG, PNG, or WebP image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImagePath(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (tiers.some((t) => t.price < 0 || t.price > 2000000)) {
      setError('All tier prices must be between ₦0 and ₦2,000,000.');
      return;
    }
    if (tiers.length === 0 && (price < 0 || price > 2000000)) {
      setError('Ticket price must be between ₦0 and ₦2,000,000.');
      return;
    }
    if (isSeated && event.rows && tiers.length > 0) {
      const ranged = tiers
        .filter((t): t is TicketTier & { rowRange: [number, number] } => Boolean(t.rowRange))
        .map((t) => ({
          name: t.name,
          start: Math.min(t.rowRange[0], t.rowRange[1]),
          end: Math.max(t.rowRange[0], t.rowRange[1]),
        }))
        .sort((a, b) => a.start - b.start);
      for (let i = 1; i < ranged.length; i += 1) {
        if (ranged[i].start <= ranged[i - 1].end) {
          setError(
            `Tier row ranges overlap between "${ranged[i - 1].name}" (Rows ${rowLabel(
              ranged[i - 1].start
            )}–${rowLabel(ranged[i - 1].end)}) and "${ranged[i].name}" (Rows ${rowLabel(
              ranged[i].start
            )}–${rowLabel(ranged[i].end)}).`
          );
          return;
        }
      }
    }

    const parsedTags = vibeTagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setSaving(true);
    try {
      const res = await updateEvent(event.id, {
        name,
        venue,
        eventDate,
        price,
        capacity,
        imagePath,
        category,
        description,
        tiers,
        promoCodes,
        featured,
        trending,
        doorsTime,
        headlinerTime,
        vibeTags: parsedTags,
        hostNote,
      });
      if (!res.ok) {
        setError(res.error ?? 'Could not save changes.');
        return;
      }
      onNavigate('/staff');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/staff')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A6270] hover:text-[#14181F] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to overview
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
            Edit event
          </h1>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-[20px] bg-white border border-[#DDD7C9] p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-name">
              Event name
            </label>
            <input
              id="edit-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <div>
            <DropdownSelect
              id="edit-cat"
              label="Category"
              value={category}
              onChange={(val) => setCategory(val)}
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-date">
              Date & time
            </label>
            <input
              id="edit-date"
              type="datetime-local"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-venue">
              Venue (Venue, City)
            </label>
            <input
              id="edit-venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-price">
              Base price (₦) {tiers.length > 0 ? '(auto from lowest tier)' : ''}
            </label>
            <input
              id="edit-price"
              type="number"
              min={0}
              max={2000000}
              disabled={tiers.length > 0}
              value={tiers.length > 0 ? Math.min(...tiers.map((t) => t.price)) : price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm tabular-nums disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-cap">
              Capacity {isSeated ? `(fixed ${event.rows}×${event.seatsPerRow})` : `(min ${Math.max(1, heldCount)})`}
            </label>
            <input
              id="edit-cap"
              type="number"
              min={Math.max(1, heldCount)}
              disabled={isSeated}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm tabular-nums disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-doors">
              Doors open time
            </label>
            <input
              id="edit-doors"
              type="text"
              value={doorsTime}
              onChange={(e) => setDoorsTime(e.target.value)}
              placeholder="6:00 PM"
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-headliner">
              Main moment / headliner
            </label>
            <input
              id="edit-headliner"
              type="text"
              value={headlinerTime}
              onChange={(e) => setHeadlinerTime(e.target.value)}
              placeholder="9:00 PM"
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm"
            />
          </div>

          {/* Tiers editor */}
          <div className="sm:col-span-2 pt-3 border-t border-[#DDD7C9] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#14181F]">Ticket tiers ({tiers.length})</p>
              <button
                type="button"
                onClick={() =>
                  setTiers((prev) => [
                    ...prev,
                    {
                      id: `tier-${makeUuid().slice(0, 6)}`,
                      name: `Tier ${prev.length + 1}`,
                      price: price || 5000,
                      description: '',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#0A5C46] hover:border-[#0A5C46] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add tier
              </button>
            </div>

            {tiers.map((tier) => (
              <div
                key={tier.id}
                className="p-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] space-y-2"
              >
                <div className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={tier.name}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((t) => (t.id === tier.id ? { ...t, name: e.target.value } : t))
                      )
                    }
                    placeholder="Tier name"
                    className="col-span-4 px-3 py-2 rounded-lg bg-white border border-[#DDD7C9] text-xs font-bold"
                  />
                  <input
                    type="number"
                    min={0}
                    max={2000000}
                    value={tier.price}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((t) =>
                          t.id === tier.id ? { ...t, price: Number(e.target.value) || 0 } : t
                        )
                      )
                    }
                    className="col-span-3 px-3 py-2 rounded-lg bg-white border border-[#DDD7C9] text-xs font-bold tabular-nums"
                  />
                  <input
                    type="text"
                    value={tier.description ?? ''}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((t) =>
                          t.id === tier.id ? { ...t, description: e.target.value } : t
                        )
                      )
                    }
                    placeholder="Notes"
                    className="col-span-4 px-3 py-2 rounded-lg bg-white border border-[#DDD7C9] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setTiers((prev) => prev.filter((t) => t.id !== tier.id))}
                    className="col-span-1 p-1.5 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer flex justify-center"
                    aria-label="Delete tier"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {isSeated && event.rows && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6270]">
                    <span>Seated rows:</span>
                    <div className="w-32">
                      <DropdownSelect
                        compact
                        ariaLabel={`Start row for ${tier.name}`}
                        value={tier.rowRange ? String(tier.rowRange[0]) : 'none'}
                        onChange={(val) => {
                          setTiers((prev) =>
                            prev.map((t) => {
                              if (t.id !== tier.id) return t;
                              if (val === 'none') return { ...t, rowRange: undefined };
                              const startIdx = Number(val);
                              const maxRow = Math.max(0, (event.rows ?? 1) - 1);
                              const prevEnd = t.rowRange?.[1] ?? Math.min(maxRow, startIdx + 1);
                              return {
                                ...t,
                                rowRange: [startIdx, Math.max(startIdx, Math.min(maxRow, prevEnd))],
                              };
                            })
                          );
                        }}
                        triggerClassName="bg-white"
                        options={[
                          { value: 'none', label: 'All rows' },
                          ...Array.from({ length: event.rows }, (_, rIdx) => ({
                            value: String(rIdx),
                            label: `Row ${rowLabel(rIdx)}`,
                          })),
                        ]}
                      />
                    </div>
                    {tier.rowRange && (
                      <>
                        <span>to</span>
                        <div className="w-28">
                          <DropdownSelect
                            compact
                            ariaLabel={`End row for ${tier.name}`}
                            value={String(tier.rowRange[1])}
                            onChange={(val) => {
                              const endIdx = Number(val);
                              setTiers((prev) =>
                                prev.map((t) => {
                                  if (t.id !== tier.id) return t;
                                  const startIdx = Math.min(t.rowRange?.[0] ?? 0, endIdx);
                                  return { ...t, rowRange: [startIdx, endIdx] };
                                })
                              );
                            }}
                            triggerClassName="bg-white"
                            options={Array.from({ length: event.rows }, (_, rIdx) => ({
                              value: String(rIdx),
                              label: `Row ${rowLabel(rIdx)}`,
                            })).filter((opt) => Number(opt.value) >= (tier.rowRange?.[0] ?? 0))}
                          />
                        </div>
                        <span className="font-semibold text-[#0A5C46]">
                          Rows {rowLabel(tier.rowRange[0])}–{rowLabel(tier.rowRange[1])}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Promo codes editor */}
          <div className="sm:col-span-2 pt-3 border-t border-[#DDD7C9] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#14181F]">Promo codes ({promoCodes.length})</p>
              <button
                type="button"
                onClick={() =>
                  setPromoCodes((prev) => [...prev, { code: 'VIBELY10', type: 'percent', value: 10 }])
                }
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#0A5C46] hover:border-[#0A5C46] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add promo
              </button>
            </div>

            {promoCodes.map((promo, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9]"
              >
                <input
                  type="text"
                  value={promo.code}
                  onChange={(e) =>
                    setPromoCodes((prev) =>
                      prev.map((p, i) =>
                        i === idx ? { ...p, code: e.target.value.toUpperCase() } : p
                      )
                    )
                  }
                  className="col-span-5 px-3 py-2 rounded-lg bg-white border border-[#DDD7C9] text-xs font-bold uppercase"
                />
                <div className="col-span-3">
                  <DropdownSelect
                    compact
                    value={promo.type}
                    onChange={(val) =>
                      setPromoCodes((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, type: val as 'percent' | 'fixed' } : p
                        )
                      )
                    }
                    options={[
                      { value: 'percent', label: '% off' },
                      { value: 'fixed', label: '₦ off' },
                    ]}
                  />
                </div>
                <input
                  type="number"
                  min={1}
                  value={promo.value}
                  onChange={(e) =>
                    setPromoCodes((prev) =>
                      prev.map((p, i) =>
                        i === idx ? { ...p, value: Number(e.target.value) || 0 } : p
                      )
                    )
                  }
                  className="col-span-3 px-3 py-2 rounded-lg bg-white border border-[#DDD7C9] text-xs font-bold tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setPromoCodes((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 p-1.5 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer flex justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="sm:col-span-2 flex flex-wrap gap-6 pt-2">
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-[#14181F]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#0A5C46]"
              />
              Featured spotlight
            </label>
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-[#14181F]">
              <input
                type="checkbox"
                checked={trending}
                onChange={(e) => setTrending(e.target.checked)}
                className="w-4 h-4 accent-[#0A5C46]"
              />
              Trending event
            </label>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-tags">
              Vibe & dress tags (comma-separated)
            </label>
            <input
              id="edit-tags"
              type="text"
              value={vibeTagsInput}
              onChange={(e) => setVibeTagsInput(e.target.value)}
              placeholder="Open-air lawn, Sunset sets, Smart casual"
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-host-note">
              Live arrival note for ticket holders
            </label>
            <textarea
              id="edit-host-note"
              rows={2}
              value={hostNote}
              onChange={(e) => setHostNote(e.target.value)}
              placeholder="Gate update, weather note, or arrival tip shown on event details and passes…"
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="edit-desc">
              Description
            </label>
            <textarea
              id="edit-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm"
            />
          </div>

          <div className="sm:col-span-2 flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-2">
            <img
              src={imagePath}
              alt={name}
              className="w-32 aspect-[4/3] object-cover rounded-xl border border-[#DDD7C9]"
            />
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:bg-[#F7F5F0] cursor-pointer">
              <ImagePlus className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              Replace poster image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-bold text-[#B91C1C] bg-[#FEE2E2] px-4 py-3 rounded-xl">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DDD7C9]">
          <button
            type="button"
            onClick={() => onNavigate('/staff')}
            className="px-5 py-2.5 rounded-xl border border-[#DDD7C9] text-sm font-bold text-[#14181F] min-h-[44px] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#0A5C46] text-white text-sm font-bold hover:bg-[#074635] disabled:opacity-60 min-h-[48px] cursor-pointer"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
