import { useState, type FormEvent } from 'react';
import { ChevronDown, Loader2, RefreshCw, Search, Undo2 } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { postexApi, type CitySyncResult, type PostexStatus, type UnmatchedCity } from '../../../api/postex';
import FormAlert from '../../../components/ui/FormAlert';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { formatCount } from '../../../lib/format';
import { ListSkeleton, Panel, PanelError } from '../dashboard/DashboardPanel';
import { useCitySuggestions, usePostexCityMutation } from './queries';

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'Could not reach the server. Try again.');
const SHOW = 40;

type Matched = { id: string; name: string; postexName: string };

// ── One unmatched city ───────────────────────────────

function CityRow({ city, postexNames, onMatched }: { city: UnmatchedCity; postexNames: string[]; onMatched: (m: Matched) => void }) {
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const match = usePostexCityMutation((name: string) => postexApi.matchCity(city.id, name));
  const listId = `postex-names-${city.id}`;

  const run = (name: string) => match.mutate(name, { onSuccess: (r) => onMatched({ id: city.id, name: city.name, postexName: r.city.postex?.name ?? name }) });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (typed.trim()) run(typed.trim());
  }

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium">
          {city.name} <span className="font-normal text-muted">· {city.province}</span>
        </p>
        {!typing && (
          <button type="button" onClick={() => setTyping(true)} className="text-xs text-muted underline-offset-4 hover:text-ink hover:underline">
            Type PostEx's name
          </button>
        )}
      </div>

      {city.suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {city.suggestions.map((s) => (
            <button
              key={s.postexCityName}
              type="button"
              onClick={() => run(s.postexCityName)}
              disabled={match.isPending}
              className="rounded-full border border-line bg-surface px-3 py-1 text-xs transition-colors hover:border-ink disabled:opacity-50"
            >
              Match to <span className="font-medium">{s.postexCityName}</span>
              <span className="ml-1 text-muted">{Math.round(s.score * 100)}%</span>
            </button>
          ))}
        </div>
      ) : (
        !typing && <p className="text-xs text-muted">No similar PostEx city. PostEx probably does not deliver here.</p>
      )}

      {typing && (
        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor={`type-${city.id}`} className="sr-only">
            PostEx's name for {city.name}
          </label>
          <input
            id={`type-${city.id}`}
            list={postexNames.length ? listId : undefined}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Exactly as PostEx writes it"
            className="input-field mt-0 py-1.5 text-sm"
            autoFocus
          />
          {postexNames.length > 0 && (
            <datalist id={listId}>
              {postexNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          )}
          <button type="submit" disabled={match.isPending || !typed.trim()} className="btn-secondary shrink-0 gap-1.5 px-3 py-1.5 text-sm">
            {match.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Match
          </button>
        </form>
      )}
      {match.isError && <p className="text-xs text-danger">{errorText(match.error)}</p>}
    </li>
  );
}

// ── The card ─────────────────────────────────────────

export default function PostexCitiesCard({ status }: { status: PostexStatus }) {
  const [syncResult, setSyncResult] = useState<CitySyncResult | null>(null);
  const [matched, setMatched] = useState<Matched[]>([]);
  const [searchText, setSearchText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const search = useDebouncedValue(searchText.trim().toLowerCase(), 200);

  const sync = usePostexCityMutation(() => postexApi.syncCities());
  const undo = usePostexCityMutation((cityId: string) => postexApi.matchCity(cityId, null));
  const suggestions = useCitySuggestions(status.configured && status.citiesChecked > 0);

  const all = suggestions.data?.cities ?? [];
  const filtered = search ? all.filter((c) => c.name.toLowerCase().includes(search) || c.province.toLowerCase().includes(search)) : all;
  // Cities with a suggestion first: those are quick to fix
  const sorted = [...filtered].sort((a, b) => Number(b.suggestions.length > 0) - Number(a.suggestions.length > 0));
  const visible = showAll ? sorted : sorted.slice(0, SHOW);

  if (!status.configured) {
    return (
      <Panel title="Cities">
        <p className="p-4 text-sm text-muted">Add the PostEx token on the server first.</p>
      </Panel>
    );
  }

  return (
    <Panel
      title="Cities"
      subtitle={
        status.citiesChecked > 0
          ? `PostEx delivers to ${formatCount(status.citiesServed)} of your ${formatCount(status.citiesChecked)} cities. Only those can be booked with PostEx.`
          : 'Match your city list to PostEx so orders can be booked.'
      }
      action={
        <button type="button" onClick={() => sync.mutate(undefined, { onSuccess: setSyncResult })} disabled={sync.isPending} className="btn-secondary shrink-0 gap-1.5 px-3 py-1.5 text-xs">
          {sync.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          {sync.isPending ? 'Syncing…' : status.citiesChecked > 0 ? 'Sync again' : 'Sync cities'}
        </button>
      }
    >
      <div className={sync.isError || syncResult || matched.length > 0 ? 'space-y-3 p-4' : 'hidden'}>
        {sync.isError && <FormAlert tone="danger" className="">{errorText(sync.error)}</FormAlert>}
        {syncResult && (
          <FormAlert tone="success" className="">
            Synced: PostEx delivers to {formatCount(syncResult.served)} of your {formatCount(syncResult.ourCities)} cities (PostEx has{' '}
            {formatCount(syncResult.postexDeliveryCities)} delivery cities). Matches you made by hand were kept.
          </FormAlert>
        )}
        {syncResult && syncResult.notInOurList.length > 0 && (
          <details className="rounded-lg border border-line p-3 text-sm">
            <summary className="cursor-pointer text-muted">
              {formatCount(syncResult.notInOurList.length)} PostEx cities aren't in your list (often a different spelling)
            </summary>
            <p className="mt-2 text-xs leading-relaxed text-muted">{syncResult.notInOurList.join(' · ')}</p>
          </details>
        )}
        {matched.length > 0 && (
          <div className="rounded-lg bg-sage-soft p-3 text-sm">
            <p className="font-medium">Matched just now</p>
            <ul className="mt-1 space-y-1">
              {matched.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 text-xs">
                  <span>
                    {m.name} → <span className="font-medium">{m.postexName}</span>
                  </span>
                  <button
                    type="button"
                    disabled={undo.isPending}
                    onClick={() => undo.mutate(m.id, { onSuccess: () => setMatched((prev) => prev.filter((x) => x.id !== m.id)) })}
                    className="inline-flex items-center gap-1 text-muted underline-offset-4 hover:text-ink hover:underline"
                  >
                    <Undo2 className="h-3 w-3" aria-hidden="true" />
                    Undo
                  </button>
                </li>
              ))}
            </ul>
            {undo.isError && <p className="mt-1 text-xs text-danger">{errorText(undo.error)}</p>}
          </div>
        )}
      </div>

      {status.citiesChecked === 0 ? (
        <p className="border-t border-line px-4 py-4 text-sm text-muted">Press Sync cities to match your list for the first time.</p>
      ) : suggestions.isPending ? (
        <ListSkeleton rows={4} />
      ) : suggestions.isError ? (
        <PanelError error={suggestions.error} onRetry={() => void suggestions.refetch()} />
      ) : all.length === 0 ? (
        <p className="border-t border-line px-4 py-4 text-sm text-muted">Every city is matched or checked.</p>
      ) : (
        <div className="border-t border-line">
          <div className="space-y-2 px-4 pt-3">
            <p className="text-sm font-medium">
              Not matched ({formatCount(suggestions.data.unmatched)}), {formatCount(suggestions.data.withSuggestions)} with a likely match
            </p>
            <p className="text-xs text-muted">
              Most of these are small towns PostEx doesn't serve. Match the ones PostEx spells differently, e.g. "D.G. Khan" for Dera Ghazi Khan.
            </p>
            <div className="relative">
              <label htmlFor="postex-city-search" className="sr-only">
                Find a city
              </label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="postex-city-search"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Find a city or province"
                className="input-field mt-0 py-2 pl-10"
              />
            </div>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {visible.map((city) => (
              <CityRow
                key={city.id}
                city={city}
                postexNames={syncResult?.notInOurList ?? []}
                onMatched={(m) => setMatched((prev) => [m, ...prev.filter((x) => x.id !== m.id)])}
              />
            ))}
          </ul>
          {sorted.length > SHOW && (
            <div className="border-t border-line px-4 py-3">
              <button type="button" onClick={() => setShowAll((v) => !v)} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
                <ChevronDown className={`h-4 w-4 transition-transform ${showAll ? 'rotate-180' : ''}`} aria-hidden="true" />
                {showAll ? 'Show fewer' : `Show all ${formatCount(sorted.length)}`}
              </button>
            </div>
          )}
          {search && sorted.length === 0 && <p className="px-4 py-4 text-sm text-muted">No unmatched city matches “{searchText}”.</p>}
        </div>
      )}
    </Panel>
  );
}
