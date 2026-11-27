import { Validator } from '@cfworker/json-schema'
import type { QuriFigure } from '@quri/contracts/figure'
import quriFigure from '@quri/contracts/figure/quri-figure.json'
import bars from '@quri/contracts/figure/schemas/bars.json'
import common from '@quri/contracts/figure/schemas/common.json'
import functionPlot from '@quri/contracts/figure/schemas/function-plot.json'
import grid from '@quri/contracts/figure/schemas/grid.json'
import layers from '@quri/contracts/figure/schemas/layers.json'
import neuralNetwork from '@quri/contracts/figure/schemas/neural-network.json'
import scatter from '@quri/contracts/figure/schemas/scatter.json'
import sequence from '@quri/contracts/figure/schemas/sequence.json'
import steps from '@quri/contracts/figure/schemas/steps.json'
import tree from '@quri/contracts/figure/schemas/tree.json'
import vectors from '@quri/contracts/figure/schemas/vectors.json'

// スキーマをたどって検証するライブラリを使い、ブラウザで検証のコードを作らない（new Function を使わない）
const validator = new Validator(quriFigure, '2020-12')
for (const schema of [
  common,
  steps,
  functionPlot,
  vectors,
  bars,
  grid,
  neuralNetwork,
  layers,
  tree,
  scatter,
  sequence,
]) {
  validator.addSchema(schema)
}

/** 図の形式の JSON Schema（packages/contracts/figure/）で検証する。 */
export function validateQuriFigure(data: unknown): data is QuriFigure {
  return validator.validate(data).valid
}
