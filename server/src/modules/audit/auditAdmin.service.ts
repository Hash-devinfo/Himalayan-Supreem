import mongoose, { isValidObjectId, type Types } from 'mongoose';
import Admin from '../../models/Admin.js';
import AuditLog, { type IAuditLog } from '../../models/AuditLog.js';
import Order from '../../models/Order.js';
import AppError from '../../utils/AppError.js';
import { buildCsv } from '../../utils/csv.js';
import { resolveRange } from '../reports/reportRange.js';
import type { AuditQuery } from './auditAdmin.validation.js';

// Phase B2: read the audit log (requirements: keep a record of important admin actions).
// Read only: records cannot be changed or deleted (the AuditLog model refuses it).

export const CSV_MAX_ROWS = 5000;

// A readable name for the thing that was changed, e.g. the order number instead of its database ID
const ENTITY_LABELS: Record<string, { model: string; field: string }> = {
  Order: { model: 'Order', field: 'orderNumber' },
  Product: { model: 'Product', field: 'name' },
  Variant: { model: 'Variant', field: 'sku' },
  Batch: { model: 'Batch', field: 'batchNumber' },
  Certificate: { model: 'Certificate', field: 'title' },
  Category: { model: 'Category', field: 'name' },
  Promotion: { model: 'Promotion', field: 'name' },
  Refund: { model: 'Refund', field: 'orderNumber' },
  Review: { model: 'Review', field: 'orderNumber' },
  DeliveryZone: { model: 'DeliveryZone', field: 'name' },
  City: { model: 'City', field: 'name' },
  Page: { model: 'Page', field: 'title' },
  Customer: { model: 'Customer', field: 'phone' },
  Admin: { model: 'Admin', field: 'name' },
};

type Row = Pick<IAuditLog, 'action' | 'entityType' | 'entityId' | 'before' | 'after' | 'ip' | 'createdAt' | 'admin'> & { _id: Types.ObjectId };

async function labelsFor(rows: Row[]): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  const byType = new Map<string, Types.ObjectId[]>();
  for (const row of rows) {
    if (row.entityId && ENTITY_LABELS[row.entityType]) byType.set(row.entityType, [...(byType.get(row.entityType) ?? []), row.entityId]);
  }
  await Promise.all(
    [...byType].map(async ([type, ids]) => {
      const { model, field } = ENTITY_LABELS[type]!;
      const Model = mongoose.models[model];
      if (!Model) return;
      const docs = await Model.find({ _id: mongoose.trusted({ $in: ids }) }).select(field).lean<Record<string, unknown>[]>();
      for (const doc of docs) if (doc[field]) labels.set(`${type}:${String(doc._id)}`, String(doc[field]));
    })
  );
  return labels;
}

async function view(rows: Row[]) {
  const [labels, admins] = await Promise.all([
    labelsFor(rows),
    Admin.find({ _id: mongoose.trusted({ $in: [...new Set(rows.map((r) => r.admin).filter(Boolean).map(String))] }) })
      .select('name email')
      .lean(),
  ]);
  const adminById = new Map(admins.map((a) => [String(a._id), { id: String(a._id), name: a.name, email: a.email }]));
  return rows.map((r) => ({
    id: String(r._id),
    at: r.createdAt,
    action: r.action,
    entityType: r.entityType,
    entityId: r.entityId ? String(r.entityId) : null,
    entityLabel: r.entityId ? (labels.get(`${r.entityType}:${String(r.entityId)}`) ?? null) : null,
    admin: r.admin ? (adminById.get(String(r.admin)) ?? { id: String(r.admin), name: '(removed admin)', email: null }) : null,
    automatic: Boolean(r.ip?.startsWith('automatic')), // made by the PostEx jobs, under the admin's account
    before: r.before ?? null,
    after: r.after ?? null,
    ip: r.ip ?? null,
  }));
}

async function buildFilter(query: AuditQuery) {
  const range = resolveRange(query.from, query.to);
  const filter: Record<string, unknown> = { createdAt: mongoose.trusted({ $gte: range.start, $lt: range.end }) };

  if (query.action) {
    filter.action = query.action.endsWith('.')
      ? mongoose.trusted({ $regex: `^${query.action.replace('.', '\\.')}` })
      : query.action;
  }
  if (query.entityType) filter.entityType = query.entityType;
  if (query.entityId) filter.entityId = new mongoose.Types.ObjectId(query.entityId);
  if (query.adminId) filter.admin = new mongoose.Types.ObjectId(query.adminId);

  if (query.order) {
    const order = await Order.findOne({ orderNumber: query.order.toUpperCase() }).select('_id').lean();
    if (!order) throw new AppError(`Order ${query.order.toUpperCase()} not found`, 404);
    filter.entityType = 'Order';
    filter.entityId = order._id;
  }
  return { filter, range };
}

export async function listAudit(query: AuditQuery) {
  const { filter, range } = await buildFilter(query);
  const [rows, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean<Row[]>(),
    AuditLog.countDocuments(filter),
  ]);
  return {
    range: { from: range.from, to: range.to },
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
    items: await view(rows),
  };
}

export async function getAuditEntry(id: string) {
  if (!isValidObjectId(id)) throw new AppError('Audit record not found', 404);
  const row = await AuditLog.findById(id).lean<Row>();
  if (!row) throw new AppError('Audit record not found', 404);
  const [entry] = await view([row]);
  return { entry };
}

// For the filter lists: which actions and entity types exist, with how many records each
export async function auditFilterOptions() {
  const [actions, entityTypes, admins] = await Promise.all([
    AuditLog.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$action', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    AuditLog.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$entityType', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Admin.find().select('name email').sort({ name: 1 }).lean(),
  ]);
  return {
    actions: actions.map((a) => ({ action: a._id, count: a.count })),
    entityTypes: entityTypes.map((e) => ({ entityType: e._id, count: e.count })),
    admins: admins.map((a) => ({ id: String(a._id), name: a.name, email: a.email })),
  };
}

const short = (value: unknown) => {
  if (value === null || value === undefined) return '';
  const text = JSON.stringify(value);
  return text.length > 2000 ? `${text.slice(0, 1999)}…` : text;
};

export async function auditCsv(query: AuditQuery) {
  const { filter, range } = await buildFilter(query);
  const rows = await AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).limit(CSV_MAX_ROWS + 1).lean<Row[]>();
  const items = await view(rows.slice(0, CSV_MAX_ROWS));
  const csv = buildCsv(
    [
      ['Report', 'Audit log'],
      ['From', range.from],
      ['To', range.to],
      ...(rows.length > CSV_MAX_ROWS
        ? ([['Note', `Only the newest ${CSV_MAX_ROWS} records. Choose a shorter range for the rest.`]] as [string, unknown][])
        : []),
    ],
    [
      {
        title: 'Records (newest first)',
        header: ['When (UTC)', 'Admin', 'Automatic', 'Action', 'Type', 'Item', 'Item ID', 'Before', 'After', 'IP'],
        rows: items.map((i) => [i.at, i.admin?.name ?? '', i.automatic ? 'yes' : '', i.action, i.entityType, i.entityLabel ?? '', i.entityId ?? '', short(i.before), short(i.after), i.ip ?? '']),
      },
    ]
  );
  return { filename: `audit-log-${range.from}-to-${range.to}.csv`, csv };
}
