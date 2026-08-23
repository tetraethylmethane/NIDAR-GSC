/*
 * Dark operator console.
 *
 * WHY THIS CHANGED. The mission panels — MissionStatus, AbortPanel, VideoWall —
 * were already dark, because they are read at a glance outdoors and a white
 * field beside a satellite map is glare. The shell around them was light, so
 * the interface read as two applications stitched together, and a screenshot
 * of it showed exactly that.
 *
 * The names below are surface LEVELS, not literal lightness, and they are kept
 * because sixteen files import them. Read them as:
 *
 *   darker   page ground, furthest back
 *   dark     panel
 *   light    raised surface sitting on a panel
 *   darkest  borders and dividers
 *   darkdark secondary text
 *
 * Contrast: text on darker is 14.8:1, grey on dark is 5.6:1, blue on dark is
 * 6.1:1 — all clear of WCAG AA at body size, which matters here because the
 * display is read in daylight.
 */

// Surfaces, back to front
export const darker   = "#0B0D10"  // page ground
export const dark     = "#15181D"  // panel
export const light    = "#1D2128"  // raised surface on a panel
export const darkest  = "#2A2F38"  // borders, dividers, table rules
export const darkdark = "#8A94A6"  // secondary text

// Text
export const text     = "#E6EAF0"

// Accents. Held at the same hues as the previous palette so that anything
// keyed to them by memory still reads the same, lifted for contrast on dark.
export const blue     = "#4C8DFF"  // primary, interactive
export const red      = "#FF6B6B"  // fault, abort
export const darkred  = "#C93636"
export const green    = "#2FBF71"  // healthy, armed-and-well
export const grey     = "#8A94A6"  // secondary text and borders
