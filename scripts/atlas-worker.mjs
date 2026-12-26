import { parentPort, workerData } from 'node:worker_threads'; import { fromLabels, fromPaths } from './atlas.mjs';
parentPort.postMessage(workerData.map(([name, spec]) => [name, (spec.tract ? fromPaths : fromLabels)(spec).map((m) => ({ ...m, tract: !!spec.tract }))]));
