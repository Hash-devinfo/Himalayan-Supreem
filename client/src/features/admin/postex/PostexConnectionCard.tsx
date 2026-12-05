import type { ReactNode } from 'react';
import { CircleCheck, CircleX, Loader2, PlugZap } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { PostexCheckResult, PostexStatus } from '../../../api/postex';
import Badge from '../../../components/ui/Badge';
import FormAlert from '../../../components/ui/FormAlert';
import { formatCount, formatDateTime } from '../../../lib/format';
import { Panel } from '../dashboard/DashboardPanel';

function Line({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      {ok ? (
        <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-label="Done" />
      ) : (
        <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-label="Not yet" />
      )}
      <span className={ok ? '' : 'text-muted'}>{children}</span>
    </li>
  );
}

interface Props {
  status: PostexStatus;
  check: { run: () => void; pending: boolean; result?: PostexCheckResult; error: unknown };
}

// Is PostEx set up, which server (test or live), and can we book yet
export default function PostexConnectionCard({ status, check }: Props) {
  const live = status.mode === 'live';

  return (
    <Panel
      title="Connection"
      action={status.configured ? <Badge tone={live ? 'danger' : 'info'}>{live ? 'Live: real parcels' : 'Test (UAT)'}</Badge> : undefined}
    >
      <div className="space-y-4 p-4">
        {!status.configured ? (
          <FormAlert tone="warning" className="">
            <span className="block font-medium">PostEx is not set up yet.</span>
            <span className="mt-1 block">
              Add <code className="font-mono">POSTEX_TOKEN</code> to the server <code className="font-mono">.env</code> file and restart the server. Add{' '}
              <code className="font-mono">POSTEX_ENV=live</code> only when you are ready for real parcels; without it the test server is used.
            </span>
          </FormAlert>
        ) : (
          live && (
            <FormAlert tone="warning" className="">
              Live mode: booking creates real PostEx parcels and charges.
            </FormAlert>
          )
        )}

        <ul className="space-y-2">
          <Line ok={status.configured}>PostEx token added on the server</Line>
          <Line ok={Boolean(status.pickupAddressCode)}>Pickup address chosen</Line>
          <Line ok={status.citiesServed > 0}>
            Cities matched{status.citiesChecked > 0 ? `: PostEx delivers to ${formatCount(status.citiesServed)} of your cities` : ''}
          </Line>
        </ul>

        <div className={`rounded-lg p-3 text-sm ${status.readyToBook ? 'bg-sage-soft' : 'bg-canvas'}`}>
          <p className="font-medium">{status.readyToBook ? 'Ready to book parcels' : 'Not ready to book yet'}</p>
          <p className="mt-0.5 text-xs text-muted">
            {status.readyToBook
              ? 'Orders in Packing can be booked with PostEx from the order page.'
              : 'Finish the steps above. You can still ship with PostEx by typing the tracking number by hand.'}
          </p>
        </div>

        {status.lastCall && (
          <p className="text-xs text-muted">
            Last check: {status.lastCall.status === 'success' ? 'worked' : 'failed'} on {formatDateTime(status.lastCall.at)}
            {status.lastCall.error ? ` · ${status.lastCall.error}` : ''}
          </p>
        )}

        {check.error != null && (
          <FormAlert tone="danger" className="">
            {check.error instanceof ApiError ? check.error.message : 'Could not reach the server. Try again.'}
          </FormAlert>
        )}
        {check.result && (
          <FormAlert tone="success" className="">
            Connected to PostEx ({check.result.mode === 'live' ? 'live' : 'test'}): {formatCount(check.result.cities.delivery)} delivery cities,{' '}
            {formatCount(check.result.addresses.length)} pickup {check.result.addresses.length === 1 ? 'address' : 'addresses'}.
          </FormAlert>
        )}

        <button type="button" onClick={check.run} disabled={!status.configured || check.pending} className="btn-secondary gap-2 px-4 py-2">
          {check.pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <PlugZap className="h-4 w-4" aria-hidden="true" />}
          {check.pending ? 'Checking…' : 'Check connection'}
        </button>
        <p className="text-xs text-muted">Only reads from PostEx: nothing is booked or changed.</p>
      </div>
    </Panel>
  );
}
