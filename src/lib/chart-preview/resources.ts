import watch from "./resources/engine/watch-data.json.gz?url";
import configuration from "./resources/engine/configuration.json.gz?url";
import rom from "./resources/engine/rom.bin.gz?url";
import skinData from "./resources/skin/data.json.gz?url";
import skinTexture from "./resources/skin/texture.png?url";
import particleData from "./resources/particle/data.json.gz?url";
import particleTexture from "./resources/particle/texture.png?url";
import effectData from "./resources/effect/data.json.gz?url";
import effectAudio from "./resources/effect/audio.zip?url";

export const engineResources = {
  watch,
  configuration,
  rom,
  skin: { data: skinData, texture: skinTexture },
  particle: { data: particleData, texture: particleTexture },
  effect: { data: effectData, audio: effectAudio },
};
