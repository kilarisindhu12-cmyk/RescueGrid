import type { OrderStatus, SeverityLevel } from '../types/rescuegrid';

export function severityTextClass(level: SeverityLevel | string): string {
  switch (level) {
    case 'Critical':
    case 'Critical Shortage':
    case 'Rejected':
      return 'text-red-400';
    case 'High':
    case 'Early Warning':
    case 'Revision Requested':
    case 'Awaiting Approval':
      return 'text-amber-400';
    case 'Medium':
    case 'Preparing':
    case 'Dispatched':
    case 'In Transit':
      return 'text-sky-400';
    case 'Low':
    case 'Nominal':
    case 'Approved':
    case 'Delivered':
      return 'text-emerald-400';
    default:
      return 'text-slate-300';
  }
}

export function severityMarkerColor(level: SeverityLevel): string {
  switch (level) {
    case 'Critical':
      return '#EF4444';
    case 'High':
      return '#F97316';
    case 'Medium':
      return '#EAB308';
    case 'Low':
      return '#10B981';
  }
}

export function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return iso;
  }
}

export function orderStepIndex(status: OrderStatus): number {
  const steps: OrderStatus[] = [
    'Proposed',
    'Awaiting Approval',
    'Approved',
    'Preparing',
    'Dispatched',
    'In Transit',
    'Delivered',
  ];
  return steps.indexOf(status);
}
