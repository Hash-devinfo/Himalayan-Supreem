import { Link } from 'react-router';
import { CalendarClock, CalendarX, ImageOff, type LucideIcon } from 'lucide-react';
import { formatIsoDay } from '../../../lib/format';
import { Panel, PanelError, PanelLink } from '../dashboard/DashboardPanel';
import { useCertificateAlerts } from './queries';

const SHOW = 3;

interface GroupProps {
  icon: LucideIcon;
  tone: 'danger' | 'warning';
  title: string;
  note: string;
  items: { id: string; title: string; expiryDate?: string | null }[];
}

function Group({ icon: Icon, tone, title, note, items }: GroupProps) {
  if (items.length === 0) return null;
  return (
    <div className="px-4 py-3">
      <p className={`flex items-center gap-2 text-xs font-medium ${tone === 'danger' ? 'text-danger' : 'text-warning'}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        {title} ({items.length})
      </p>
      <p className="mt-1 text-xs text-muted">{note}</p>
      <ul className="mt-2 space-y-1.5">
        {items.slice(0, SHOW).map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
            <Link to={`/admin/certificates/${c.id}`} className="min-w-0 truncate underline-offset-4 hover:underline">
              {c.title}
            </Link>
            {c.expiryDate && <span className="shrink-0 text-xs tabular-nums text-muted">{formatIsoDay(c.expiryDate)}</span>}
          </li>
        ))}
      </ul>
      {items.length > SHOW && <p className="mt-2 text-xs text-muted">and {items.length - SHOW} more</p>}
    </div>
  );
}

// Dashboard card. It only appears when a certificate needs attention.
export default function CertificateAlertsPanel() {
  const query = useCertificateAlerts();
  if (query.isPending || (query.isSuccess && query.data.count === 0)) return null;

  return (
    <Panel title="Certificate alerts" action={<PanelLink to="/admin/certificates">Certificates</PanelLink>}>
      {query.isError ? (
        <PanelError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className="divide-y divide-line">
          <Group
            icon={CalendarX}
            tone="danger"
            title="Expired"
            note="Hidden from customers since their expiry date, but still linked to products. Upload the renewed certificate."
            items={query.data.expiredButLinked}
          />
          <Group
            icon={ImageOff}
            tone="warning"
            title="No image"
            note="Linked to products, but customers can't see them until an image is uploaded."
            items={query.data.linkedWithoutImage}
          />
          <Group
            icon={CalendarClock}
            tone="warning"
            title={`Expiring within ${query.data.alertDays} days`}
            note="Still shown to customers. Ask the issuer for a renewal."
            items={query.data.expiringSoon}
          />
        </div>
      )}
    </Panel>
  );
}