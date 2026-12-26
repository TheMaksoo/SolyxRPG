// Look up only existing lane samples. Never infer a route across a zone boundary.
export function trailBetween(nav, start, end, zone, level) {
  function locate(p) {
    for (const [lane, points] of Object.entries(nav.route)) {
      const index = points.findIndex(q => q.every((v, i) => v === p[i]));
      if (index >= 0) return { lane, index };
    }
  }
  const a = locate(start), b = locate(end);
  if (!a || !b || nav.zoneFor(a) !== zone) return [];
  const path = nav.pathBetween(a, b, level);
  if (!path?.every(loc => nav.zoneFor(loc) === zone)) return [];
  return path.map(nav.point);
}

export const landmarks = {
  camp: ['Meadow camp', 'Waypoint_Camp'],
  bridge: ['Meadow bridge', 'Waypoint_BrookCrossing'],
  gate: ['Meadow gate', 'Waypoint_DarkForestExit'],
  shrine: ['Firewatch Shrine', 'Waypoint_FirewatchShrine'],
  ruins: ['Ruined keep', 'Waypoint_RuinedKeep'],
  forestBridge: ['Forest bridge', 'Waypoint_ForestBrookCrossing'],
  north: ['North trail', 'Waypoint_NorthernTrail'],
};
