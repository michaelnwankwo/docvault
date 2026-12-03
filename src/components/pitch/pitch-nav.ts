"use client";

import * as React from "react";

/** Shared navigation context for pitch slides (start presentation, fullscreen). */
export const PitchNavContext = React.createContext<{
  go: (i: number) => void;
  toggleFs: () => void;
}>({ go: () => {}, toggleFs: () => {} });
