/** Actions which can raise heat at the current site. */
export type DisturbanceKind =
  /** Your own pistol or rifle. */
  | 'gunshot'
  /** Your own shotgun. */
  | 'shotgun'
  /** A car alarm somebody wired up and walked away from. */
  | 'car_alarm'
  /** Somebody else's gunfight a few streets over. */
  | 'gunfire'
  /** A loose shutter banging in the wind. */
  | 'shutter'
  /** A loud choice in an encounter: the door you smashed, the shot you fired. */
  | 'loud'
  /** An encounter that went wrong noisily. */
  | 'botched'
  /** A flat door forced inside an HDB block. */
  | 'door'
  /** A barricade broken through inside an HDB block. */
  | 'barricade'
  | 'hdb_alarm';
