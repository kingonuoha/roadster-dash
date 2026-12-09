/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ThreeFacade } from '../adapters/vehicleKit';

declare module '../models/cybertruckModel.js' {
  export function createCybertruckModel(
    THREE: ThreeFacade,
    kit?: { materials?: any; RoundedBoxGeometry?: any }
  ): any;
}

declare module '../models/robotaxiModel.js' {
  export function createRobotaxiModel(
    THREE: ThreeFacade,
    kit?: { materials?: any; RoundedBoxGeometry?: any }
  ): any;
}
