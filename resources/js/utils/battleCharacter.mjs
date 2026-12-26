// Combat responses can omit the zone relation. Keep its display data only
// when both the character and the server's current zone are unchanged.
export function battleCharacter(previous, incoming) {
  if (Object.hasOwn(incoming, 'zone') || incoming.id == null || incoming.id !== previous?.id ||
      incoming.current_zone_id == null || incoming.current_zone_id !== previous.current_zone_id ||
      incoming.current_zone_id !== previous.zone?.id) return incoming;
  return { ...incoming, zone: previous.zone };
}
