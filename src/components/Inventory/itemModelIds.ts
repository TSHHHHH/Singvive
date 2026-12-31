// Keep inventory actions independent of the lazy Three.js renderer.
const models = [
  'kitchen_knife', 'medkit', 'canned_sardines',
  'hammer', 'meat_cleaver', 'fire_axe', 'torch',
  'batteries', 'duct_tape', 'fuel_can', 'toolbox',
  'durian', 'kaya_toast', 'nasi_lemak', 'kopi_c', 'kopi_o',
  'bandung', 'milo_tin', 'ez_link_card', 'red_packet',
] as const;
export type ModelId = (typeof models)[number];

export function hasModel(id: string): id is ModelId {
  return models.some((model) => model === id);
}
