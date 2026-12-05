import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { PostexAddress, PostexStatus } from '../../../api/postex';
import FormAlert from '../../../components/ui/FormAlert';
import { Panel } from '../dashboard/DashboardPanel';
import { usePostexSettings } from './queries';

const DEFAULT_RETURN = '__default__';

const addressText = (a: PostexAddress) => [a.addressType, a.address, a.cityName].filter(Boolean).join(' · ');

interface Props {
  status: PostexStatus;
  addresses?: PostexAddress[]; // known after "Check connection"
  onCheck: () => void;
  checking: boolean;
}

function AddressForm({ status, addresses }: { status: PostexStatus; addresses: PostexAddress[] }) {
  const [pickup, setPickup] = useState(status.pickupAddressCode ?? '');
  const [ret, setRet] = useState(status.returnAddressCode ?? DEFAULT_RETURN);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const save = usePostexSettings();

  const pickupChanged = pickup !== (status.pickupAddressCode ?? '');
  const returnChanged = ret !== (status.returnAddressCode ?? DEFAULT_RETURN);

  function submit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (!pickup) return setError('Choose the address PostEx collects parcels from');
    setError(null);
    save.mutate(
      {
        ...(pickupChanged ? { pickupAddressCode: pickup } : {}),
        ...(returnChanged ? { returnAddressCode: ret === DEFAULT_RETURN ? null : ret } : {}),
      },
      { onSuccess: () => setSaved(true) },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {save.isError && <FormAlert tone="danger">{save.error instanceof ApiError ? save.error.message : 'Could not save. Try again.'}</FormAlert>}
      {saved && !save.isPending && <FormAlert tone="success">Addresses saved.</FormAlert>}

      <div>
        <label htmlFor="postex-pickup" className="block text-sm font-medium">
          Pickup address
        </label>
        <select
          id="postex-pickup"
          value={pickup}
          onChange={(e) => setPickup(e.target.value)}
          aria-invalid={Boolean(error)}
          className={`input-field ${error ? 'border-danger' : ''}`}
        >
          <option value="">Choose an address</option>
          {addresses.map((a) => (
            <option key={a.addressCode} value={a.addressCode}>
              {addressText(a)} ({a.addressCode})
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-muted">Where the PostEx rider collects your parcels.</p>
        {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
      </div>

      <div>
        <label htmlFor="postex-return" className="block text-sm font-medium">
          Return address
        </label>
        <select id="postex-return" value={ret} onChange={(e) => setRet(e.target.value)} className="input-field">
          <option value={DEFAULT_RETURN}>PostEx default</option>
          {addresses.map((a) => (
            <option key={a.addressCode} value={a.addressCode}>
              {addressText(a)} ({a.addressCode})
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-muted">Where refused or undelivered parcels come back to.</p>
      </div>

      <button type="submit" disabled={save.isPending || (!pickupChanged && !returnChanged)} className="btn-primary gap-2">
        {save.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Save addresses
      </button>
    </form>
  );
}

// The PostEx addresses come from your PostEx account; add or edit them in the PostEx portal
export default function PostexAddressesCard({ status, addresses, onCheck, checking }: Props) {
  return (
    <Panel title="Pickup and return addresses" subtitle="From your PostEx account. Add or change them in the PostEx portal.">
      <div className="space-y-4 p-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Pickup address code</dt>
            <dd className="mt-0.5 font-mono">{status.pickupAddressCode ?? '— not chosen'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Return address code</dt>
            <dd className="mt-0.5 font-mono">{status.returnAddressCode ?? 'PostEx default'}</dd>
          </div>
        </dl>

        {!status.configured ? (
          <p className="text-sm text-muted">Add the PostEx token on the server first.</p>
        ) : !addresses ? (
          <div className="rounded-lg border border-dashed border-line p-4 text-sm">
            <p className="text-muted">To choose or change them, load your addresses from PostEx.</p>
            <button type="button" onClick={onCheck} disabled={checking} className="btn-secondary mt-3 gap-2 px-3 py-1.5 text-sm">
              {checking && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Load my PostEx addresses
            </button>
          </div>
        ) : addresses.length === 0 ? (
          <FormAlert tone="warning" className="">
            Your PostEx account has no addresses yet. Add a pickup address in the PostEx portal, then check the connection again.
          </FormAlert>
        ) : (
          <AddressForm key={`${status.pickupAddressCode}-${status.returnAddressCode}`} status={status} addresses={addresses} />
        )}
      </div>
    </Panel>
  );
}
