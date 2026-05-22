import type { CSSProperties } from "react";

export type MascotColorId = "purple" | "rose" | "amber" | "aqua";

export type MascotColorOption = {
  id: MascotColorId;
  label: string;
  hint: string;
  swatch: [string, string];
  vars: CSSProperties;
};

export const MASCOT_COLOR_STORAGE_KEY = "cute-helper-mascot-color";

export const mascotColorOptions: MascotColorOption[] = [
  {
    id: "purple",
    label: "Purple",
    hint: "Classic galaxy",
    swatch: ["#a56bff", "#5f48e0"],
    vars: {
      "--orb-core-a": "rgba(154, 106, 255, 0.64)",
      "--orb-core-b": "rgba(98, 72, 230, 0.5)",
      "--orb-core-c": "rgba(48, 34, 132, 0.44)",
      "--orb-nebula-a": "rgba(188, 138, 255, 0.44)",
      "--orb-nebula-b": "rgba(136, 112, 255, 0.33)",
      "--orb-nebula-c": "rgba(106, 156, 255, 0.22)",
      "--orb-haze-a": "rgba(242, 226, 255, 0.3)",
      "--orb-haze-b": "rgba(154, 110, 255, 0.1)",
      "--orb-ring-color": "rgba(144, 88, 236, 0.96)",
      "--orb-ring-edge": "rgba(194, 136, 255, 0.9)",
      "--orb-aura": "rgba(145, 90, 236, 0.36)",
      "--orb-aura-outer": "rgba(95, 72, 224, 0.2)",
    } as CSSProperties,
  },
  {
    id: "rose",
    label: "Rose",
    hint: "Warm and vivid",
    swatch: ["#ff7a9f", "#b14fbe"],
    vars: {
      "--orb-core-a": "rgba(255, 132, 182, 0.6)",
      "--orb-core-b": "rgba(196, 84, 200, 0.5)",
      "--orb-core-c": "rgba(92, 44, 136, 0.43)",
      "--orb-nebula-a": "rgba(255, 170, 214, 0.42)",
      "--orb-nebula-b": "rgba(225, 108, 230, 0.34)",
      "--orb-nebula-c": "rgba(182, 116, 255, 0.24)",
      "--orb-haze-a": "rgba(255, 232, 245, 0.3)",
      "--orb-haze-b": "rgba(238, 116, 222, 0.1)",
      "--orb-ring-color": "rgba(220, 102, 214, 0.95)",
      "--orb-ring-edge": "rgba(255, 158, 230, 0.9)",
      "--orb-aura": "rgba(232, 108, 206, 0.34)",
      "--orb-aura-outer": "rgba(177, 76, 196, 0.2)",
    } as CSSProperties,
  },
  {
    id: "amber",
    label: "Amber",
    hint: "Bright and sunny",
    swatch: ["#ffc16f", "#ff8a3d"],
    vars: {
      "--orb-core-a": "rgba(255, 196, 115, 0.58)",
      "--orb-core-b": "rgba(255, 140, 66, 0.46)",
      "--orb-core-c": "rgba(124, 70, 28, 0.44)",
      "--orb-nebula-a": "rgba(255, 224, 154, 0.4)",
      "--orb-nebula-b": "rgba(255, 171, 86, 0.32)",
      "--orb-nebula-c": "rgba(255, 126, 74, 0.23)",
      "--orb-haze-a": "rgba(255, 243, 214, 0.3)",
      "--orb-haze-b": "rgba(255, 178, 94, 0.1)",
      "--orb-ring-color": "rgba(255, 162, 80, 0.94)",
      "--orb-ring-edge": "rgba(255, 210, 138, 0.9)",
      "--orb-aura": "rgba(255, 170, 84, 0.34)",
      "--orb-aura-outer": "rgba(230, 123, 54, 0.2)",
    } as CSSProperties,
  },
  {
    id: "aqua",
    label: "Aqua",
    hint: "Cool and fresh",
    swatch: ["#73f6ff", "#42b7ff"],
    vars: {
      "--orb-core-a": "rgba(122, 248, 255, 0.56)",
      "--orb-core-b": "rgba(66, 184, 255, 0.46)",
      "--orb-core-c": "rgba(26, 86, 152, 0.43)",
      "--orb-nebula-a": "rgba(166, 255, 242, 0.38)",
      "--orb-nebula-b": "rgba(94, 224, 255, 0.32)",
      "--orb-nebula-c": "rgba(104, 170, 255, 0.22)",
      "--orb-haze-a": "rgba(227, 253, 255, 0.29)",
      "--orb-haze-b": "rgba(92, 231, 255, 0.1)",
      "--orb-ring-color": "rgba(86, 205, 255, 0.94)",
      "--orb-ring-edge": "rgba(160, 238, 255, 0.89)",
      "--orb-aura": "rgba(82, 212, 255, 0.33)",
      "--orb-aura-outer": "rgba(66, 160, 240, 0.2)",
    } as CSSProperties,
  },
];

export const isMascotColorId = (value: string): value is MascotColorId =>
  mascotColorOptions.some((option) => option.id === value);
