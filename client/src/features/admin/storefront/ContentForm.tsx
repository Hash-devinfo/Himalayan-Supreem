import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { LIMITS, TRUST_ICONS, type Faq, type StorefrontContent, type TrustIcon, type TrustItem } from '../../../api/storefrontContent';
import FormAlert from '../../../components/ui/FormAlert';
import { toast } from '../../../lib/toast';
import { Panel } from '../dashboard/DashboardPanel';
import { useUpdateStorefrontContent } from './queries';

const ICON_LABELS: Record<TrustIcon, string> = {
  cod: 'Cash / wallet',
  delivery: 'Delivery truck',
  certificate: 'Certificate',
  whatsapp: 'WhatsApp / chat',
  quality: 'Quality badge',
  support: 'Support / phone',
};

type Texts = Omit<StorefrontContent, 'hero'> & { hero: Omit<StorefrontContent['hero'], 'image'> };

function textsOf(c: StorefrontContent): Texts {
  const h = c.hero;
  return {
    ...c,
    hero: {
      headline: h.headline,
      subtext: h.subtext,
      primaryButtonText: h.primaryButtonText,
      primaryButtonLink: h.primaryButtonLink,
      secondaryButtonText: h.secondaryButtonText,
      secondaryButtonLink: h.secondaryButtonLink,
    },
  };
}

function Text({
  label,
  value,
  max,
  onChange,
  error,
  multiline = false,
  placeholder,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (v: string) => void;
  error?: string;
  multiline?: boolean;
  placeholder?: string;
}) {
  const common = { value, maxLength: max, placeholder, onChange: (e: { target: { value: string } }) => onChange(e.target.value), 'aria-invalid': error ? true : undefined };
  return (
    <label className="block text-sm">
      <span className="flex justify-between gap-2 font-medium">
        {label}
        <span className="text-xs font-normal text-muted">
          {value.length}/{max}
        </span>
      </span>
      {multiline ? <textarea {...common} rows={4} className="input-field resize-y" /> : <input {...common} className="input-field" />}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

function MoveButtons({ index, count, onMove, onRemove, what }: { index: number; count: number; onMove: (to: number) => void; onRemove: () => void; what: string }) {
  const btn = 'inline-flex h-8 w-8 items-center justify-center rounded-md border border-line disabled:opacity-40';
  return (
    <div className="flex gap-1">
      <button type="button" className={btn} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${what} up`}>
        <ArrowUp className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" className={btn} disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${what} down`}>
        <ArrowDown className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" className={`${btn} text-danger`} onClick={onRemove} aria-label={`Remove ${what}`}>
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}

// All the home page wording, saved together. Nothing is filled in for the business: empty parts stay hidden on the website.
export default function ContentForm({ content, imageSlot }: { content: StorefrontContent; imageSlot: ReactNode }) {
  const [v, setV] = useState<Texts>(() => textsOf(content));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const save = useUpdateStorefrontContent();

  const setHero = (key: keyof Texts['hero'], value: string) => setV((x) => ({ ...x, hero: { ...x.hero, [key]: value } }));
  const setTrust = (i: number, change: Partial<TrustItem>) =>
    setV((x) => ({ ...x, trustItems: x.trustItems.map((t, j) => (j === i ? { ...t, ...change } : t)) }));
  const setFaq = (i: number, change: Partial<Faq>) => setV((x) => ({ ...x, faqs: x.faqs.map((f, j) => (j === i ? { ...f, ...change } : f)) }));

  function check(): Record<string, string> {
    const e: Record<string, string> = {};
    const linkOk = (l: string) => l === '' || l.startsWith('/') || l.startsWith('https://');
    const pair = (text: string, link: string, key: string) => {
      if (Boolean(text.trim()) !== Boolean(link.trim())) e[key] = 'Fill in both the button text and its link, or leave both empty';
      else if (!linkOk(link.trim())) e[key] = 'Links start with / (a page of this website) or https://';
    };
    pair(v.hero.primaryButtonText, v.hero.primaryButtonLink, 'hero.primary');
    pair(v.hero.secondaryButtonText, v.hero.secondaryButtonLink, 'hero.secondary');
    v.trustItems.forEach((t, i) => {
      if (!t.title.trim()) e[`trustItems.${i}.title`] = 'Give this item a title, or remove it';
    });
    v.faqs.forEach((f, i) => {
      if (!f.question.trim() || !f.answer.trim()) e[`faqs.${i}`] = 'Write both the question and the answer, or remove it';
    });
    for (const [k, link] of Object.entries(v.socialLinks)) {
      if (link.trim() && !link.trim().startsWith('https://')) e[`socialLinks.${k}`] = 'Paste the full address, starting with https://';
    }
    return e;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Please fix the highlighted fields.');
      return;
    }
    const trim = (s: string) => s.trim();
    save.mutate(
      {
        announcement: trim(v.announcement),
        hero: Object.fromEntries(Object.entries(v.hero).map(([k, s]) => [k, trim(s)])),
        trustItems: v.trustItems.map((t) => ({ icon: t.icon, title: trim(t.title), text: trim(t.text) })),
        about: { title: trim(v.about.title), body: trim(v.about.body) },
        faqs: v.faqs.map((f) => ({ question: trim(f.question), answer: trim(f.answer) })),
        socialLinks: Object.fromEntries(Object.entries(v.socialLinks).map(([k, s]) => [k, trim(s)])),
      },
      {
        onSuccess: (saved) => {
          setV(textsOf(saved));
          toast.success('Home page content saved.');
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            setFormError(err.message);
            setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
          } else setFormError('Could not reach the server. Try again.');
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {formError && <FormAlert tone="danger">{formError}</FormAlert>}

      <Panel title="Top bar" subtitle="A short line above the header on every page. Leave empty to show only the free-delivery note (if set).">
        <div className="p-4">
          <Text label="Announcement" value={v.announcement} max={LIMITS.announcement} onChange={(s) => setV((x) => ({ ...x, announcement: s }))} error={errors.announcement} />
        </div>
      </Panel>

      <Panel title="Banner" subtitle="The large section at the top of the home page.">
        <div className="space-y-4 p-4">
          {imageSlot}
          <Text label="Headline" value={v.hero.headline} max={LIMITS.headline} onChange={(s) => setHero('headline', s)} error={errors['hero.headline']} />
          <Text label="Text under the headline" value={v.hero.subtext} max={LIMITS.subtext} onChange={(s) => setHero('subtext', s)} multiline error={errors['hero.subtext']} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Text label="Main button text" value={v.hero.primaryButtonText} max={LIMITS.buttonText} onChange={(s) => setHero('primaryButtonText', s)} placeholder="e.g. Shop now" />
            <Text label="Main button link" value={v.hero.primaryButtonLink} max={LIMITS.link} onChange={(s) => setHero('primaryButtonLink', s)} placeholder="/shop" error={errors['hero.primary'] ?? errors['hero.primaryButtonLink']} />
            <Text label="Second button text" value={v.hero.secondaryButtonText} max={LIMITS.buttonText} onChange={(s) => setHero('secondaryButtonText', s)} />
            <Text label="Second button link" value={v.hero.secondaryButtonLink} max={LIMITS.link} onChange={(s) => setHero('secondaryButtonLink', s)} placeholder="/category/shilajit" error={errors['hero.secondary'] ?? errors['hero.secondaryButtonLink']} />
          </div>
        </div>
      </Panel>

      <Panel
        title={`Trust strip (${v.trustItems.length}/${LIMITS.trustItems})`}
        subtitle="Short promises under the banner. Only write what the business actually offers."
        action={
          v.trustItems.length < LIMITS.trustItems && (
            <button type="button" onClick={() => setV((x) => ({ ...x, trustItems: [...x.trustItems, { icon: 'cod', title: '', text: '' }] }))} className="btn-secondary gap-1 px-2.5 py-1 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
            </button>
          )
        }
      >
        <div className="space-y-4 p-4">
          {v.trustItems.length === 0 && <p className="text-sm text-muted">No items. The strip is hidden on the website.</p>}
          {v.trustItems.map((t, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-line p-3">
              <div className="flex items-end justify-between gap-3">
                <label className="text-sm font-medium">
                  Icon
                  <select value={t.icon} onChange={(e) => setTrust(i, { icon: e.target.value as TrustIcon })} className="input-field mt-1 py-1.5">
                    {TRUST_ICONS.map((icon) => (
                      <option key={icon} value={icon}>{ICON_LABELS[icon]}</option>
                    ))}
                  </select>
                </label>
                <MoveButtons index={i} count={v.trustItems.length} what={`item ${i + 1}`} onMove={(to) => setV((x) => ({ ...x, trustItems: move(x.trustItems, i, to) }))} onRemove={() => setV((x) => ({ ...x, trustItems: x.trustItems.filter((_, j) => j !== i) }))} />
              </div>
              <Text label="Title" value={t.title} max={LIMITS.trustTitle} onChange={(s) => setTrust(i, { title: s })} error={errors[`trustItems.${i}.title`]} placeholder="e.g. Cash on delivery" />
              <Text label="Short text (optional)" value={t.text} max={LIMITS.trustText} onChange={(s) => setTrust(i, { text: s })} />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="About the store" subtitle="Your story: where products come from, how they are sourced. Plain text.">
        <div className="space-y-4 p-4">
          <Text label="Title" value={v.about.title} max={LIMITS.aboutTitle} onChange={(s) => setV((x) => ({ ...x, about: { ...x.about, title: s } }))} />
          <Text label="Text" value={v.about.body} max={LIMITS.aboutBody} multiline onChange={(s) => setV((x) => ({ ...x, about: { ...x.about, body: s } }))} error={errors['about.body']} />
        </div>
      </Panel>

      <Panel
        title={`Questions and answers (${v.faqs.length}/${LIMITS.faqs})`}
        subtitle="Shown near the bottom of the home page, in this order."
        action={
          v.faqs.length < LIMITS.faqs && (
            <button type="button" onClick={() => setV((x) => ({ ...x, faqs: [...x.faqs, { question: '', answer: '' }] }))} className="btn-secondary gap-1 px-2.5 py-1 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
            </button>
          )
        }
      >
        <div className="space-y-4 p-4">
          {v.faqs.length === 0 && <p className="text-sm text-muted">No questions. The section is hidden on the website.</p>}
          {v.faqs.map((f, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-line p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted">Question {i + 1}</p>
                <MoveButtons index={i} count={v.faqs.length} what={`question ${i + 1}`} onMove={(to) => setV((x) => ({ ...x, faqs: move(x.faqs, i, to) }))} onRemove={() => setV((x) => ({ ...x, faqs: x.faqs.filter((_, j) => j !== i) }))} />
              </div>
              <Text label="Question" value={f.question} max={LIMITS.question} onChange={(s) => setFaq(i, { question: s })} />
              <Text label="Answer" value={f.answer} max={LIMITS.answer} multiline onChange={(s) => setFaq(i, { answer: s })} error={errors[`faqs.${i}`]} />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Social media" subtitle="Full links to your pages. Empty ones are hidden.">
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          {(['facebook', 'instagram', 'tiktok', 'youtube'] as const).map((k) => (
            <Text
              key={k}
              label={k === 'tiktok' ? 'TikTok' : k === 'youtube' ? 'YouTube' : k[0]!.toUpperCase() + k.slice(1)}
              value={v.socialLinks[k]}
              max={LIMITS.link}
              placeholder={`https://${k === 'youtube' ? 'youtube' : k}.com/…`}
              onChange={(s) => setV((x) => ({ ...x, socialLinks: { ...x.socialLinks, [k]: s } }))}
              error={errors[`socialLinks.${k}`]}
            />
          ))}
        </div>
      </Panel>

      <div className="sticky bottom-0 z-10 -mx-4 flex justify-end border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur">
        <button type="submit" disabled={save.isPending} className="btn-primary gap-2">
          {save.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save home page content
        </button>
      </div>
    </form>
  );
}
