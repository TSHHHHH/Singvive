// Keep inventory actions independent of the lazy Three.js renderer.
const models = ['kitchen_knife', 'medkit', 'canned_sardines'] as const;
export type ModelId = (typeof models)[number];

export function hasModel(id: string): id is ModelId {
  return models.some((model) => model === id);
}
