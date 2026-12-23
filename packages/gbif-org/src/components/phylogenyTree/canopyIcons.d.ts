// The types of `@canopy/react/icons`, for the type-check only (tsconfig `paths`); the bundler builds the real icons from canopy's source
// (gbif/config/canopyAliases.mjs). The source cannot be type-checked here: three of its files import React without using it, which this
// project's `react-jsx` setting rejects. Remove this when canopy is installed from built packages.
import type { JSX } from 'react';

type Icon = () => JSX.Element;

export const IconCirc: Icon;
export const IconClose: Icon;
export const IconCollapse: Icon;
export const IconColour: Icon;
export const IconDown: Icon;
export const IconFit: Icon;
export const IconInspect: Icon;
export const IconMore: Icon;
export const IconRect: Icon;
export const IconReroot: Icon;
export const IconSearch: Icon;
export const IconSubtree: Icon;
export const IconToStart: Icon;
export const IconUp: Icon;
export const IconUpLevel: Icon;
