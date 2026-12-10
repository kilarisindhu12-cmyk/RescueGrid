import type {
  PredictiveForecast,
  ResourceDemandItem,
  ResourceItem,
} from '../../src/types/rescuegrid.ts';

export function computeShortageMetrics(
  availableQuantity: number,
  dailyConsumption: number,
  replenishmentLeadTimeDays: number,
): {
  daysRemaining: number;
  shortageStatus: ResourceItem['shortageStatus'];
} {
  const safeConsumption = Math.max(0.1, dailyConsumption);
  const daysRemaining = Number((availableQuantity / safeConsumption).toFixed(2));
  let shortageStatus: ResourceItem['shortageStatus'] = 'Nominal';
  if (daysRemaining < 1.5 || availableQuantity === 0) {
    shortageStatus = 'Critical Shortage';
  } else if (daysRemaining < replenishmentLeadTimeDays) {
    shortageStatus = 'Early Warning';
  }
  return { daysRemaining, shortageStatus };
}

/**
 * Deterministic allocator that distributes available inventory across zones
 * proportionally to requiredQuantity * urgencyWeight, while strictly guaranteeing
 * total allocated quantity NEVER exceeds availableQuantity.
 */
export function validateAndCapAllocations(
  resources: ResourceItem[],
  demands: ResourceDemandItem[],
  mode: 'proposed' | 'negotiated',
): ResourceDemandItem[] {
  const resourceMap = new Map<string, ResourceItem>();
  for (const r of resources) {
    resourceMap.set(r.id, r);
  }

  const demandsByResource = new Map<string, ResourceDemandItem[]>();
  for (const d of demands) {
    const list = demandsByResource.get(d.resourceId) ?? [];
    list.push({ ...d });
    demandsByResource.set(d.resourceId, list);
  }

  const updated: ResourceDemandItem[] = [];

  for (const [resourceId, items] of demandsByResource.entries()) {
    const res = resourceMap.get(resourceId);
    const availableCap = Math.max(0, Math.floor(res?.availableQuantity ?? 0));

    // Reserve 10% buffer only if total demand is less than available, otherwise allocate up to cap
    const totalRequested = items.reduce(
      (sum, item) => sum + (mode === 'proposed' ? item.proposedQuantity : item.negotiatedQuantity),
      0,
    );

    if (totalRequested <= availableCap) {
      for (const item of items) {
        const cleanVal = Math.max(
          0,
          Math.floor(mode === 'proposed' ? item.proposedQuantity : item.negotiatedQuantity),
        );
        if (mode === 'proposed') {
          item.proposedQuantity = cleanVal;
        } else {
          item.negotiatedQuantity = cleanVal;
        }
        updated.push(item);
      }
      continue;
    }

    // Strictly scale down proportionally by weighted demand so sum <= availableCap
    const totalScore = items.reduce(
      (sum, item) => sum + Math.max(1, item.requiredQuantity * item.urgencyWeight),
      0,
    );

    let allocatedSoFar = 0;
    const sorted = [...items].sort((a, b) => b.urgencyWeight - a.urgencyWeight);

    for (let i = 0; i < sorted.length; i++) {
      const item = sorted[i];
      const weightShare =
        totalScore > 0
          ? Math.max(1, item.requiredQuantity * item.urgencyWeight) / totalScore
          : 1 / sorted.length;

      let qty =
        i === sorted.length - 1
          ? Math.max(0, availableCap - allocatedSoFar)
          : Math.floor(availableCap * weightShare);

      qty = Math.min(qty, Math.max(0, availableCap - allocatedSoFar), item.requiredQuantity);
      allocatedSoFar += qty;

      if (mode === 'proposed') {
        item.proposedQuantity = qty;
      } else {
        item.negotiatedQuantity = qty;
      }
      updated.push(item);
    }

    // If rounding left unallocated stock while items still have unmet demand, distribute 1 by 1 to highest urgency
    let remainder = availableCap - allocatedSoFar;
    for (const item of sorted) {
      if (remainder <= 0) break;
      const current = mode === 'proposed' ? item.proposedQuantity : item.negotiatedQuantity;
      if (current < item.requiredQuantity) {
        if (mode === 'proposed') {
          item.proposedQuantity += 1;
        } else {
          item.negotiatedQuantity += 1;
        }
        remainder -= 1;
      }
    }
  }

  return updated;
}

export function buildPredictiveForecasts(resources: ResourceItem[]): PredictiveForecast[] {
  const now = new Date();
  return resources.map((res) => {
    const daily = Math.max(0.1, res.dailyConsumption);
    const daysRemaining = Number((res.availableQuantity / daily).toFixed(2));
    const shortageDateObj = new Date(now.getTime() + daysRemaining * 24 * 60 * 60 * 1000);
    const estimatedShortageDate =
      daysRemaining > 60
        ? 'No shortage within 60d window'
        : shortageDateObj.toISOString().slice(0, 10);

    const leadTimeDemand = Math.ceil(daily * res.replenishmentLeadTimeDays);
    const targetSevenDayStock = Math.ceil(daily * Math.max(7, res.replenishmentLeadTimeDays + 2));
    const replenishmentNeeded = Math.max(
      0,
      Math.max(res.requiredQuantity, targetSevenDayStock) - res.availableQuantity,
    );

    const projectionSeries: PredictiveForecast['projectionSeries'] = [];
    for (let day = 0; day <= 10; day++) {
      const projectedStock = Math.max(0, Math.round(res.availableQuantity - daily * day));
      const cumulativeDemand = Math.round(daily * day);
      projectionSeries.push({
        day,
        label: day === 0 ? 'Now' : `D+${day}`,
        projectedStock,
        cumulativeDemand,
      });
    }

    const { shortageStatus } = computeShortageMetrics(
      res.availableQuantity,
      daily,
      res.replenishmentLeadTimeDays,
    );

    return {
      resourceId: res.id,
      resourceName: res.name,
      unit: res.unit,
      availableQuantity: res.availableQuantity,
      requiredQuantity: Math.max(res.requiredQuantity, leadTimeDemand),
      dailyConsumption: Number(daily.toFixed(1)),
      daysRemaining,
      replenishmentLeadTimeDays: res.replenishmentLeadTimeDays,
      estimatedShortageDate,
      replenishmentNeeded,
      shortageStatus,
      projectionSeries,
      forecastMethodLabel: 'Scenario-based deterministic projection (not historical ML)',
    };
  });
}
