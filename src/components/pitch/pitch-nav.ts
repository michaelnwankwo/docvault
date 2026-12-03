"use client";

import * as React from "react";

export type PitchDir = 1 | -1;

/** Shared navigation context for pitch slides (start presentation, fullscreen). */
export const PitchNavContext = React.createContext<{
  go: (i: number, dir?: PitchDir) => void;
  toggleFs: () => void;
}>({ go: () => {}, toggleFs: () => {} });
