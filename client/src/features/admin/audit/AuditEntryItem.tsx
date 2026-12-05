import { useState } from 'react';
import { Link } from 'react-router';
import { Bot, ChevronDown } from 'lucide-react';
import type { AuditEntry } from '../../../api/audit';
import { formatDateTime } from '../../../lib/format';
import { actionLabel, changedFields, entityLink, showValue } from './auditText';

// One record: who did what to which item, and (opened) the values before and after
export default function AuditEntryItem({ entry }: { entry: AuditEntry }) {
  const [open, setOpen] = useState(false);
  const fields = changedFields(entry);
  const link = entityLink(entry);
  const item = entry.entityLabel ?? (entry.entityId ? `…${entry.entityId.slice(-6)}` : null);
  const detailsId = `audit-${entry.id}`;

  return (
    <li>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3">
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-sm font-medium">{actionLabel(entry.action)}</p>
          <p className="mt-0.5 text-xs text-muted">
            {entry.entityType}
            {item && ': '}
            {!item ? null : link ? (
              <Link to={link} className="text-ink underline-offset-4 hover:underline">
                {item}
              </Link>
            ) : (
              <span className="text-ink">{item}</span>
            )}
          </p>
        </div>
        <div className="w-40 shrink-0 text-xs text-muted">
          <p className="flex items-center gap-1 text-ink">
            {entry.automatic && <Bot className="h-3.5 w-3.5" aria-label="Automatic" />}
            {entry.automatic ? 'Automatic' : (entry.admin?.name ?? 'System')}
          </p>
          <p className="mt-0.5 tabular-nums">{formatDateTime(entry.at)}</p>
        </div>
        {fields.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={detailsId}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-sage-soft hover:text-ink"
          >
            {open ? 'Hide' : 'Details'}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div id={detailsId} className="px-4 pb-4">
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-xs">
              <thead className="bg-canvas text-left text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Field</th>
                  <th scope="col" className="px-3 py-2 font-medium">Before</th>
                  <th scope="col" className="px-3 py-2 font-medium">After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {fields.map((f) => (
                  <tr key={f.field} className={f.changed ? '' : 'text-muted'}>
                    <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-mono font-normal">
                      {f.field}
                    </th>
                    <td className="break-all px-3 py-2">{showValue(f.before)}</td>
                    <td className={`break-all px-3 py-2 ${f.changed ? 'font-medium' : ''}`}>{showValue(f.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {entry.ip && <p className="mt-2 text-xs text-muted">From {entry.ip}</p>}
        </div>
      )}
    </li>
  );
}
