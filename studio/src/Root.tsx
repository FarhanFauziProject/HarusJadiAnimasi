import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { BridgeShort as GbtLook, BRIDGE_FRAMES as GBT_FRAMES } from "./videos/gbt/Bridge";
import { BridgeShort as PersebayaPersib, BRIDGE_FRAMES as PP_FRAMES } from "./videos/persib/Bridge";

// One <Composition> per short. Copy src/videos/bridge to src/videos/<name> and register it here.
export const Root: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PersebayaPersib" component={PersebayaPersib} durationInFrames={PP_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="GbtLook" component={GbtLook} durationInFrames={GBT_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
