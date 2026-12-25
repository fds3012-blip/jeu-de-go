// Web Worker : fait réfléchir le moteur simple sans bloquer l'interface (coup à jouer, pierres mortes, propriété).
import { chooseMoveDetail, opponent, type EngineOptions, type OpponentId, type Raison } from './simple';
import { comptageAuto, ownership, type ComptageAuto } from './dead';
import { trancherParPreuve, type Tranche } from './comptageSur';
import { mortsEnFinissant } from './finirPartie';
import type { Position } from '../go/rules';

export type Tache = { kind: 'move'; pos: Position; niveau: OpponentId; opts: EngineOptions; hasard?: number } | { kind: 'dead'; pos: Position } | { kind: 'own'; pos: Position; timeMs?: number }
  // #486 : preuve bornée des groupes incertains au comptage des premières parties.
  | { kind: 'trancher'; pos: Position; comptage: ComptageAuto }
  // #751 : Mochi finit la partie dans sa tête pour trancher les derniers groupes incertains (3 premières parties).
  | { kind: 'finir'; pos: Position; incertains: number[] }
  // #498 : le Worker répond-il encore (retour au premier plan après une mise en veille) ?
  | { kind: 'ping' };
export type Demande = Tache & { id: number };
export interface Reponse { id: number; move: number; raison?: Raison | null; dead?: number[]; incertains?: number[]; own?: Float32Array; tranche?: Tranche; error?: string }

self.onmessage = (e: MessageEvent<Demande>) => {
  const d = e.data;
  try {
    const r: Reponse = d.kind === 'ping' ? { id: d.id, move: -1 }
      : d.kind === 'dead' ? { id: d.id, move: -1, ...comptageAuto(d.pos) }
      : d.kind === 'trancher' ? { id: d.id, move: -1, tranche: trancherParPreuve(d.pos, d.comptage) }
      : d.kind === 'finir' ? { id: d.id, move: -1, dead: mortsEnFinissant(d.pos, d.incertains) }
      : d.kind === 'own' ? { id: d.id, move: -1, own: ownership(d.pos, { timeMs: d.timeMs, estimation: true }) }
      : { id: d.id, ...chooseMoveDetail(d.pos, d.hasard === undefined ? d.niveau : { ...opponent(d.niveau), hasard: d.hasard }, d.opts) };
    (self as unknown as Worker).postMessage(r);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: d.id, move: -1, error: String(err) } satisfies Reponse);
  }
};
