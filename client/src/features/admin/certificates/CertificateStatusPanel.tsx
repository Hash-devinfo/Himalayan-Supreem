import { Archive, Loader2, RotateCcw } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { certificatesApi, type AdminCertificate, type CertificateStatus } from '../../../api/certificates';
import Badge from '../../../components/ui/Badge';
import FormAlert from '../../../components/ui/FormAlert';
import { formatIsoDay } from '../../../lib/format';
import { Panel } from '../dashboard/DashboardPanel';
import { certificateBadge, stateHelp } from './certificateText';
import { useCertificateMutation } from './queries';

export default function CertificateStatusPanel({ certificate }: { certificate: AdminCertificate }) {
  const change = useCertificateMutation((status: CertificateStatus) => certificatesApi.changeStatus(certificate.id, status));
  const badge = certificateBadge(certificate);
  const archived = certificate.status === 'archived';

  return (
    <Panel title="Status">
      <div className="space-y-4 p-4">
        <div>
          <Badge tone={badge.tone}>{badge.label}</Badge>
          <p className="mt-2 text-sm text-muted">{stateHelp(certificate)}</p>
          {certificate.expiryDate && (
            <p className={`mt-1 text-xs ${certificate.state === 'expired' ? 'text-danger' : certificate.expiringSoon ? 'text-warning' : 'text-muted'}`}>
              {certificate.state === 'expired' ? 'Expired' : 'Expires'} {formatIsoDay(certificate.expiryDate)}
            </p>
          )}
        </div>

        {change.isError && (
          <FormAlert tone="danger" className="">
            {change.error instanceof ApiError ? change.error.message : 'Something went wrong. Please try again.'}
          </FormAlert>
        )}

        <button
          type="button"
          onClick={() => change.mutate(archived ? 'active' : 'archived')}
          disabled={change.isPending}
          className={archived ? 'btn-primary w-full gap-2' : 'btn-secondary w-full gap-2 text-danger'}
        >
          {change.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : archived ? (
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Archive className="h-4 w-4" aria-hidden="true" />
          )}
          {archived ? 'Restore' : 'Archive'}
        </button>
        {!archived && <p className="text-xs text-muted">Archiving hides it from customers. You can restore it later.</p>}
      </div>
    </Panel>
  );
}
