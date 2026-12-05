import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { EventCategory, PromoCode, TicketTier } from '../../types/vibely';
import {
  daysFromNowIso,
  formatEventDateTime,
  formatNaira,
  makeUuid,
  rowLabel,
  toDateTimeLocalValue,
} from '../../lib/format';
import { PRESET_POSTERS } from '../../lib/seed';
import { useVibely } from '../../lib/store';
import { DropdownSelect } from '../../components/DropdownSelect';

interface StaffCreateEventPageProps {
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

const STEPS = [
  'Basic information',
  'Date and location',
  'Event media',
  'Ticket configuration',
  'Review and publish',
];

export const StaffCreateEventPage: React.FC<StaffCreateEventPageProps> = ({ onNavigate }) => {
  const { createEvent } = useVibely();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<EventCategory>('Music & Nightlife');
  const [description, setDescription] = useState('');
  const [vibeTagsInput, setVibeTagsInput] = useState('');
  const [hostNote, setHostNote] = useState('');

  const [eventDate, setEventDate] = useState(() => toDateTimeLocalValue(daysFromNowIso(14, 19, 30)));
  const [doorsTime, setDoorsTime] = useState('6:00 PM');
  const [headlinerTime, setHeadlinerTime] = useState('9:00 PM');
  const [venue, setVenue] = useState('');

  const [imagePath, setImagePath] = useState(PRESET_POSTERS[0].path);
  const [uploadedFileName, setUploadedFileName] = useState('');

  const [price, setPrice] = useState(5000);
  const [capacity, setCapacity] = useState(120);
  const [hasSeatMap, setHasSeatMap] = useState(false);
  const [rows, setRows] = useState(8);
  const [seatsPerRow, setSeatsPerRow] = useState(10);

  const [useMultiTiers, setUseMultiTiers] = useState(false);
  const [tiers, setTiers] = useState<TicketTier[]>([
    {
      id: `tier-${makeUuid().slice(0, 6)}`,
      name: 'Standard Pass',
      price: 5000,
      description: 'General entry to main floor',
    },
    {
      id: `tier-${makeUuid().slice(0, 6)}`,
      name: 'VIP Lounge',
      price: 15000,
      description: 'Priority entry & front-row lounge',
      rowRange: [0, 1],
    },
  ]);

  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([
    { code: 'EARLYBIRD', type: 'percent', value: 10 },
  ]);
  const [enablePromos, setEnablePromos] = useState(false);

  const [featured, setFeatured] = useState(false);
  const [trending, setTrending] = useState(true);

  const computedCapacity = hasSeatMap ? rows * seatsPerRow : capacity;
  const effectiveBasePrice =
    useMultiTiers && tiers.length > 0
      ? Math.min(...tiers.map((t) => t.price))
      : price;

  useEffect(() => {
    setTiers((prev) =>
      prev.map((t) => {
        if (!t.rowRange) return t;
        const maxRow = Math.max(0, rows - 1);
        const start = Math.min(t.rowRange[0], maxRow);
        const end = Math.min(Math.max(start, t.rowRange[1]), maxRow);
        if (start === t.rowRange[0] && end === t.rowRange[1]) return t;
        return { ...t, rowRange: [start, end] };
      })
    );
  }, [rows]);

  const validateStep = (targetStep: number): boolean => {
    setError('');
    if (step === 0 && targetStep > 0) {
      if (!name.trim()) {
        setError('Event name cannot be blank.');
        return false;
      }
    }
    if (step === 1 && targetStep > 1) {
      if (!venue.trim()) {
        setError('Venue cannot be blank. Format as "Venue, City".');
        return false;
      }
      const ms = new Date(eventDate).getTime();
      if (Number.isNaN(ms) || ms <= Date.now()) {
        setError('Event date must be in the future.');
        return false;
      }
    }
    if (step === 3 && targetStep > 3) {
      if (useMultiTiers) {
        if (tiers.length === 0 || tiers.some((t) => !t.name.trim())) {
          setError('Each ticket tier must have a name.');
          return false;
        }
        if (tiers.some((t) => t.price < 0 || t.price > 2000000)) {
          setError('All tier prices must be between ₦0 and ₦2,000,000.');
          return false;
        }
        if (hasSeatMap) {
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
              return false;
            }
          }
        }
      } else if (price < 0 || price > 2000000) {
        setError('Ticket price must be between ₦0 (free) and ₦2,000,000.');
        return false;
      }
      if (computedCapacity < 1) {
        setError('Capacity must be at least 1.');
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep(step + 1)) return;
    setStep((s) => Math.min(4, s + 1));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Upload a JPEG, PNG, or WebP poster image.');
      return;
    }
    setError('');
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePath(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const addTier = () => {
    setTiers((prev) => [
      ...prev,
      {
        id: `tier-${makeUuid().slice(0, 6)}`,
        name: `Tier ${prev.length + 1}`,
        price: 10000,
        description: '',
      },
    ]);
  };

  const updateTier = (id: string, patch: Partial<TicketTier>) => {
    setTiers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const removeTier = (id: string) => {
    setTiers((prev) => (prev.length > 1 ? prev.filter((t) => t.id !== id) : prev));
  };

  const addPromo = () => {
    setPromoCodes((prev) => [...prev, { code: 'VIBELY15', type: 'percent', value: 15 }]);
  };

  const handlePublish = async () => {
    setError('');
    const parsedTags = vibeTagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const preparedTiers = useMultiTiers
      ? tiers.map((t) => ({
          ...t,
          rowRange: hasSeatMap ? t.rowRange : undefined,
        }))
      : undefined;

    const preparedPromos = enablePromos
      ? promoCodes.filter((p) => p.code.trim() && p.value > 0)
      : undefined;

    setPublishing(true);
    try {
      const res = await createEvent({
        name,
        venue,
        eventDate,
        price: effectiveBasePrice,
        capacity: computedCapacity,
        hasSeatMap,
        rows,
        seatsPerRow,
        imagePath,
        category,
        description,
        tiers: preparedTiers,
        promoCodes: preparedPromos,
        featured,
        trending,
        doorsTime,
        headlinerTime,
        vibeTags: parsedTags,
        hostNote,
      });
      if (!res.ok) {
        setError(res.error ?? 'Could not publish event.');
        return;
      }
      onNavigate('/staff');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
          Create event
        </h1>
        <p className="text-sm text-[#5A6270] mt-1">
          Step {step + 1} of 5 · {STEPS[step]}
        </p>
      </div>

      <ol className="grid grid-cols-5 gap-2">
        {STEPS.map((label, idx) => {
          const done = idx < step;
          const active = idx === step;
          return (
            <li key={label} className="space-y-1.5">
              <div
                className={`h-2 rounded-full transition-colors ${
                  active ? 'bg-[#0A5C46]' : done ? 'bg-[#34D399]' : 'bg-[#DDD7C9]'
                }`}
              />
              <span
                className={`hidden sm:block text-[11px] font-semibold truncate ${
                  active ? 'text-[#14181F]' : 'text-[#5A6270]'
                }`}
              >
                {idx + 1}. {label}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-6 sm:p-8 space-y-6">
        {step === 0 && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-name">
                Event name
              </label>
              <input
                id="evt-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lagos Afrobeat Night"
                className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
              />
            </div>

            <div>
              <DropdownSelect
                id="evt-cat"
                label="Vibe / Category"
                value={category}
                onChange={(val) => setCategory(val)}
                options={CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-desc">
                Description (optional)
              </label>
              <textarea
                id="evt-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell guests what to expect, doors time, and headline acts."
                className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-tags">
                Vibe & dress tags (comma-separated, optional)
              </label>
              <input
                id="evt-tags"
                type="text"
                value={vibeTagsInput}
                onChange={(e) => setVibeTagsInput(e.target.value)}
                placeholder="e.g. Open-air lawn, Sunset sets, Smart casual"
                className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-host-note">
                Live host note for attendees (optional)
              </label>
              <input
                id="evt-host-note"
                type="text"
                value={hostNote}
                onChange={(e) => setHostNote(e.target.value)}
                placeholder="e.g. Gate B has express QR check-in; complimentary welcome drink before 7 PM."
                className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-date">
                Date and time
              </label>
              <input
                id="evt-date"
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
              />
              <p className="text-xs text-[#5A6270] mt-1">Must be a future date and time.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-doors">
                  Doors open time (optional)
                </label>
                <input
                  id="evt-doors"
                  type="text"
                  value={doorsTime}
                  onChange={(e) => setDoorsTime(e.target.value)}
                  placeholder="6:00 PM"
                  className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-headliner">
                  Main moment / headliner (optional)
                </label>
                <input
                  id="evt-headliner"
                  type="text"
                  value={headlinerTime}
                  onChange={(e) => setHeadlinerTime(e.target.value)}
                  placeholder="9:00 PM"
                  className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-venue">
                Venue (Venue, City)
              </label>
              <input
                id="evt-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. Eko Hotel & Suites, Victoria Island, Lagos"
                className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
              />
              <p className="text-xs text-[#5A6270] mt-1">
                Include the city after the last comma so buyers can filter by location.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-[#14181F] mb-2">
                Poster image (JPEG / PNG / WebP, optional)
              </label>
              <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed border-[#DDD7C9] bg-[#F7F5F0] hover:border-[#0A5C46] transition-colors cursor-pointer">
                <ImagePlus className="w-7 h-7 text-[#0A5C46]" aria-hidden="true" />
                <span className="text-sm font-bold text-[#14181F]">
                  {uploadedFileName || 'Click to upload poster image'}
                </span>
                <span className="text-xs text-[#5A6270]">Recommended 4:3 landscape poster</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            <div>
              <p className="text-xs font-bold text-[#14181F] mb-2">Or pick a Vibely preset poster:</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PRESET_POSTERS.map((p) => (
                  <button
                    key={p.path}
                    type="button"
                    onClick={() => {
                      setImagePath(p.path);
                      setUploadedFileName('');
                    }}
                    className={`rounded-xl overflow-hidden border-2 text-left cursor-pointer transition-all ${
                      imagePath === p.path ? 'border-[#0A5C46]' : 'border-transparent'
                    }`}
                  >
                    <img
                      src={p.path}
                      alt={p.label}
                      className="w-full aspect-[4/3] object-cover"
                    />
                    <span className="block px-2 py-1 text-[11px] font-semibold text-[#14181F] truncate bg-[#F7F5F0]">
                      {p.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-price">
                  {useMultiTiers ? 'Starting price (from lowest tier)' : 'Ticket price (₦ · 0 for free)'}
                </label>
                <input
                  id="evt-price"
                  type="number"
                  min={0}
                  max={2000000}
                  step={500}
                  disabled={useMultiTiers}
                  value={effectiveBasePrice}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#14181F]"
                />
                <p className="text-xs text-[#5A6270] mt-1">Allowed range: ₦0 to ₦2,000,000</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#14181F] mb-1.5" htmlFor="evt-cap">
                  Capacity {hasSeatMap ? '(auto = rows × seats)' : ''}
                </label>
                <input
                  id="evt-cap"
                  type="number"
                  min={1}
                  disabled={hasSeatMap}
                  value={computedCapacity}
                  onChange={(e) => setCapacity(Math.max(1, Number(e.target.value)))}
                  className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] tabular-nums disabled:opacity-60"
                />
              </div>
            </div>

            {/* Multi-tier pricing builder */}
            <div className="pt-4 border-t border-[#DDD7C9] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useMultiTiers}
                    onChange={(e) => setUseMultiTiers(e.target.checked)}
                    className="w-4 h-4 accent-[#0A5C46]"
                  />
                  <span className="text-sm font-bold text-[#14181F]">
                    Configure multiple ticket tiers (Early Bird, Standard, VIP)
                  </span>
                </label>
                {useMultiTiers && (
                  <button
                    type="button"
                    onClick={addTier}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#0A5C46] hover:border-[#0A5C46] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add tier
                  </button>
                )}
              </div>

              {useMultiTiers && (
                <div className="space-y-2.5">
                  {tiers.map((tier, idx) => (
                    <div
                      key={tier.id}
                      className="p-3.5 rounded-2xl bg-[#F7F5F0] border border-[#DDD7C9] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <input
                          type="text"
                          value={tier.name}
                          onChange={(e) => updateTier(tier.id, { name: e.target.value })}
                          placeholder={`Tier #${idx + 1} name`}
                          className="sm:col-span-5 px-3 py-2 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold text-[#14181F]"
                        />
                        <input
                          type="number"
                          min={0}
                          max={2000000}
                          step={500}
                          value={tier.price}
                          onChange={(e) =>
                            updateTier(tier.id, { price: Number(e.target.value) || 0 })
                          }
                          placeholder="Price (₦)"
                          className="sm:col-span-3 px-3 py-2 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold tabular-nums text-[#14181F]"
                        />
                        <input
                          type="text"
                          value={tier.description ?? ''}
                          onChange={(e) => updateTier(tier.id, { description: e.target.value })}
                          placeholder="Perks / notes"
                          className="sm:col-span-3 px-3 py-2 rounded-xl bg-white border border-[#DDD7C9] text-xs text-[#14181F]"
                        />
                        <button
                          type="button"
                          disabled={tiers.length <= 1}
                          onClick={() => removeTier(tier.id)}
                          aria-label="Remove tier"
                          className="sm:col-span-1 p-2 rounded-xl text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-30 cursor-pointer flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {hasSeatMap && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6270]">
                          <span>Seated rows:</span>
                          <div className="w-32">
                            <DropdownSelect
                              compact
                              ariaLabel={`Start row for ${tier.name}`}
                              value={tier.rowRange ? String(tier.rowRange[0]) : 'none'}
                              onChange={(val) => {
                                if (val === 'none') {
                                  updateTier(tier.id, { rowRange: undefined });
                                  return;
                                }
                                const startIdx = Number(val);
                                const prevEnd = tier.rowRange?.[1] ?? Math.min(rows - 1, startIdx + 1);
                                updateTier(tier.id, {
                                  rowRange: [startIdx, Math.max(startIdx, Math.min(rows - 1, prevEnd))],
                                });
                              }}
                              triggerClassName="bg-white"
                              options={[
                                { value: 'none', label: 'All rows' },
                                ...Array.from({ length: rows }, (_, rIdx) => ({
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
                                    const startIdx = Math.min(tier.rowRange?.[0] ?? 0, endIdx);
                                    updateTier(tier.id, {
                                      rowRange: [startIdx, endIdx],
                                    });
                                  }}
                                  triggerClassName="bg-white"
                                  options={Array.from({ length: rows }, (_, rIdx) => ({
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
              )}
            </div>

            {/* Promo codes */}
            <div className="pt-4 border-t border-[#DDD7C9] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enablePromos}
                    onChange={(e) => setEnablePromos(e.target.checked)}
                    className="w-4 h-4 accent-[#0A5C46]"
                  />
                  <span className="text-sm font-bold text-[#14181F]">
                    Add promo / discount codes
                  </span>
                </label>
                {enablePromos && (
                  <button
                    type="button"
                    onClick={addPromo}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#0A5C46] hover:border-[#0A5C46] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add code
                  </button>
                )}
              </div>

              {enablePromos && (
                <div className="space-y-2">
                  {promoCodes.map((promo, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center p-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9]"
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
                        placeholder="CODE"
                        className="col-span-5 px-3 py-2 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold uppercase"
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
                        className="col-span-3 px-3 py-2 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={promoCodes.length <= 1}
                        onClick={() =>
                          setPromoCodes((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 p-2 rounded-xl text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-30 cursor-pointer flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Placement */}
            <div className="pt-4 border-t border-[#DDD7C9] flex flex-wrap gap-6">
              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-[#14181F]">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-4 h-4 accent-[#0A5C46]"
                />
                Feature on Explore hero spotlight
              </label>
              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-[#14181F]">
                <input
                  type="checkbox"
                  checked={trending}
                  onChange={(e) => setTrending(e.target.checked)}
                  className="w-4 h-4 accent-[#0A5C46]"
                />
                Show in Trending row
              </label>
            </div>

            {/* Seat map */}
            <div className="pt-4 border-t border-[#DDD7C9]">
              <label className="inline-flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasSeatMap}
                  onChange={(e) => setHasSeatMap(e.target.checked)}
                  className="w-4 h-4 accent-[#0A5C46]"
                />
                <span className="text-sm font-bold text-[#14181F]">
                  Enable assigned seat map (optional)
                </span>
              </label>

              {hasSeatMap && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#14181F] mb-1" htmlFor="evt-rows">
                        Rows (A–Z, max 26)
                      </label>
                      <input
                        id="evt-rows"
                        type="number"
                        min={1}
                        max={26}
                        value={rows}
                        onChange={(e) =>
                          setRows(Math.min(26, Math.max(1, Number(e.target.value) || 1)))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#14181F] mb-1" htmlFor="evt-spr">
                        Seats per row (max 20)
                      </label>
                      <input
                        id="evt-spr"
                        type="number"
                        min={1}
                        max={20}
                        value={seatsPerRow}
                        onChange={(e) =>
                          setSeatsPerRow(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0D1614] text-[#F7F5F0] overflow-x-auto">
                    <p className="text-[11px] font-semibold text-[#A9BEB7] mb-3 text-center">
                      Interactive map preview ({rows} rows × {seatsPerRow} = {computedCapacity} seats)
                    </p>
                    <div className="space-y-1.5 w-max mx-auto">
                      {Array.from({ length: Math.min(rows, 8) }).map((_, rIdx) => {
                        const isVipRow = Boolean(
                          useMultiTiers &&
                            tiers.some(
                              (t) =>
                                t.price > effectiveBasePrice &&
                                t.rowRange &&
                                rIdx >= t.rowRange[0] &&
                                rIdx <= t.rowRange[1]
                            )
                        );
                        return (
                          <div key={rIdx} className="flex items-center justify-center gap-1">
                            <span
                              className={`text-[10px] font-bold w-5 text-right mr-1 ${
                                isVipRow ? 'text-[#FBBF24]' : 'text-[#A9BEB7]'
                              }`}
                            >
                              {rowLabel(rIdx)}
                            </span>
                              {Array.from({ length: Math.min(seatsPerRow, 12) }).map((__, cIdx) => (
                                <span
                                  key={cIdx}
                                  className={`w-6 h-6 rounded text-[9px] font-semibold tabular-nums flex items-center justify-center border ${
                                    isVipRow
                                      ? 'bg-[#2C2111] border-[#FBBF24]/60 text-[#FBBF24]'
                                      : 'bg-[#14221E] border-[#1F352E] text-[#DCE4E0]'
                                  }`}
                                >
                                  {rowLabel(rIdx)}
                                  {cIdx + 1}
                                </span>
                              ))}
                              {seatsPerRow > 12 && (
                                <span className="ml-1 px-1.5 py-0.5 rounded bg-[#14221E] border border-[#1F352E] text-[10px] font-semibold text-[#A9BEB7] whitespace-nowrap">
                                  +{seatsPerRow - 12} cols
                                </span>
                              )}
                            </div>
                          );
                        })}
                        {rows > 8 && (
                          <p className="text-[10px] text-center text-[#A9BEB7] pt-1">
                            + {rows - 8} more rows
                          </p>
                        )}
                      </div>
                    </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h2 className="font-display text-lg font-bold text-[#14181F]">
              Review before publishing
            </h2>
            <div className="flex flex-col sm:flex-row gap-5 p-4 rounded-2xl bg-[#F7F5F0] border border-[#DDD7C9]">
              <img
                src={imagePath}
                alt={name || 'Event poster'}
                className="w-full sm:w-44 aspect-[4/3] object-cover rounded-xl shrink-0"
              />
              <div className="space-y-1.5 text-sm">
                <p className="text-xs font-semibold text-[#0A5C46]">
                  {category}
                  {featured ? ' · Featured' : ''}
                  {trending ? ' · Trending' : ''}
                </p>
                <p className="font-display text-xl font-bold text-[#14181F]">{name}</p>
                <p className="text-[#5A6270]">{formatEventDateTime(eventDate)}</p>
                <p className="text-[#14181F] font-medium">{venue}</p>
                <p className="font-bold text-[#14181F] tabular-nums pt-1">
                  {useMultiTiers ? `From ${formatNaira(effectiveBasePrice)}` : formatNaira(effectiveBasePrice)} · {computedCapacity} capacity{' '}
                  {hasSeatMap ? `(${rows}×${seatsPerRow} seat map)` : '(General admission)'}
                </p>
                {useMultiTiers && (
                  <p className="text-xs text-[#5A6270]">
                    Tiers: {tiers.map((t) => `${t.name} (${formatNaira(t.price)})`).join(' · ')}
                  </p>
                )}
                {enablePromos && promoCodes.length > 0 && (
                  <p className="text-xs font-semibold text-[#0A5C46]">
                    Promo codes:{' '}
                    {promoCodes
                      .map((p) =>
                        p.type === 'percent' ? `${p.code} (${p.value}% off)` : `${p.code} (${formatNaira(p.value)} off)`
                      )
                      .join(', ')}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs font-bold text-[#B91C1C] bg-[#FEE2E2] px-4 py-3 rounded-xl">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#DDD7C9]">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => {
              setError('');
              setStep((s) => Math.max(0, s - 1));
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-[#DDD7C9] text-sm font-bold text-[#14181F] disabled:opacity-40 hover:bg-[#F7F5F0] min-h-[44px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#14181F] text-white text-sm font-bold hover:bg-[#0D1614] min-h-[48px] cursor-pointer"
            >
              Next
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={publishing}
              onClick={() => void handlePublish()}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#0A5C46] text-white text-sm font-bold hover:bg-[#074635] disabled:opacity-60 min-h-[48px] cursor-pointer"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              {publishing ? 'Publishing…' : 'Publish event'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
