// Capability discovery only. The BFF must recheck authorization and revision on every command.
const knownFeatures = ['search', 'resolve', 'listPlans', 'changes'] as const;
type Feature = typeof knownFeatures[number];
type Write = { action:string; contexts:string[]; modes:string[]; fields:string[] };
type Source = { protocolVersion:string; features:string[]; readContexts:string[]; writes:Write[] };

export function transitCapabilities(source: Source) {
  const v1 = source.protocolVersion === '1.0.0';
  const features = new Set<Feature>(knownFeatures.filter(key => v1 && source.features.includes(key)));
  return {
    features,
    // Only the two workflows rehearsed by these entry points are enabled here.
    supports(action: string, track: string, mode: string, fields: string[]) {
      const field = action === 'stop.update' ? 'name' : action === 'pattern.replaceStops' ? 'stops' : null;
      if (!v1 || !field || !['live','workspace'].includes(track) || !source.readContexts.includes(track) ||
          !['proposal','direct'].includes(mode) || fields.length !== 1 || fields[0] !== field) return false;
      return source.writes.some(rule => rule.action === action && rule.contexts.includes(track)
        && rule.modes.includes(mode) && rule.fields.includes(field));
    },
  };
}
