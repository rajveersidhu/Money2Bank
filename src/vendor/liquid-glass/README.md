# Liquid Glass UI

Money2Bank uses GlassLayer for decorative surfaces and controls and [GlassLens for custom markup](https://liquidglass.onemorethink.dev/docs/tabs#your-own-markup). Their source files come from the [Tabs registry item](https://liquidglass.onemorethink.dev/r/tabs.json).

The `controls/` directory and `glass-counter.tsx` come from the [Slider registry item](https://liquidglass.onemorethink.dev/r/slider.json), which shares the same `engine.ts`. Its RangeSlider uses the registry's pinned versions of `@ui-sdk/core` and `@ui-sdk/react`. Money2Bank forwards a value formatter to keep the slider's accessible value consistent with the calculator's units.

Upstream is [Bilal Abdullah Gürşen's Liquid Glass UI](https://github.com/bilalgursen/liquid-glass). See the accompanying MIT license.
